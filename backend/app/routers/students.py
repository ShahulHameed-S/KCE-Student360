import json
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional

from app.dependencies import get_db, get_current_user, RoleRequired
from app.models.user import User
from app.models.student import Student
from app.models.score import AssessmentScore, StudentAnalytics
from app.models.submission import StudentProject, StudentCertification, StudentAchievement
from app.models.resume import Resume
from app.models.profile import StudentAbout, UserProfile
from app.models.portfolio import PortfolioCustomization
from app.services.recommendation_service import get_student_recommendations
from app.utils.response_utils import error_response
from app.schemas.student import StudentAboutSchema

router = APIRouter()

def resolve_student(db: Session, id_or_register_no: str) -> Optional[Student]:
    """
    Resolves a student record from register_no (case-insensitive),
    numeric Student.id, or numeric Student.user_id.
    """
    if not id_or_register_no:
        return None

    clean = str(id_or_register_no).strip()
    if not clean:
        return None

    from sqlalchemy import func
    # 1. Primary lookup by register_no case-insensitive match
    student = db.query(Student).filter(
        func.lower(Student.register_no) == clean.lower()
    ).first()
    if student:
        return student

    # 2. Second lookup by numeric Student.id or Student.user_id if clean is purely digits
    if clean.isdigit():
        student = db.query(Student).filter(Student.id == int(clean)).first()
        if student:
            return student

        student = db.query(Student).filter(Student.user_id == int(clean)).first()
        if student:
            return student

    return None

def check_student_profile_access(db: Session, current_user: User, student: Student):
    """
    Role-based access check:
    - admin, faculty: full access
    - mentor: allowed if assigned via mentor_assignments table
    - student: allowed if viewing own profile
    """
    if current_user.role in ["admin", "faculty"]:
        return

    if current_user.role == "mentor":
        from app.models.student import MentorAssignment
        is_assigned = db.query(MentorAssignment).filter(
            MentorAssignment.mentor_id == current_user.id,
            MentorAssignment.student_id == student.id
        ).first()
        if not is_assigned:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not assigned to this student"
            )
        return

    if current_user.role == "student":
        u_username = (current_user.username or "").strip().lower()
        u_email = (current_user.email or "").strip().lower()
        s_reg = (student.register_no or "").strip().lower()
        s_email = (student.email or "").strip().lower()

        u_local = u_email.split("@")[0].strip() if "@" in u_email else ""
        is_self = (
            (current_user.id == student.user_id) or
            (bool(u_username) and bool(s_reg) and u_username == s_reg) or
            (bool(u_email) and bool(s_email) and u_email == s_email) or
            (bool(u_local) and bool(s_reg) and u_local == s_reg)
        )
        if not is_self:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access your own profile"
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied"
    )

DEFAULT_HEADLINE = "AI & DS Student | Java Full Stack Developer | Aspiring AI Engineer"
DEFAULT_ABOUT_ME = (
    "I am Shahul, an Artificial Intelligence and Data Science student at Karpagam College of Engineering. "
    "I am passionate about building useful software solutions that combine AI, full stack development, "
    "and real-world problem solving.\n\n"
    "I have experience working on projects related to student performance tracking, AI-based systems, "
    "portfolio generation, deepfake detection, and offline AI applications. I enjoy learning new technologies "
    "and applying them to create practical projects that can help students, institutions, and users in real life.\n\n"
    "My goal is to become a skilled AI Engineer and Java Full Stack Developer by continuously improving my "
    "programming, problem-solving, and project development skills."
)
DEFAULT_CAREER_OBJ = (
    "To build a strong career as an AI Engineer and Java Full Stack Developer by using my knowledge in "
    "Artificial Intelligence, Data Science, and software development to create innovative, practical, "
    "and impactful solutions. I aim to continuously improve my technical skills, work on real-world projects, "
    "and contribute effectively to organizations through problem-solving, teamwork, and continuous learning."
)
DEFAULT_SKILLS = [
    "AI & Data Science", "Java", "React", "Full Stack Development", 
    "Python", "DSA", "DBMS", "FastAPI", "PostgreSQL"
]

def resolve_student_profile_image(student: Student, db: Session):
    """Resolves profile image priority: Student.profile_image -> UserProfile.profile_image -> '' (signed for private buckets)."""
    from app.utils.file_utils import resolve_storage_url
    try:
        if student.profile_image and student.profile_image.strip():
            return resolve_storage_url(student.profile_image), "students.profile_image"
        if student.user_id:
            user_prof = db.query(UserProfile).filter(UserProfile.user_id == student.user_id).first()
            if user_prof and user_prof.profile_image and user_prof.profile_image.strip():
                return resolve_storage_url(user_prof.profile_image), "user_profiles.profile_image"
    except Exception:
        pass
    return "", "default_fallback"

def serialize_student_flat(student: Student, db: Session) -> dict:
    """Serializes a student into a dictionary containing both flat fields and nested objects for compatibility."""
    analytics_obj = db.query(StudentAnalytics).filter(StudentAnalytics.student_id == student.id).first()
    
    domain_scores = {
        "DSA": analytics_obj.dsa_average if analytics_obj else 0.0,
        "DBMS": analytics_obj.dbms_average if analytics_obj else 0.0,
        "FullStack": analytics_obj.fullstack_average if analytics_obj else 0.0,
        "Aptitude": analytics_obj.aptitude_average if analytics_obj else 0.0,
        "Coding": analytics_obj.coding_average if analytics_obj else 0.0,
        "Academic": analytics_obj.academic_average if analytics_obj else 0.0,
        "Technical": analytics_obj.technical_average if analytics_obj else 0.0
    }

    img_url, img_src = resolve_student_profile_image(student, db)

    ext_url = ""
    cust = db.query(PortfolioCustomization).filter(PortfolioCustomization.student_id == student.id).first()
    if cust and cust.section_visibility_json:
        try:
            parsed = json.loads(cust.section_visibility_json)
            if isinstance(parsed, dict):
                ext_url = parsed.get("external_portfolio_url", "")
        except Exception:
            pass

    from app.utils.url_utils import build_portfolio_urls
    port_urls = build_portfolio_urls(student.register_no, ext_url)

    student_dict = {
        "id": student.id,
        "user_id": student.user_id,
        "userId": student.user_id,
        "register_no": student.register_no,
        "registerNo": student.register_no,
        "name": student.name,
        "email": student.email,
        "phone": student.phone or "",
        "department": student.department,
        "year": student.year,
        "section": student.section,
        "batch": student.batch,
        "cgpa": student.cgpa,
        "avatar_url": img_url,
        "profile_image_url": img_url,
        "image_url": img_url,
        "profile_image": img_url,
        "profileImage": img_url,
        "avatar_source": img_src,
        "external_portfolio_url": port_urls["external_portfolio_url"],
        "default_portfolio_url": port_urls["default_portfolio_url"],
        "student360_portfolio_url": port_urls["student360_portfolio_url"],
        "overall_score": analytics_obj.overall_score if analytics_obj else 0.0,
        "overallScore": analytics_obj.overall_score if analytics_obj else 0.0,
        "domain_scores": domain_scores,
        "domainScores": domain_scores,
        "strongest_domain": analytics_obj.strongest_domain if analytics_obj else None,
        "strongestDomain": analytics_obj.strongest_domain if analytics_obj else None,
        "weakest_domain": analytics_obj.weakest_domain if analytics_obj else None,
        "weakestDomain": analytics_obj.weakest_domain if analytics_obj else None
    }
    return student_dict

@router.get("", response_model=List[Dict[str, Any]])
async def get_all_students(
    current_user: User = Depends(RoleRequired(["admin", "faculty", "mentor"])),
    db: Session = Depends(get_db),
):
    """Retrieves students list scoped by role (mentors see assigned students only)."""
    if current_user.role == "mentor":
        from app.services.mentor_assignment_service import resolve_mentor_students
        students = resolve_mentor_students(db, current_user)
    else:
        students = db.query(Student).all()
    return [serialize_student_flat(s, db) for s in students if s.register_no and not s.register_no.lower().startswith("22ad")]

@router.get("/recommend")
async def recommend_students(
    domain: str = Query("DSA"),
    limit: int = Query(10),
    current_user: User = Depends(RoleRequired(["admin", "faculty", "mentor"])),
    db: Session = Depends(get_db),
):
    """Retrieves student recommendations ranked by domain score (scoped by role)."""
    allowed_ids = None
    if current_user.role == "mentor":
        from app.services.mentor_assignment_service import resolve_mentor_students
        allowed_ids = [s.id for s in resolve_mentor_students(db, current_user)]
    return get_student_recommendations(db, domain, limit, allowed_student_ids=allowed_ids)

@router.get("/debug/profile-access/{register_no}")
async def debug_student_profile_access(
    register_no: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleRequired(["admin"]))
):
    """Debug endpoint to verify profile access permissions for current logged in user."""
    from sqlalchemy import func
    from app.models.student import MentorAssignment

    student = resolve_student(db, register_no)
    if not student:
        return {
            "current_user_email": current_user.email,
            "current_user_role": current_user.role,
            "register_no_requested": register_no,
            "student_found": False,
            "access_allowed": False,
            "reason": "student not found"
        }

    access_allowed = False
    reason = "access denied"
    is_own_student = False
    mentor_assignment_found = False

    if current_user.role in ["admin", "faculty"]:
        access_allowed = True
        reason = f"{current_user.role} accessing student profile"
    elif current_user.role == "student":
        is_own_student = (
            (current_user.id == student.user_id) or
            (current_user.username and current_user.username.strip().lower() == student.register_no.strip().lower()) or
            (current_user.email and current_user.email.strip().lower() == student.email.strip().lower()) or
            (current_user.email and current_user.email.strip().lower() == student.register_no.strip().lower())
        )
        access_allowed = is_own_student
        reason = "student accessing own profile" if is_own_student else "student attempting to access another student profile"
    elif current_user.role == "mentor":
        assign = db.query(MentorAssignment).filter(
            MentorAssignment.mentor_id == current_user.id,
            MentorAssignment.student_id == student.id
        ).first()
        mentor_assignment_found = assign is not None
        access_allowed = mentor_assignment_found
        reason = "mentor assigned through mentor_assignments" if mentor_assignment_found else "mentor not assigned to student"

    return {
        "current_user_email": current_user.email,
        "current_user_role": current_user.role,
        "register_no_requested": register_no,
        "student_found": True,
        "student_id": student.id,
        "student_user_id": student.user_id,
        "current_user_id": current_user.id,
        "is_own_student": is_own_student,
        "mentor_assignment_found": mentor_assignment_found,
        "access_allowed": access_allowed,
        "reason": reason
    }

@router.get("/debug/{id_or_register_no}")
async def debug_student_by_id(
    id_or_register_no: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleRequired(["admin"]))
):
    """Debug endpoint to verify student lookup and mentor access rules."""
    from sqlalchemy import func
    from app.models.student import MentorAssignment
    
    student = None
    if str(id_or_register_no).isdigit():
        student = db.query(Student).filter(Student.id == int(id_or_register_no)).first()
        if not student:
            student = db.query(Student).filter(Student.user_id == int(id_or_register_no)).first()
            
    if not student:
        student = db.query(Student).filter(func.lower(Student.register_no) == func.lower(str(id_or_register_no))).first()

    if not student:
        return {
            "requested": id_or_register_no,
            "student_found": False,
            "student_id": None,
            "user_id": None,
            "register_no": None,
            "avatar_url": "",
            "source": "student_not_found",
            "mentor_email": current_user.email,
            "mentor_access": False,
            "access_reason": "student_not_found",
            "projects_count": 0,
            "achievements_count": 0,
            "certifications_count": 0,
            "scores_count": 0,
            "analytics_exists": False
        }

    img_url, img_src = resolve_student_profile_image(student, db)

    mentor_access = False
    access_reason = "denied"
    
    if current_user.role in ["admin", "faculty"]:
        mentor_access = True
        access_reason = "admin" if current_user.role == "admin" else "faculty"
    elif current_user.role == "mentor":
        is_assigned = db.query(MentorAssignment).filter(
            MentorAssignment.mentor_id == current_user.id,
            MentorAssignment.student_id == student.id
        ).first()
        
        if is_assigned:
            mentor_access = True
            access_reason = "explicit_assignment"
        else:
            mentor_access = False
            access_reason = "not_assigned"

    projects_count = db.query(StudentProject).filter(StudentProject.student_id == student.id).count()
    certs_count = db.query(StudentCertification).filter(StudentCertification.student_id == student.id).count()
    achieve_count = db.query(StudentAchievement).filter(StudentAchievement.student_id == student.id).count()
    scores_count = db.query(AssessmentScore).filter(AssessmentScore.student_id == student.id).count()
    analytics_obj = db.query(StudentAnalytics).filter(StudentAnalytics.student_id == student.id).first()

    from app.models.profile import UserProfile
    user_prof = db.query(UserProfile).filter(UserProfile.user_id == student.user_id).first() if student.user_id else None
    u_img = user_prof.profile_image if user_prof and user_prof.profile_image else ""
    s_img = student.profile_image or ""

    url_http_status = None

    return {
        "requested": id_or_register_no,
        "student_found": True,
        "student_id": student.id,
        "user_id": student.user_id,
        "register_no": student.register_no,
        "student_profile_image": s_img,
        "user_profile_image": u_img,
        "avatar_url": img_url,
        "profile_image_url": img_url,
        "image_url": img_url,
        "profile_image": img_url,
        "avatar_source": img_src,
        "source": img_src,
        "is_public_url": bool(img_url.startswith("http://") or img_url.startswith("https://")),
        "is_blob_url": bool(img_url.startswith("blob:")),
        "is_data_url": bool(img_url.startswith("data:image")),
        "is_localhost_url": bool("localhost" in img_url or "127.0.0.1" in img_url),
        "is_relative_upload_url": bool(img_url.startswith("/uploads")),
        "url_http_status": url_http_status,
        "mentor_email": current_user.email,
        "mentor_access": mentor_access,
        "access_reason": access_reason,
        "projects_count": projects_count,
        "achievements_count": achieve_count,
        "certifications_count": certs_count,
        "scores_count": scores_count,
        "analytics_exists": analytics_obj is not None
    }

@router.get("/me")
async def get_my_student_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves full profile details for the active logged-in student."""
    from sqlalchemy import func

    student = None
    # 1. Primary lookup by user_id
    student = db.query(Student).filter(Student.user_id == current_user.id).first()

    # 2. Lookup by username / register_no
    if not student and current_user.username:
        clean_u = current_user.username.strip().lower()
        student = db.query(Student).filter(func.lower(Student.register_no) == clean_u).first()

    # 3. Lookup by email
    if not student and current_user.email:
        clean_e = current_user.email.strip().lower()
        student = db.query(Student).filter(func.lower(Student.email) == clean_e).first()
        if not student:
            reg_part = clean_e.split("@")[0]
            student = db.query(Student).filter(func.lower(Student.register_no) == reg_part).first()

    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for active user account"
        )

    return await get_student_by_id(id_or_register_no=student.register_no, db=db, current_user=current_user)

@router.get("/{id_or_register_no}")
async def get_student_by_id(
    id_or_register_no: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Retrieves full profile details for a student.
    Accepts student ID (integer), user_id, or register_no.
    """
    # 1. Fetch student safely via resolve_student
    student = resolve_student(db, id_or_register_no)

    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{id_or_register_no}' not found"
        )

    # 2. Access control check
    check_student_profile_access(db, current_user, student)

    # 2. Fetch related details
    analytics_obj = db.query(StudentAnalytics).filter(StudentAnalytics.student_id == student.id).first()
    about_obj = db.query(StudentAbout).filter(StudentAbout.student_id == student.id).first()
    resume_obj = db.query(Resume).filter(Resume.student_id == student.id, Resume.use_in_portfolio == True).first()
    custom_obj = db.query(PortfolioCustomization).filter(PortfolioCustomization.student_id == student.id).first()

    projects = db.query(StudentProject).filter(StudentProject.student_id == student.id).all()
    certifications = db.query(StudentCertification).filter(StudentCertification.student_id == student.id).all()
    achievements = db.query(StudentAchievement).filter(StudentAchievement.student_id == student.id).all()

    # Formulate performance dictionary representation
    domain_scores = {
        "DSA": analytics_obj.dsa_average if analytics_obj else 0.0,
        "DBMS": analytics_obj.dbms_average if analytics_obj else 0.0,
        "FullStack": analytics_obj.fullstack_average if analytics_obj else 0.0,
        "Aptitude": analytics_obj.aptitude_average if analytics_obj else 0.0,
        "Coding": analytics_obj.coding_average if analytics_obj else 0.0,
        "Academic": analytics_obj.academic_average if analytics_obj else 0.0,
        "Technical": analytics_obj.technical_average if analytics_obj else 0.0
    }

    performance_dict = {
        "overall_score": analytics_obj.overall_score if analytics_obj else 0.0,
        "overallScore": analytics_obj.overall_score if analytics_obj else 0.0,
        "domain_scores": domain_scores,
        "domainScores": domain_scores,
        "strongest_domain": analytics_obj.strongest_domain if analytics_obj else None,
        "weakest_domain": analytics_obj.weakest_domain if analytics_obj else None
    }

    # Serialization helpers
    def to_dict(obj):
        if not obj:
            return {}
        d = {}
        for col in obj.__table__.columns:
            val = getattr(obj, col.name)
            if isinstance(val, (date, datetime)):
                d[col.name] = val.isoformat()
            else:
                d[col.name] = val
        return d

    # Formulate responses with camelCase aliases where necessary
    student_flat = serialize_student_flat(student, db)
    
    analytics_dict = to_dict(analytics_obj)
    
    # About details with fallbacks
    about_skills = DEFAULT_SKILLS
    headline = DEFAULT_HEADLINE
    about_me = DEFAULT_ABOUT_ME
    career_objective = DEFAULT_CAREER_OBJ
    
    if about_obj:
        if about_obj.headline:
            headline = about_obj.headline
        if about_obj.about_me:
            about_me = about_obj.about_me
        if about_obj.career_objective:
            career_objective = about_obj.career_objective
        if about_obj.skills_json:
            try:
                about_skills = json.loads(about_obj.skills_json)
            except Exception:
                pass

    about_dict = {
        "headline": headline,
        "about_me": about_me,
        "aboutMe": about_me,
        "career_objective": career_objective,
        "careerObjective": career_objective,
        "skills": about_skills
    }

    resume_dict = {}
    if resume_obj:
        resume_skills = []
        if resume_obj.key_skills_json:
            try:
                resume_skills = json.loads(resume_obj.key_skills_json)
            except Exception:
                pass
                
        from app.utils.file_utils import resolve_storage_url
        signed_resume_url = resolve_storage_url(resume_obj.file_path)
        resume_dict = {
            "id": resume_obj.id,
            "resume_title": resume_obj.resume_title,
            "resumeTitle": resume_obj.resume_title,
            "preferred_role": resume_obj.preferred_role or "",
            "preferredRole": resume_obj.preferred_role or "",
            "career_objective": resume_obj.career_objective or "",
            "careerObjective": resume_obj.career_objective or "",
            "key_skills": resume_skills,
            "keySkills": resume_skills,
            "file_name": resume_obj.file_name,
            "fileName": resume_obj.file_name,
            "file_url": signed_resume_url,
            "fileUrl": signed_resume_url,
            "github_url": resume_obj.github_url or "",
            "linkedin_url": resume_obj.linkedin_url or "",
            "portfolio_url": resume_obj.portfolio_url or "",
            "use_in_portfolio": resume_obj.use_in_portfolio,
            "useInPortfolio": resume_obj.use_in_portfolio
        }

    custom_dict = {}
    if custom_obj:
        custom_skills = []
        if custom_obj.skills_json:
            try:
                custom_skills = json.loads(custom_obj.skills_json)
            except Exception:
                pass
                
        custom_visibility = {}
        if custom_obj.section_visibility_json:
            try:
                custom_visibility = json.loads(custom_obj.section_visibility_json)
            except Exception:
                pass

        custom_dict = {
            "headline": custom_obj.headline or "",
            "about_me": custom_obj.about_me or "",
            "career_objective": custom_obj.career_objective or "",
            "skills": custom_skills,
            "github_url": custom_obj.github_url or "",
            "linkedin_url": custom_obj.linkedin_url or "",
            "email": custom_obj.email or "",
            "phone": custom_obj.phone or "",
            "location": custom_obj.location or "",
            "theme": custom_obj.theme or "Dark Minimal",
            "section_visibility_json": custom_visibility,
            "resume_visibility": custom_obj.resume_visibility
        }

    from app.utils.file_utils import resolve_storage_url
    serialized_projects = []
    for p in projects:
        pd = to_dict(p)
        tech_list = []
        if p.tech_stack:
            try:
                if p.tech_stack.startswith("["):
                    tech_list = json.loads(p.tech_stack)
                else:
                    tech_list = [s.strip() for s in p.tech_stack.split(",") if s.strip()]
            except Exception:
                tech_list = [p.tech_stack]
        pd["tech_stack"] = tech_list
        pd["techStack"] = tech_list
        if pd.get("proof_file"):
            pd["proof_file"] = resolve_storage_url(pd["proof_file"])
        serialized_projects.append(pd)

    serialized_certs = []
    for c in certifications:
        cd = to_dict(c)
        if cd.get("proof_file"):
            cd["proof_file"] = resolve_storage_url(cd["proof_file"])
        serialized_certs.append(cd)

    serialized_achievements = []
    for a in achievements:
        ad = to_dict(a)
        if ad.get("proof_file"):
            ad["proof_file"] = resolve_storage_url(ad["proof_file"])
        serialized_achievements.append(ad)

    # Combine both flat fields and nested dictionaries to avoid frontend access crashes
    response_data = {
        **student_flat,
        "student": student_flat,
        "analytics": analytics_dict,
        "about": about_dict,
        "performance": performance_dict,
        "projects": serialized_projects,
        "certifications": serialized_certs,
        "achievements": serialized_achievements,
        "resume": resume_dict,
        "portfolio_customization": custom_dict,
        "portfolioCustomization": custom_dict
    }

    return response_data

@router.get("/{id_or_register_no}/performance")
async def get_student_performance(
    id_or_register_no: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves detailed test history logs and analytics averages for a student."""
    # 1. Fetch student safely via resolve_student
    student = resolve_student(db, id_or_register_no)

    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{id_or_register_no}' not found"
        )

    # 2. Access control check
    check_student_profile_access(db, current_user, student)

    analytics_obj = db.query(StudentAnalytics).filter(StudentAnalytics.student_id == student.id).first()
    scores = db.query(AssessmentScore).filter(
        AssessmentScore.student_id == student.id
    ).order_by(AssessmentScore.assessment_date.desc()).all()

    # Formulate domain scores mapping
    domain_scores = {
        "DSA": analytics_obj.dsa_average if analytics_obj else 0.0,
        "DBMS": analytics_obj.dbms_average if analytics_obj else 0.0,
        "FullStack": analytics_obj.fullstack_average if analytics_obj else 0.0,
        "Aptitude": analytics_obj.aptitude_average if analytics_obj else 0.0,
        "Coding": analytics_obj.coding_average if analytics_obj else 0.0,
        "Academic": analytics_obj.academic_average if analytics_obj else 0.0,
        "Technical": analytics_obj.technical_average if analytics_obj else 0.0
    }

    # Map score history list
    score_history = []
    for sc in scores:
        iso_date = sc.assessment_date.date().isoformat()
        score_history.append({
            "id": sc.id,
            "date": iso_date,
            "assessment_date": iso_date,
            "assessmentDate": iso_date,
            "assessment_name": sc.assessment_name,
            "assessmentName": sc.assessment_name,
            "category": sc.category,
            "score": sc.score,
            "max_marks": sc.max_marks,
            "maxMarks": sc.max_marks,
            "percentage": sc.percentage
        })

    # Find best and lowest assessment
    best_item = None
    lowest_item = None
    if score_history:
        best_item = max(score_history, key=lambda x: x["percentage"])
        lowest_item = min(score_history, key=lambda x: x["percentage"])

    summary = {
        "total_assessments": analytics_obj.total_assessments if analytics_obj else 0,
        "totalAssessments": analytics_obj.total_assessments if analytics_obj else 0,
        "average_test_score": analytics_obj.average_test_score if analytics_obj else 0.0,
        "averageTestScore": analytics_obj.average_test_score if analytics_obj else 0.0,
        "best_assessment": best_item or {},
        "bestAssessment": best_item or {},
        "lowest_assessment": lowest_item or {},
        "lowestAssessment": lowest_item or {},
        "improvement_trend": analytics_obj.improvement_trend if analytics_obj else "Stable",
        "improvementTrend": analytics_obj.improvement_trend if analytics_obj else "Stable",
        "placement_readiness_score": analytics_obj.placement_readiness_score if analytics_obj else 0.0,
        "placementReadinessScore": analytics_obj.placement_readiness_score if analytics_obj else 0.0,
        "placement_readiness_level": analytics_obj.placement_readiness_level if analytics_obj else "Needs Training",
        "placementReadinessLevel": analytics_obj.placement_readiness_level if analytics_obj else "Needs Training"
    }

    return {
        "student_id": student.id,
        "studentId": student.id,
        "register_no": student.register_no,
        "registerNo": student.register_no,
        "overall_score": analytics_obj.overall_score if analytics_obj else 0.0,
        "overallScore": analytics_obj.overall_score if analytics_obj else 0.0,
        "domain_scores": domain_scores,
        "domainScores": domain_scores,
        "strongest_domain": analytics_obj.strongest_domain if analytics_obj else None,
        "strongestDomain": analytics_obj.strongest_domain if analytics_obj else None,
        "weakest_domain": analytics_obj.weakest_domain if analytics_obj else None,
        "weakestDomain": analytics_obj.weakest_domain if analytics_obj else None,
        "score_history": score_history,
        "scoreHistory": score_history,
        "summary": summary
    }

@router.get("/{register_no}/about")
async def get_student_about(register_no: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieves student About Me configuration parameters with role-based access check."""
    student = resolve_student(db, register_no)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    check_student_profile_access(db, current_user, student)

    about_obj = db.query(StudentAbout).filter(StudentAbout.student_id == student.id).first()

    headline = DEFAULT_HEADLINE
    about_me = DEFAULT_ABOUT_ME
    career_objective = DEFAULT_CAREER_OBJ
    skills = DEFAULT_SKILLS

    if about_obj:
        if about_obj.headline:
            headline = about_obj.headline
        if about_obj.about_me:
            about_me = about_obj.about_me
        if about_obj.career_objective:
            career_objective = about_obj.career_objective
        if about_obj.skills_json:
            try:
                skills = json.loads(about_obj.skills_json)
            except Exception:
                pass

    return {
        "headline": headline,
        "about_me": about_me,
        "aboutMe": about_me,
        "career_objective": career_objective,
        "careerObjective": career_objective,
        "skills": skills
    }

@router.put("/{register_no}/about")
async def update_student_about(
    register_no: str,
    payload: StudentAboutSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Updates student's own About Me configuration (owning student or admin only)."""
    student = resolve_student(db, register_no)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    if current_user.role == "student":
        check_student_profile_access(db, current_user, student)
    elif current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Permission denied. Only the student or admin can update About Me.")

    about_obj = db.query(StudentAbout).filter(StudentAbout.student_id == student.id).first()
    if not about_obj:
        about_obj = StudentAbout(student_id=student.id)
        db.add(about_obj)

    about_obj.headline = payload.headline
    about_obj.about_me = payload.about_me or payload.aboutMe
    about_obj.career_objective = payload.career_objective or payload.careerObjective
    
    if payload.skills:
        about_obj.skills_json = json.dumps(payload.skills)

    db.commit()
    db.refresh(about_obj)

    return {
        "headline": about_obj.headline,
        "about_me": about_obj.about_me,
        "aboutMe": about_obj.about_me,
        "career_objective": about_obj.career_objective,
        "careerObjective": about_obj.career_objective,
        "skills": payload.skills
    }
