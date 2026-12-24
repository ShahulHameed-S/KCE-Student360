"""Reproducible non-sensitive security regression suite for Student360 release.

Covers:
- bcrypt 72-byte UTF-8 boundary (exact 72B allowed, 73B rejected, multibyte Unicode, null bytes)
- Compatibility with existing bcrypt hashes
- Access vs refresh token separation
- Keyed HMAC credential-state marker (`csm`) verification (missing/tampered/stale fail closed)
- Authenticated POST /auth/change-password (policy, rollback, no-store, rate limit, session invalidation)
- Admin-assisted profiled & legacy orphan student password resets (cross-role 403, no-store, 12-char CSPRNG, no profile fabrication, session invalidation)
- Inactive account & unsupported placement_mentor role denial
- Zero plaintext passwords/hashes/tokens in audit logs or responses

Uses isolated in-memory SQLite and synthetic users only.
"""
import os
import sys
from datetime import datetime
from unittest.mock import patch

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("ENVIRONMENT", "development")
os.environ.setdefault("MAINTENANCE_MODE", "false")
os.environ.setdefault("ALLOW_STARTUP_DDL", "false")
os.environ.setdefault("SECRET_KEY", "S" * 48)

import bcrypt as raw_bcrypt
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.dependencies import get_db
from app.main import app
from app.models.otp_models import PasswordResetLog
from app.models.score import AssessmentScore
from app.models.student import Student
from app.models.user import User
from app.utils.rate_limit import reset_rate_limits
from app.utils.security import (
    compute_credential_marker,
    create_access_token,
    create_refresh_token,
    get_password_hash,
    validate_password_for_bcrypt,
    verify_password,
)


def run_all() -> int:
    inner = app.app
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(bind=eng)

    def override_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    inner.dependency_overrides[get_db] = override_db
    db = Session()
    u_admin = User(username="adm", email="adm@test.invalid", password_hash=get_password_hash("StrongAdmin!99"), role="admin", is_active=True)
    u_mentor = User(username="men", email="men@test.invalid", password_hash=get_password_hash("StrongMentor!99"), role="mentor", is_active=True)
    u_pm = User(username="pm", email="pm@test.invalid", password_hash=get_password_hash("StrongPM!99"), role="placement_mentor", is_active=True)
    u_inact = User(username="inact", email="inact@test.invalid", password_hash=get_password_hash("StrongInact!99"), role="student", is_active=False)
    u_stu_prof = User(username="SP01", email="sp01@test.invalid", password_hash=get_password_hash("StartStuProf!1"), role="student", is_active=True)
    u_stu_orph = User(username="ORPH01", email="orph01@test.invalid", password_hash=get_password_hash("StartStuOrph!1"), role="student", is_active=True)
    u_stu_other = User(username="OTH01", email="oth01@test.invalid", password_hash=get_password_hash("StartStuOth!1"), role="student", is_active=True)
    u_bad_role = User(username="BR01", email="br01@test.invalid", password_hash=get_password_hash("StrongStaff!99"), role="mentor", is_active=True)
    db.add_all([u_admin, u_mentor, u_pm, u_inact, u_stu_prof, u_stu_orph, u_stu_other, u_bad_role])
    db.flush()
    s_prof = Student(user_id=u_stu_prof.id, register_no="SP01", name="Profiled", email="sp01@test.invalid", department="AI&DS", year=3, section="A", batch="2028")
    db.add(s_prof)
    db.flush()
    db.add(AssessmentScore(student_id=s_prof.id, assessment_name="T1", category="Coding", score=88, max_marks=100, percentage=88.0, assessment_date=datetime.utcnow()))
    db.add(Student(user_id=u_bad_role.id, register_no="BR01", name="WrongRole", email="br01@test.invalid", department="AI&DS", year=3, section="A", batch="2028"))
    db.commit()
    ids = {
        "admin": u_admin.id, "mentor": u_mentor.id, "pm": u_pm.id,
        "inact": u_inact.id, "prof": u_stu_prof.id, "orph": u_stu_orph.id, "other": u_stu_other.id,
    }

    def tok(u):
        return {"Authorization": f"Bearer {create_access_token({'sub': str(u.id), 'role': u.role, 'csm': compute_credential_marker(u.id, u.password_hash)})}"}

    def rtok(u):
        return create_refresh_token({"sub": str(u.id), "role": u.role, "csm": compute_credential_marker(u.id, u.password_hash)})

    t_adm, t_men, t_pm, t_inact, t_oth = tok(u_admin), tok(u_mentor), tok(u_pm), tok(u_inact), tok(u_stu_other)
    t_oth_ref = rtok(u_stu_other)
    t_no_csm = {"Authorization": f"Bearer {create_access_token({'sub': str(u_stu_other.id), 'role': 'student'})}"}
    t_bad_csm = {"Authorization": f"Bearer {create_access_token({'sub': str(u_stu_other.id), 'role': 'student', 'csm': '0' * 32})}"}
    db.close()

    reset_rate_limits()
    client = TestClient(app, raise_server_exceptions=False)
    checks = []

    def chk(name, ok, detail=""):
        checks.append((name, bool(ok)))
        print(f"[{'PASS' if ok else 'FAIL'}] {name} :: {detail}")

    # --- A. bcrypt 72-byte / Unicode / null-byte boundaries ---
    pw_72 = "Aa1" + ("x" * 69)  # exactly 72 UTF-8 bytes
    pw_73 = "Aa1" + ("x" * 70)  # 73 UTF-8 bytes
    pw_unicode_ok = "Aa1" + ("\u00e9" * 34)  # 3 + 68 = 71 UTF-8 bytes
    pw_unicode_over = "Aa1" + ("\u00e9" * 35)  # 3 + 70 = 73 UTF-8 bytes (only 38 chars!)
    pw_null = "Aa1valid\x00pw"

    h72 = get_password_hash(pw_72)
    chk("bcrypt_72b_hash_and_verify_ok", verify_password(pw_72, h72))
    chk("bcrypt_73b_does_not_match_72b_prefix", not verify_password(pw_73, h72))
    try:
        get_password_hash(pw_73)
        chk("bcrypt_73b_hash_rejected", False)
    except ValueError:
        chk("bcrypt_73b_hash_rejected", True)

    hu = get_password_hash(pw_unicode_ok)
    chk("bcrypt_unicode_71b_ok", verify_password(pw_unicode_ok, hu))
    try:
        validate_password_for_bcrypt(pw_unicode_over, require_complexity=True)
        chk("bcrypt_unicode_73b_rejected", False)
    except ValueError:
        chk("bcrypt_unicode_73b_rejected", True)

    chk("bcrypt_null_verify_rejected", not verify_password(pw_null, h72))
    try:
        get_password_hash(pw_null)
        chk("bcrypt_null_hash_rejected", False)
    except ValueError:
        chk("bcrypt_null_hash_rejected", True)

    legacy_raw_hash = raw_bcrypt.hashpw(b"LegacyCompat!1", raw_bcrypt.gensalt(4)).decode("utf-8")
    chk("bcrypt_existing_hash_compat", verify_password("LegacyCompat!1", legacy_raw_hash))

    # --- B. Login + access/refresh token separation + csm enforcement ---
    lg_prof = client.post("/auth/login", json={"email": "SP01", "password": "StartStuProf!1"})
    chk("login_embeds_csm_200", lg_prof.status_code == 200 and lg_prof.json().get("access_token"))
    prof_acc = {"Authorization": f"Bearer {lg_prof.json()['access_token']}"}
    prof_ref = lg_prof.json()["refresh_token"]

    chk("access_token_rejected_on_refresh_401", client.post("/auth/refresh", json={"refresh_token": lg_prof.json()["access_token"]}).status_code == 401)
    chk("refresh_token_rejected_as_access_401", client.get("/auth/me", headers={"Authorization": f"Bearer {prof_ref}"}).status_code == 401)
    chk("no_raw_hash_in_jwt_payload", "$2b$" not in lg_prof.json()["access_token"] and "$2b$" not in prof_ref)
    chk("missing_csm_401", client.get("/auth/me", headers=t_no_csm).status_code == 401)
    chk("tampered_csm_401", client.get("/auth/me", headers=t_bad_csm).status_code == 401)
    chk("inactive_403", client.get("/auth/me", headers=t_inact).status_code == 403)
    chk("pm_change_pw_403", client.post("/auth/change-password", headers=t_pm, json={"current_password": "StrongPM!99", "new_password": "NewValidPM!99", "confirm_password": "NewValidPM!99"}).status_code == 403)

    lg_orph = client.post("/auth/login", json={"email": "ORPH01", "password": "StartStuOrph!1"})
    orph_acc = {"Authorization": f"Bearer {lg_orph.json()['access_token']}"}
    orph_ref = lg_orph.json()["refresh_token"]

    # --- C. Change-password validation (incl. >72B, unicode >72B, null, default, mismatch, reuse) ---
    chk("chg_pw_unauth_401", client.post("/auth/change-password", json={"current_password": "x", "new_password": "NewValidPw!9", "confirm_password": "NewValidPw!9"}).status_code == 401)
    chk("chg_pw_wrong_current_401", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "WRONG", "new_password": "NewValidPw!9", "confirm_password": "NewValidPw!9"}).status_code == 401)
    chk("chg_pw_mismatch_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": "NewValidPw!9", "confirm_password": "OtherValid!9"}).status_code == 400)
    chk("chg_pw_weak_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": "short", "confirm_password": "short"}).status_code == 400)
    chk("chg_pw_73b_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": pw_73, "confirm_password": pw_73}).status_code == 400)
    chk("chg_pw_unicode_73b_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": pw_unicode_over, "confirm_password": pw_unicode_over}).status_code == 400)
    chk("chg_pw_null_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": pw_null, "confirm_password": pw_null}).status_code == 400)
    chk("chg_pw_default_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": "Password123!", "confirm_password": "Password123!"}).status_code == 400)
    chk("chg_pw_same_as_old_400", client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": "StartStuProf!1", "confirm_password": "StartStuProf!1"}).status_code == 400)

    r_cp = client.post("/auth/change-password", headers=prof_acc, json={"current_password": "StartStuProf!1", "new_password": "ChangedStuProf!9", "confirm_password": "ChangedStuProf!9"})
    chk("chg_pw_success_200_no_store", r_cp.status_code == 200 and r_cp.headers.get("cache-control") == "no-store" and r_cp.headers.get("pragma") == "no-cache" and "password_hash" not in r_cp.text)
    chk("old_pw_rejected_after_chg", client.post("/auth/login", json={"email": "SP01", "password": "StartStuProf!1"}).status_code == 401)
    chk("new_pw_works_after_chg", client.post("/auth/login", json={"email": "SP01", "password": "ChangedStuProf!9"}).status_code == 200)
    chk("old_access_jwt_invalidated_401", client.get("/auth/me", headers=prof_acc).status_code == 401)
    chk("old_refresh_jwt_invalidated_401", client.post("/auth/refresh", json={"refresh_token": prof_ref}).status_code == 401)
    chk("other_user_jwt_unaffected_200", client.get("/auth/me", headers=t_oth).status_code == 200)
    chk("other_user_refresh_unaffected_200", client.post("/auth/refresh", json={"refresh_token": t_oth_ref}).status_code == 200)

    # --- D. Commit-failure rollback ---
    with patch("sqlalchemy.orm.session.Session.commit", side_effect=RuntimeError("simulated db commit fail")):
        r_rb = client.post("/auth/change-password", headers=t_oth, json={"current_password": "StartStuOth!1", "new_password": "ShouldRollback!9", "confirm_password": "ShouldRollback!9"})
    chk("chg_pw_commit_fail_rolls_back", r_rb.status_code == 500 and client.post("/auth/login", json={"email": "OTH01", "password": "StartStuOth!1"}).status_code == 200)

    # --- E. Admin profiled & legacy orphan recovery + session invalidation ---
    lg_prof2 = client.post("/auth/login", json={"email": "SP01", "password": "ChangedStuProf!9"})
    prof_acc2 = {"Authorization": f"Bearer {lg_prof2.json()['access_token']}"}
    r_ar = client.post("/admin/students/SP01/reset-password", headers=t_adm)
    tp1 = r_ar.json().get("temporary_password", "")
    chk("admin_reg_reset_200_len12_no_store", r_ar.status_code == 200 and len(tp1) == 12 and r_ar.headers.get("cache-control") == "no-store")
    chk("admin_reg_reset_invalidates_student_jwt_401", client.get("/auth/me", headers=prof_acc2).status_code == 401)
    chk("prof_reg_blocks_cross_role_403", client.post("/admin/students/BR01/reset-password", headers=t_adm).status_code == 403)
    lg_tmp = client.post("/auth/login", json={"email": "SP01", "password": tp1})
    tmp_acc = {"Authorization": f"Bearer {lg_tmp.json()['access_token']}"}
    chk("temp_pw_replaced_via_chg_pw_200", client.post("/auth/change-password", headers=tmp_acc, json={"current_password": tp1, "new_password": pw_72, "confirm_password": pw_72}).status_code == 200)

    chk("orphan_reg_reset_404", client.post("/admin/students/ORPH01/reset-password", headers=t_adm).status_code == 404)
    chk("orphan_uid_blocks_staff_403", client.post(f"/admin/users/{ids['mentor']}/reset-password", headers=t_adm).status_code == 403)
    chk("orphan_uid_blocks_mentor_caller_403", client.post(f"/admin/users/{ids['orph']}/reset-password", headers=t_men).status_code == 403)
    r_or = client.post(f"/admin/users/{ids['orph']}/reset-password", headers=t_adm)
    tp2 = r_or.json().get("temporary_password", "")
    chk("orphan_uid_reset_200_len12_no_store", r_or.status_code == 200 and r_or.json().get("has_student_profile") is False and len(tp2) == 12 and r_or.headers.get("cache-control") == "no-store")
    chk("orphan_uid_reset_invalidates_access_401", client.get("/auth/me", headers=orph_acc).status_code == 401)
    chk("orphan_uid_reset_invalidates_refresh_401", client.post("/auth/refresh", json={"refresh_token": orph_ref}).status_code == 401)

    db = Session()
    try:
        sc = db.query(AssessmentScore).count()
        oc = db.query(Student).filter(Student.user_id == ids["orph"]).count()
        logs = db.query(PasswordResetLog).all()
        no_leak = all(tp1 not in (l.message or "") and tp2 not in (l.message or "") and pw_72 not in (l.message or "") for l in logs)
        chk("academic_records_and_no_orphan_profile_no_log_leak", sc == 1 and oc == 0 and no_leak and len(logs) >= 4)
    finally:
        db.close()

    # --- F. Rate limit ---
    reset_rate_limits()
    rl = [client.post("/auth/change-password", headers=t_oth, json={"current_password": "bad", "new_password": "NewValidPw!9", "confirm_password": "NewValidPw!9"}).status_code for _ in range(11)]
    chk("chg_pw_rate_limit_429", rl[-1] == 429, f"last3={rl[-3:]}")
    reset_rate_limits()

    inner.dependency_overrides.clear()
    bad = [n for n, ok in checks if not ok]
    print(f"\nSECURITY_RELEASE_TESTS: passed={len(checks) - len(bad)}/{len(checks)} failed={len(bad)}")
    return 0 if not bad else 1


if __name__ == "__main__":
    raise SystemExit(run_all())
