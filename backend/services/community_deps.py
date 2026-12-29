"""Reusable community auth for FastAPI routes.

Reads the httpOnly `session_token` cookie (or a `Authorization: Bearer` token
as fallback) directly from the Request object and resolves to the `users`
document. Two flavors:
    - current_user_or_none(request)   → for public-with-optional-auth reads
    - require_current_user(...)       → FastAPI Depends() that 401s
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, Request


def _extract_token(request: Request) -> Optional[str]:
    cookie_val = request.cookies.get("session_token")
    if cookie_val:
        return cookie_val
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header.split(None, 1)[1].strip() or None
    return None


async def _session_user_id(db, token) -> Optional[str]:
    """Usuario de una sesión de comunidad vigente (`user_sessions`), o None."""
    if not isinstance(token, str) or not token:
        return None
    session = await db.user_sessions.find_one(
        {"session_token": token}, {"_id": 0, "user_id": 1, "expires_at": 1})
    if not session:
        return None
    try:
        exp = session.get("expires_at")
        expires = datetime.fromisoformat(exp) if isinstance(exp, str) else exp
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            return None
    except Exception:
        return None
    return session.get("user_id")


async def resolve_user_id(db, token: Optional[str]) -> Optional[str]:
    """Usuario detrás de un token: sesión de comunidad o JWT del Login Universal.

    El JWT se valida con las mismas reglas que `auth.get_current_user`
    (firma, caducidad, tipo `access`); no se crean ni modifican sesiones.
    """
    uid = await _session_user_id(db, token)
    if uid or not isinstance(token, str) or not token:
        return uid
    from auth import active_access_claims
    try:
        payload = await active_access_claims(db, token)
    except HTTPException as exc:
        if exc.status_code != 401:
            raise
        return None
    return payload.get("sub")


async def resolve_user(db, token: Optional[str], projection: Optional[dict] = None) -> Optional[dict]:
    uid = await resolve_user_id(db, token)
    if not uid:
        return None
    return await db.users.find_one({"id": uid}, projection or {"_id": 0, "password_hash": 0})


def bearer_token(authorization: Optional[str]) -> Optional[str]:
    if isinstance(authorization, str) and authorization.lower().startswith("bearer "):
        return authorization.split(None, 1)[1].strip() or None
    return None


async def resolve_user_from(db, session_token: Optional[str], authorization: Optional[str],
                            projection: Optional[dict] = None) -> Optional[dict]:
    """Prueba la cookie de comunidad y después el Bearer del Login Universal."""
    for token in (session_token, bearer_token(authorization)):
        user = await resolve_user(db, token, projection)
        if user:
            return user
    return None


async def current_user_or_none(request: Request) -> Optional[dict]:
    """SOLO la sesión de comunidad (fuente B del Identity Core). No mezcla el JWT."""
    db = request.app.state.db
    uid = await _session_user_id(db, _extract_token(request))
    if not uid:
        return None
    return await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})


async def current_member_or_none(request: Request) -> Optional[dict]:
    """Capa social: sesión de comunidad o, si no hay, el Login Universal."""
    return await resolve_user_from(
        request.app.state.db, request.cookies.get("session_token"), request.headers.get("authorization"))


async def require_current_user(request: Request) -> dict:
    user = await current_member_or_none(request)
    if not user:
        raise HTTPException(status_code=401, detail="Debes iniciar sesión")
    return user
