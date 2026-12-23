"""Lightweight thread-safe in-memory sliding-window rate limiter (zero extra deps).

NOTE: In single-worker Render deployments this enforces strict per-process limits.
If scaled horizontally to multiple workers/instances in the future, back this with
Redis or an edge WAF/rate-limiter.
"""
import threading
import time
from collections import defaultdict, deque
from typing import Optional
from fastapi import HTTPException, Request, status

_LOCK = threading.Lock()
_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def get_client_ip(request: Optional[Request]) -> str:
    if request is None:
        return "unknown"
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        # Use left-most client IP reported by reverse proxy (Render)
        first = xff.split(",")[0].strip()
        if first:
            return first
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _LOCK:
        dq = _BUCKETS[key]
        while dq and dq[0] <= cutoff:
            dq.popleft()
        if len(dq) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - dq[0])) + 1)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please wait before trying again.",
                headers={"Retry-After": str(retry_after)},
            )
        dq.append(now)


def reset_rate_limits() -> None:
    """Clears buckets (for isolated test runs only)."""
    with _LOCK:
        _BUCKETS.clear()
