import os
import re
import time
import uuid
from datetime import datetime
from typing import Optional, Tuple
from fastapi import UploadFile, HTTPException
from app.config import settings

# In-memory cache for short-lived signed URLs: key=(bucket, path) -> (signed_url, expires_at_ts)
_SIGNED_URL_CACHE = {}

PUBLIC_BUCKETS = {"branding", "brandind"}
PRIVATE_STUDENT_PREFIXES = ("profile-images/", "resumes/", "projects/", "certificates/", "achievements/")

MAX_FILE_SIZE_BYTES = {
    "profile": 5 * 1024 * 1024,       # 5 MB
    "resumes": 10 * 1024 * 1024,      # 10 MB
    "projects": 10 * 1024 * 1024,     # 10 MB
    "certificates": 10 * 1024 * 1024, # 10 MB
    "achievements": 10 * 1024 * 1024, # 10 MB
}

_STORAGE_URL_RE = re.compile(
    r"/storage/v1/object/(?:public|sign)/([^/?#]+)/([^?#]+)"
)


def get_supabase_client(require_service_role: bool = False):
    """Initializes and returns Supabase client using configured keys."""
    supabase_url = settings.SUPABASE_URL or os.environ.get("SUPABASE_URL")
    service_key = (
        settings.SUPABASE_SERVICE_ROLE_KEY or
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    )
    if require_service_role:
        supabase_key = service_key
    else:
        supabase_key = (
            service_key or
            settings.SUPABASE_KEY or
            settings.SUPABASE_ANON_KEY or
            os.environ.get("SUPABASE_KEY") or
            os.environ.get("SUPABASE_ANON_KEY")
        )
    if supabase_url and supabase_key:
        try:
            from supabase import create_client
            return create_client(supabase_url, supabase_key)
        except Exception as e:
            print(f"Warning: Failed to initialize Supabase client: {e}")
    return None


def _validate_magic_bytes(content: bytes, ext: str) -> bool:
    """Basic magic-byte verification to block disguised executables/HTML."""
    if not content:
        return False
    if ext == ".pdf":
        return content.startswith(b"%PDF-")
    if ext in (".jpg", ".jpeg"):
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if ext == ".doc":
        return content.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")
    if ext == ".docx":
        return content.startswith(b"PK\x03\x04")
    return False


def extract_storage_ref(url_or_path: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """Extracts (bucket, object_path) from Supabase Storage URLs or bucket-relative paths."""
    if not url_or_path or not isinstance(url_or_path, str):
        return None, None
    clean = url_or_path.strip()
    if not clean:
        return None, None

    match = _STORAGE_URL_RE.search(clean)
    if match:
        bucket = match.group(1).strip()
        obj_path = match.group(2).strip().lstrip("/")
        return bucket, obj_path

    default_bucket = settings.SUPABASE_STORAGE_BUCKET or os.environ.get("SUPABASE_STORAGE_BUCKET") or "student360-uploads"
    rel = clean.lstrip("/")
    if rel.startswith(PRIVATE_STUDENT_PREFIXES):
        return default_bucket, rel

    return None, None


def is_allowed_storage_or_empty(url_or_path: Optional[str]) -> bool:
    """Validates a client-supplied file_url in JSON updates (blocks arbitrary external/JS URLs)."""
    if not url_or_path:
        return True
    s = str(url_or_path).strip()
    if not s:
        return True
    if s.lower().startswith(("javascript:", "data:", "vbscript:")):
        return False
    bucket, obj_path = extract_storage_ref(s)
    if bucket and obj_path:
        return True
    if s.startswith("/uploads/") and ".." not in s:
        return True
    return False


def resolve_storage_url(url_or_path: Optional[str], expires_in: Optional[int] = None) -> str:
    """
    Resolves a stored file URL/path into a safe client-usable URL:
      - Branding buckets (branding / brandind): returned unchanged (public assets).
      - Private student360-uploads objects: generates a short-lived signed URL using
        SUPABASE_SERVICE_ROLE_KEY when SUPABASE_PRIVATE_STUDENT_BUCKET is enabled.
      - Missing legacy /uploads/* paths not present on local disk: returns "" so the
        frontend cleanly falls back to initials avatar instead of a broken 404 image.
        (Original database references remain preserved intact.)
    """
    if not url_or_path or not isinstance(url_or_path, str):
        return ""
    clean = url_or_path.strip()
    if not clean:
        return ""

    if clean.startswith("/uploads/") or clean.startswith("uploads/"):
        # Public /uploads StaticFiles mount is disabled for security; legacy DB rows
        # remain untouched while UI renders safe fallback initials avatars.
        return ""

    bucket, obj_path = extract_storage_ref(clean)
    if not bucket or not obj_path:
        return clean

    if bucket in PUBLIC_BUCKETS:
        return clean

    ttl = int(expires_in or getattr(settings, "SIGNED_URL_EXPIRE_SECONDS", 300) or 300)
    use_private = bool(getattr(settings, "SUPABASE_PRIVATE_STUDENT_BUCKET", True))
    if not use_private:
        return clean

    now = time.time()
    cache_key = (bucket, obj_path)
    cached = _SIGNED_URL_CACHE.get(cache_key)
    if cached and cached[1] > now:
        return cached[0]

    client = get_supabase_client(require_service_role=True)
    if not client:
        # Fail closed in production so raw private bucket URLs are never emitted
        if (settings.ENVIRONMENT or "development").lower() == "production":
            return ""
        return clean

    try:
        signed = client.storage.from_(bucket).create_signed_url(obj_path, ttl)
        signed_url = None
        if isinstance(signed, dict):
            signed_url = signed.get("signedURL") or signed.get("signedUrl")
        if signed_url:
            _SIGNED_URL_CACHE[cache_key] = (signed_url, now + max(15, ttl - 60))
            return signed_url
    except Exception as e:
        print(f"[STORAGE_SIGN_WARN] Failed to sign {bucket}/{obj_path}: {e}")

    return ""


ALLOWED_EXTENSIONS = {
    "profile": {".jpg", ".jpeg", ".png", ".webp"},
    "resumes": {".pdf", ".doc", ".docx"},
    "projects": {".jpg", ".jpeg", ".png", ".webp", ".pdf"},
    "certificates": {".jpg", ".jpeg", ".png", ".webp", ".pdf"},
    "achievements": {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
}

def get_safe_filename(original_filename: str, user_id: int = None) -> str:
    """Generates a clean filename using timestamp and a random UUID."""
    ext = os.path.splitext(original_filename)[1].lower()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    random_id = uuid.uuid4().hex[:8]
    if user_id:
        return f"{user_id}_{timestamp}_{random_id}{ext}"
    return f"{timestamp}_{random_id}{ext}"


async def save_upload_file_with_meta(file: UploadFile, folder: str, user_id: int = None) -> Tuple[str, str, str]:
    """
    Validates extension, file size, and magic bytes, then uploads to Supabase Storage.
    Returns (stored_ref_or_url, bucket_name, path_in_bucket).
    When SUPABASE_PRIVATE_STUDENT_BUCKET is enabled, stores the destination object URL
    (resolved into short-lived signed URLs on authorized API reads).
    """
    if folder not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Invalid upload category: '{folder}'")

    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS[folder]:
        raise HTTPException(
            status_code=400,
            detail=f"Extension '{ext}' not allowed for category '{folder}'. Allowed: {list(ALLOWED_EXTENSIONS[folder])}"
        )

    filename = get_safe_filename(file.filename, user_id=user_id)
    max_bytes = MAX_FILE_SIZE_BYTES.get(folder, 10 * 1024 * 1024)
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File size exceeds {max_bytes // (1024 * 1024)} MB limit."
        )
    if not _validate_magic_bytes(content, ext):
        raise HTTPException(
            status_code=400,
            detail="Uploaded file content does not match its declared extension."
        )

    await file.seek(0)

    client = get_supabase_client(require_service_role=True) or get_supabase_client()
    bucket = settings.SUPABASE_STORAGE_BUCKET or os.environ.get("SUPABASE_STORAGE_BUCKET") or "student360-uploads"
    folder_path = "profile-images" if folder in ["profile", "profile-images"] else folder
    path_in_bucket = f"{folder_path}/{filename}"
    content_type = file.content_type or "application/octet-stream"

    if not client:
        err_msg = "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_KEY environment variable is missing on backend server."
        print(f"[STORAGE_ERROR] {err_msg}")
        raise HTTPException(status_code=500, detail=f"Failed to upload file to Supabase Storage: {err_msg}")

    try:
        client.storage.from_(bucket).upload(
            path=path_in_bucket,
            file=content,
            file_options={"content-type": content_type, "upsert": "true"}
        )

        # Store canonical object path URL (private buckets return signed URLs on read)
        supabase_url = (settings.SUPABASE_URL or os.environ.get("SUPABASE_URL") or "").rstrip("/")
        if supabase_url and getattr(settings, "SUPABASE_PRIVATE_STUDENT_BUCKET", True) and bucket not in PUBLIC_BUCKETS:
            stored_ref = f"{supabase_url}/storage/v1/object/public/{bucket}/{path_in_bucket}"
            return stored_ref, bucket, path_in_bucket

        public_url = client.storage.from_(bucket).get_public_url(path_in_bucket)
        if public_url:
            return public_url, bucket, path_in_bucket

        raise HTTPException(status_code=500, detail="Supabase Storage did not return an object reference.")
    except HTTPException:
        raise
    except Exception as e:
        print(f"[STORAGE_ERROR] Supabase Storage upload failed: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to upload file to Supabase Storage: {str(e)}"
        )


async def save_upload_file(file: UploadFile, folder: str, user_id: int = None) -> str:
    """Backwards-compatible wrapper returning stored file URL/reference string."""
    stored_ref, _, _ = await save_upload_file_with_meta(file, folder, user_id=user_id)
    return stored_ref
