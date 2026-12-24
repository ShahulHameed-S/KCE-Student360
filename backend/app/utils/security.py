import hashlib
import hmac
from datetime import datetime, timedelta
from typing import Optional
from jose import jwt
from passlib.context import CryptContext
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
BCRYPT_MAX_PASSWORD_BYTES = 72


def validate_password_for_bcrypt(password: str, require_complexity: bool = False) -> None:
    """Validates password UTF-8 byte length (<= 72 bytes), forbids null bytes,
    and optionally enforces complexity and historical-default rejection.
    Raises ValueError on invalid input so bcrypt never silently truncates.
    """
    if not isinstance(password, str) or not password:
        raise ValueError("Password cannot be empty.")
    if "\x00" in password:
        raise ValueError("Password cannot contain null bytes.")
    if len(password.encode("utf-8")) > BCRYPT_MAX_PASSWORD_BYTES:
        raise ValueError("Password cannot exceed 72 UTF-8 bytes.")
    if require_complexity:
        if len(password) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not (any(c.isupper() for c in password) and any(c.islower() for c in password) and any(c.isdigit() for c in password)):
            raise ValueError("Password must include uppercase, lowercase, and numeric characters.")
        if password.lower() == "password123!":
            raise ValueError("Password cannot be a predictable historical default.")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain text password against its stored hash.
    Rejects null bytes and >72 UTF-8 byte inputs so truncation cannot falsely match.
    """
    if not isinstance(plain_password, str) or not isinstance(hashed_password, str):
        return False
    if "\x00" in plain_password or len(plain_password.encode("utf-8")) > BCRYPT_MAX_PASSWORD_BYTES:
        return False
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Generates a bcrypt hash after rejecting null bytes and >72 UTF-8 byte inputs."""
    validate_password_for_bcrypt(password, require_complexity=False)
    return pwd_context.hash(password)


def compute_credential_marker(user_id: int, password_hash: str) -> str:
    """Computes a domain-separated HMAC-SHA256 credential-state marker (128-bit hex).
    Keyed by settings.SECRET_KEY so it is never an unkeyed password-hash fingerprint
    and never embeds raw password hash bytes inside a JWT.
    """
    key = (settings.SECRET_KEY or "").encode("utf-8")
    msg = f"student360:cred-state:v1:{int(user_id)}:{password_hash or ''}".encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()[:32]


def verify_credential_marker(token_marker: object, user_id: int, password_hash: str) -> bool:
    """Constant-time verification of JWT credential-state marker. Fails closed if missing."""
    if not isinstance(token_marker, str) or len(token_marker) != 32:
        return False
    expected = compute_credential_marker(user_id, password_hash)
    return hmac.compare_digest(token_marker, expected)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a JWT access token encoding the provided payload dictionary."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({
        "exp": expire,
        "type": "access"
    })
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a JWT refresh token with extended validity."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=7)

    to_encode.update({
        "exp": expire,
        "type": "refresh"
    })
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    """Decodes a JWT token using the configured secret key and algorithm."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
