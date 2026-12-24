from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from app.dependencies import get_db, get_current_active_user
from app.models.user import User
from app.schemas.auth import (
    LoginRequest, TokenResponse, UserAuthResponse, RefreshTokenRequest,
    ForgotPasswordRequest, VerifyOtpRequest, ResetPasswordRequest, ChangePasswordRequest,
)
from app.services.auth_service import authenticate_user, create_user_auth_payload
from app.utils.security import (
    create_access_token, create_refresh_token, decode_token,
    compute_credential_marker, verify_credential_marker, verify_password,
    get_password_hash, validate_password_for_bcrypt,
)
from app.utils.rate_limit import enforce_rate_limit, get_client_ip
from app.utils.response_utils import error_response

router = APIRouter()

@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Authenticates the user and returns access/refresh JWT tokens."""
    import time
    ip = get_client_ip(request)
    ident_key = (payload.email or "").strip().lower()[:128]
    enforce_rate_limit(f"login_ip:{ip}", max_requests=30, window_seconds=60)
    enforce_rate_limit(f"login_id:{ip}:{ident_key}", max_requests=10, window_seconds=60)
    start = time.time()
    user = authenticate_user(db, payload.email, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "success": False,
                "error": {
                    "code": "AUTH_INVALID_CREDENTIALS",
                    "message": "Invalid email/register number or password",
                    "details": None
                }
            }
        )

    # Encode details into token data payload including keyed HMAC credential-state marker
    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "csm": compute_credential_marker(user.id, user.password_hash),
    }

    access_token = create_access_token(data=token_data)
    refresh_token = create_refresh_token(data=token_data)
    user_payload = create_user_auth_payload(user, db)

    duration = time.time() - start
    print(f"[TIMING] POST /auth/login took {duration:.4f} seconds.")

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user_payload
    }

@router.get("/me", response_model=UserAuthResponse)
async def get_me(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    """Retrieves metadata of the currently authenticated active user."""
    import time
    start = time.time()
    res = create_user_auth_payload(current_user, db)
    duration = time.time() - start
    print(f"[TIMING] GET /auth/me took {duration:.4f} seconds.")
    return res

@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    """Validates the refresh token and returns a new pair of access and refresh tokens."""
    try:
        token_data = decode_token(payload.refresh_token)
        # Verify token type is refresh
        if token_data.get("type") != "refresh":
            raise Exception()
            
        user_id = token_data.get("sub")
        if not user_id:
            raise Exception()
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "success": False,
                "error": {
                    "code": "AUTH_INVALID_TOKEN",
                    "message": "Invalid or expired token",
                    "details": None
                }
            }
        )

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "success": False,
                "error": {
                    "code": "AUTH_INVALID_TOKEN",
                    "message": "Invalid or expired token",
                    "details": None
                }
            }
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "success": False,
                "error": {
                    "code": "AUTH_INACTIVE_USER",
                    "message": "User account is inactive",
                    "details": None
                }
            }
        )

    if not verify_credential_marker(token_data.get("csm"), user.id, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "success": False,
                "error": {
                    "code": "AUTH_INVALID_TOKEN",
                    "message": "Invalid or expired token",
                    "details": None
                }
            }
        )

    new_token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "csm": compute_credential_marker(user.id, user.password_hash),
    }

    access_token = create_access_token(data=new_token_data)
    refresh_token = create_refresh_token(data=new_token_data)
    user_payload = create_user_auth_payload(user, db)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user_payload
    }

@router.post("/logout")
async def logout():
    """Logs out the user (stateless JWT deletion occurs client-side)."""
    return {
        "success": True,
        "message": "Logged out successfully"
    }


@router.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Authenticated self-service password change for supported roles
    (admin, faculty, mentor, student).
    - Verifies current password before updating.
    - Rejects mismatched confirmation, weak passwords, historical default, and reusing current password.
    - Never logs or returns passwords/hashes; emits Cache-Control: no-store.
    - Changing password automatically invalidates all prior access & refresh JWTs
      for this account via the keyed HMAC credential-state marker (`csm`).
    """
    from app.models.otp_models import PasswordResetLog

    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"

    if current_user.role not in ("admin", "faculty", "mentor", "student"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password change is not enabled for this account role."
        )

    ip = get_client_ip(request)
    enforce_rate_limit(f"chg_pw_ip:{ip}", max_requests=30, window_seconds=300)
    enforce_rate_limit(f"chg_pw_uid:{current_user.id}", max_requests=10, window_seconds=300)

    if not payload.current_password or not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect."
        )

    new_pw = payload.new_password or ""
    if new_pw != (payload.confirm_password or ""):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirmation do not match."
        )
    try:
        validate_password_for_bcrypt(new_pw, require_complexity=True)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc)
        )
    if new_pw == payload.current_password or verify_password(new_pw, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password."
        )

    try:
        current_user.password_hash = get_password_hash(new_pw)
        log = PasswordResetLog(
            user_id=current_user.id,
            email=current_user.email,
            register_no=current_user.username if current_user.role == "student" else None,
            role=current_user.role,
            action="authenticated_password_change",
            status="success",
            message="User changed account password while authenticated; prior sessions invalidated."
        )
        db.add(log)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "success": True,
        "reauthenticate_required": True,
        "message": "Password changed successfully. Please sign in again with your new password."
    }

def _check_otp_self_service_enabled():
    """Dynamically enforces OTP_SELF_SERVICE_ENABLED (and prod sandbox sender block) across ALL 3 OTP endpoints."""
    import os
    from app.config import settings
    env = (os.environ.get("ENVIRONMENT") or getattr(settings, "ENVIRONMENT", "development") or "development").strip().lower()
    is_prod_env = (env == "production")

    raw_flag = os.environ.get("OTP_SELF_SERVICE_ENABLED")
    if raw_flag is None:
        raw_flag = str(getattr(settings, "OTP_SELF_SERVICE_ENABLED", True))
    otp_enabled = raw_flag.strip().lower() in ("true", "1", "yes", "on")

    provider = (os.environ.get("EMAIL_PROVIDER") or getattr(settings, "EMAIL_PROVIDER", "resend") or "resend").strip().lower()
    from_email = (os.environ.get("RESEND_FROM_EMAIL") or getattr(settings, "RESEND_FROM_EMAIL", "onboarding@resend.dev") or "").strip().lower()
    sandbox_blocked = is_prod_env and (provider != "smtp" and from_email.endswith("@resend.dev"))

    if not otp_enabled or sandbox_blocked:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Self-service password reset is temporarily unavailable pending verified email configuration. Please contact your administrator for account recovery."
        )


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    """
    Step 1 of forgot password. Looks up user by register no or email.
    Generates OTP, hashes it, saves to DB, sends OTP email, and logs action.
    """
    import os
    import random
    from datetime import datetime, timedelta
    from app.config import settings
    from app.models.otp_models import PasswordResetOTP, PasswordResetLog
    from app.models.student import Student
    from app.services.email_service import send_otp_email
    from app.utils.security import get_password_hash
    from sqlalchemy import func

    ip = get_client_ip(request)
    identifier = payload.email_or_register_no.strip()
    enforce_rate_limit(f"fp_ip:{ip}", max_requests=10, window_seconds=300)
    enforce_rate_limit(f"fp_id:{ip}:{identifier.lower()[:128]}", max_requests=5, window_seconds=300)

    _check_otp_self_service_enabled()
    if not identifier:
        raise HTTPException(status_code=404, detail="No account found for this register number or email.")

    if "@" in identifier:
        local_part = identifier.split("@")[0].strip()
    else:
        local_part = identifier

    user = None
    
    # 1. users.email == identifier case-insensitive
    user = db.query(User).filter(func.lower(User.email) == identifier.lower()).first()
    
    # 2. users.username == identifier case-insensitive
    if not user:
        user = db.query(User).filter(func.lower(User.username) == identifier.lower()).first()
        
    # 3. students.register_no == identifier case-insensitive
    if not user:
        student = db.query(Student).filter(func.lower(Student.register_no) == identifier.lower()).first()
        if student:
            user = db.query(User).filter(User.id == student.user_id).first()
            if not user and student.email:
                user = db.query(User).filter(func.lower(User.email) == student.email.lower()).first()
            if not user:
                user = db.query(User).filter(func.lower(User.username) == student.register_no.lower()).first()
            
    # 4. students.register_no == local_part case-insensitive
    if not user and local_part:
        student = db.query(Student).filter(func.lower(Student.register_no) == local_part.lower()).first()
        if student:
            user = db.query(User).filter(User.id == student.user_id).first()
            if not user and student.email:
                user = db.query(User).filter(func.lower(User.email) == student.email.lower()).first()
            if not user:
                user = db.query(User).filter(func.lower(User.username) == student.register_no.lower()).first()

    if not user:
        # Log failure securely
        log = PasswordResetLog(
            user_id=None,
            email=identifier,
            action="otp_request",
            status="failure",
            message=f"User not found for forgot-password identifier: {identifier}"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=404, detail="No account found for this register number or email.")

    # Resolve email target based on user role
    if user.role == "student":
        student = db.query(Student).filter(Student.user_id == user.id).first()
        if student and student.register_no:
            email_to_use = f"{student.register_no.strip().replace(' ', '')}@kce.ac.in"
        else:
            email_to_use = f"{user.username.strip().replace(' ', '')}@kce.ac.in"
    else:
        email_to_use = user.email.strip() if user.email else None

    if not email_to_use:
        # Log failure securely (no email found)
        log = PasswordResetLog(
            user_id=user.id,
            email=None,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_request",
            status="failure",
            message="No registered email address exists for this user account"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=404, detail="No account found for this register number or email.")

    # Generate 6-digit random OTP
    otp = f"{random.randint(100000, 999999)}"
    otp_hash = get_password_hash(otp)
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    # Send plain text OTP via email service (will handle fallback in development)
    try:
        send_otp_email(email_to_use, otp, role=user.role)
    except Exception as e:
        err_msg = str(e)
        print(f"[ERROR] Failed to send email to {email_to_use}: {err_msg}")
        
        # Log failure audit record securely
        try:
            log = PasswordResetLog(
                user_id=user.id,
                email=email_to_use,
                register_no=user.username if user.role == "student" else None,
                role=user.role,
                action="otp_request",
                status="failure",
                message=f"Email delivery failed: {err_msg}"
            )
            db.add(log)
            db.commit()
        except Exception:
            db.rollback()
            
        detail_msg = "Unable to send OTP email. Please contact admin."
        if "not configured" in err_msg.lower():
            detail_msg = "Email service is not configured."
        elif "authentication failed" in err_msg.lower() or "status code 401" in err_msg.lower() or "status code 403" in err_msg.lower():
            detail_msg = "Email service authentication failed. Please contact admin."
        elif "timed out" in err_msg.lower() or "timeouterror" in err_msg.lower():
            detail_msg = "Email service timed out. Please try again later."
        raise HTTPException(status_code=500, detail=detail_msg)

    # Deactivate previous active OTPs for safety
    try:
        db.query(PasswordResetOTP).filter(
            PasswordResetOTP.user_id == user.id,
            PasswordResetOTP.is_used == False
        ).update({"is_used": True})

        # Save OTP to database
        db_otp = PasswordResetOTP(
            user_id=user.id,
            email=email_to_use,
            otp_hash=otp_hash,
            expires_at=expires_at,
            is_used=False,
            attempts=0
        )
        db.add(db_otp)

        # Log action
        log = PasswordResetLog(
            user_id=user.id,
            email=email_to_use,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_request",
            status="success",
            message="OTP generated and reset email sent successfully"
        )
        db.add(log)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to save OTP session. Please try again.")

    def mask_email(email_str: str, role: str) -> str:
        if not email_str or "@" not in email_str:
            return email_str
        local, domain = email_str.split("@", 1)
        if role == "student":
            if len(local) > 3:
                return f"{local[:-3]}***@{domain}"
            return f"{local}***@{domain}"
        else:
            if len(local) > 3:
                return f"{local[:2]}***{local[-1]}@{domain}"
            return f"{local[0]}***@{domain}"

    import os
    from app.config import settings
    demo_email = None
    if (settings.ENVIRONMENT or "development").lower() != "production":
        demo_email = os.environ.get("DEMO_OTP_EMAIL") or getattr(settings, "DEMO_OTP_EMAIL", None)
    if demo_email:
        return {
            "success": True,
            "message": "OTP sent to verified demo email for testing."
        }

    masked_email = mask_email(email_to_use, user.role)

    return {
        "success": True,
        "message": f"OTP sent to {masked_email}"
    }

@router.post("/verify-reset-otp")
async def verify_reset_otp(payload: VerifyOtpRequest, request: Request, db: Session = Depends(get_db)):
    """
    Step 2 of forgot password. Verifies 6-digit OTP, increments attempts on failure,
    and returns a short-lived reset token with purpose claim.
    """
    from datetime import datetime, timedelta
    from app.models.otp_models import PasswordResetOTP, PasswordResetLog
    from app.models.student import Student
    from app.utils.security import verify_password
    from sqlalchemy import func
    from jose import jwt
    from app.config import settings

    ip = get_client_ip(request)
    identifier = payload.email_or_register_no.strip()
    otp = payload.otp.strip()
    enforce_rate_limit(f"votp_ip:{ip}", max_requests=20, window_seconds=300)
    enforce_rate_limit(f"votp_id:{ip}:{identifier.lower()[:128]}", max_requests=10, window_seconds=300)

    _check_otp_self_service_enabled()

    if not identifier or not otp:
        raise HTTPException(status_code=400, detail="Identifier and OTP are required")

    if "@" in identifier:
        local_part = identifier.split("@")[0].strip()
    else:
        local_part = identifier

    user = None
    
    # 1. users.email == identifier case-insensitive
    user = db.query(User).filter(func.lower(User.email) == identifier.lower()).first()
    
    # 2. users.username == identifier case-insensitive
    if not user:
        user = db.query(User).filter(func.lower(User.username) == identifier.lower()).first()
        
    # 3. students.register_no == identifier case-insensitive
    if not user:
        student = db.query(Student).filter(func.lower(Student.register_no) == identifier.lower()).first()
        if student:
            user = db.query(User).filter(User.id == student.user_id).first()
            if not user and student.email:
                user = db.query(User).filter(func.lower(User.email) == student.email.lower()).first()
            if not user:
                user = db.query(User).filter(func.lower(User.username) == student.register_no.lower()).first()
            
    # 4. students.register_no == local_part case-insensitive
    if not user and local_part:
        student = db.query(Student).filter(func.lower(Student.register_no) == local_part.lower()).first()
        if student:
            user = db.query(User).filter(User.id == student.user_id).first()
            if not user and student.email:
                user = db.query(User).filter(func.lower(User.email) == student.email.lower()).first()
            if not user:
                user = db.query(User).filter(func.lower(User.username) == student.register_no.lower()).first()

    if not user:
        raise HTTPException(status_code=404, detail="No account found for this register number or email.")

    # Find the active OTP for this user
    db_otp = db.query(PasswordResetOTP).filter(
        PasswordResetOTP.user_id == user.id,
        PasswordResetOTP.is_used == False,
        PasswordResetOTP.expires_at > datetime.utcnow()
    ).order_by(PasswordResetOTP.created_at.desc()).first()

    if not db_otp:
        log = PasswordResetLog(
            user_id=user.id,
            email=user.email,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_verified",
            status="failure",
            message="No active OTP found or OTP expired"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=400, detail="OTP expired")

    # Limit attempts
    if db_otp.attempts >= 5:
        db_otp.is_used = True
        db.commit()
        log = PasswordResetLog(
            user_id=user.id,
            email=user.email,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_verified",
            status="failure",
            message="OTP locked due to too many failed attempts"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=400, detail="Too many failed attempts. Please request a new code.")

    # Verify the plain text OTP against stored OTP hash
    if not verify_password(otp, db_otp.otp_hash):
        db_otp.attempts += 1
        if db_otp.attempts >= 5:
            db_otp.is_used = True
        
        log = PasswordResetLog(
            user_id=user.id,
            email=user.email,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_verified",
            status="failure",
            message=f"Incorrect OTP entered. Attempt {db_otp.attempts}"
        )
        db.add(log)
        db.commit()
        
        if db_otp.attempts >= 5:
            raise HTTPException(status_code=400, detail="Too many failed attempts. Please request a new code.")
        raise HTTPException(status_code=400, detail="Invalid OTP")

    # Generate a secure short-lived single-use reset token bound to otp_id
    expire = datetime.utcnow() + timedelta(minutes=15)
    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "purpose": "password_reset",
        "type": "reset",
        "otp_id": db_otp.id,
        "exp": expire
    }
    reset_token = jwt.encode(token_data, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

    log = PasswordResetLog(
        user_id=user.id,
        email=user.email,
        register_no=user.username if user.role == "student" else None,
        role=user.role,
        action="otp_verified",
        status="success",
        message="OTP verified successfully. Temporary reset token issued."
    )
    db.add(log)
    db.commit()

    return {
        "success": True,
        "reset_token": reset_token
    }

@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    """
    Step 3 of forgot password. Validates reset token, ensures purpose matches,
    updates user password hash, and marks database OTP as used.
    """
    from datetime import datetime
    from app.models.otp_models import PasswordResetOTP, PasswordResetLog
    from app.utils.security import get_password_hash, decode_token
    from jose import JWTError

    ip = get_client_ip(request)
    enforce_rate_limit(f"rst_ip:{ip}", max_requests=10, window_seconds=300)

    _check_otp_self_service_enabled()

    try:
        validate_password_for_bcrypt(payload.new_password or "", require_complexity=True)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc)
        )

    try:
        token_data = decode_token(payload.reset_token)
        
        if token_data.get("purpose") != "password_reset":
            raise JWTError("Invalid token purpose")
            
        user_id = token_data.get("sub")
        if not user_id:
            raise JWTError("Sub missing")
            
    except JWTError as e:
        log = PasswordResetLog(
            user_id=None,
            action="otp_password_reset_failure",
            status="failure",
            message=f"JWT verification failed: {str(e)}"
        )
        db.add(log)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or expired"
        )

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        log = PasswordResetLog(
            user_id=int(user_id),
            action="otp_password_reset_failure",
            status="failure",
            message="User associated with token not found"
        )
        db.add(log)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User not found"
        )

    # Enforce single-use reset token strictly bound to an active, unused, unexpired OTP row
    otp_id = token_data.get("otp_id")
    if otp_id is None:
        log = PasswordResetLog(
            user_id=user.id,
            email=user.email,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_password_reset_failure",
            status="failure",
            message="Legacy reset token without otp_id rejected"
        )
        db.add(log)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or expired"
        )
    try:
        otp_id_int = int(otp_id)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or expired"
        )

    now = datetime.utcnow()
    otp_query = db.query(PasswordResetOTP).filter(
        PasswordResetOTP.user_id == user.id,
        PasswordResetOTP.id == otp_id_int,
        PasswordResetOTP.is_used == False,
        PasswordResetOTP.expires_at > now,
    )

    consumed = otp_query.update(
        {"is_used": True, "used_at": now},
        synchronize_session=False,
    )
    if consumed == 0:
        log = PasswordResetLog(
            user_id=user.id,
            email=user.email,
            register_no=user.username if user.role == "student" else None,
            role=user.role,
            action="otp_password_reset_failure",
            status="failure",
            message="Reset token replay or expired OTP rejected"
        )
        db.add(log)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token has already been used or expired"
        )

    # Hash new password and invalidate any remaining unused OTPs for this user
    hashed_password = get_password_hash(payload.new_password)
    user.password_hash = hashed_password
    db.query(PasswordResetOTP).filter(
        PasswordResetOTP.user_id == user.id,
        PasswordResetOTP.is_used == False
    ).update({
        "is_used": True,
        "used_at": now
    }, synchronize_session=False)
    
    log = PasswordResetLog(
        user_id=user.id,
        email=user.email,
        register_no=user.username if user.role == "student" else None,
        role=user.role,
        action="otp_password_reset_success",
        status="success",
        message="Password reset successful. Account access restored."
    )
    db.add(log)
    db.commit()

    return {
        "success": True,
        "message": "Password updated successfully."
    }
