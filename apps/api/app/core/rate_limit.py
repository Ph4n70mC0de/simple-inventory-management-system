"""In-memory sliding-window rate limiter for authentication endpoints."""

import time
from collections import deque
from threading import Lock

from fastapi import status

from app.core.errors import AppError


class LoginRateLimiter:
    """Thread-safe sliding-window login attempt limiter."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._attempts: dict[str, deque[float]] = {}

    def _prune(self, bucket: deque[float], cutoff: float) -> None:
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

    def check_allowed(self, key: str, *, max_attempts: int, window_seconds: int) -> None:
        """Raise 429 RATE_LIMIT_EXCEEDED if key has reached max_attempts within window_seconds."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._attempts.get(key)
            if bucket is None:
                return
            self._prune(bucket, cutoff)
            if not bucket:
                self._attempts.pop(key, None)
                return
            if len(bucket) >= max_attempts:
                raise AppError(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    code="RATE_LIMIT_EXCEEDED",
                    message="Too many failed login attempts. Please wait and try again.",
                    details={"retry_after_seconds": window_seconds},
                )

    def record_failure(self, key: str, *, window_seconds: int) -> None:
        """Record a failed login attempt for key."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._attempts.setdefault(key, deque())
            self._prune(bucket, cutoff)
            bucket.append(now)

    def record_success(self, key: str) -> None:
        """Clear failed attempts for key after successful authentication."""
        with self._lock:
            self._attempts.pop(key, None)

    def reset(self) -> None:
        """Clear all tracked buckets (used between automated tests)."""
        with self._lock:
            self._attempts.clear()


login_rate_limiter = LoginRateLimiter()
