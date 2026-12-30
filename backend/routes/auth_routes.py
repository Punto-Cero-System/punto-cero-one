"""Authentication routes. Prefix: /api/auth"""
import os
import hmac
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request

from auth import (
    verify_password,
    create_access_token,
    get_current_user,
    bearer_scheme,
    revoke_access_token,
    active_access_claims,
    access_token_fingerprint,
)
from models import LoginInput, LoginResponse, UserPublic
from services.community_deps import current_user_or_none
from services.identity_core import IdentityConflictError, resolve_identity

router = APIRouter(prefix="/api/auth", tags=["auth"])


BRUTE_FORCE_MAX_ATTEMPTS = 5
BRUTE_FORCE_WINDOW_MIN = 15


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


async def _check_lockout(db, identifier: str) -> None:
    doc = await db.login_attempts.find_one({"identifier": identifier})
    if not doc:
        return
    if doc.get("count", 0) < BRUTE_FORCE_MAX_ATTEMPTS:
        return
    last_ts = doc.get("last_attempt")
    if not last_ts:
        return
    try:
        last_dt = datetime.fromisoformat(last_ts)
        if last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)
    except Exception:
        return
    elapsed_min = (datetime.now(timezone.utc) - last_dt).total_seconds() / 60
    if elapsed_min < BRUTE_FORCE_WINDOW_MIN:
        remaining = int(BRUTE_FORCE_WINDOW_MIN - elapsed_min)
        raise HTTPException(
            status_code=429,
            detail=f"Demasiados intentos fallidos. Intenta de nuevo en {remaining} minutos.",
        )
    # reset window
    await db.login_attempts.delete_one({"identifier": identifier})


async def _record_failed(db, identifier: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    await db.login_attempts.update_one(
        {"identifier": identifier},
        {"$inc": {"count": 1}, "$set": {"last_attempt": now}},
        upsert=True,
    )


async def _clear_failed(db, identifier: str) -> None:
    await db.login_attempts.delete_one({"identifier": identifier})


@router.post("/login", response_model=LoginResponse)
async def login(payload: LoginInput, request: Request):
    db = request.app.state.db
    email = payload.email.lower().strip()
    ip = _client_ip(request)
    identifier = f"{ip}:{email}"

    await _check_lockout(db, identifier)

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        await _record_failed(db, identifier)
        raise HTTPException(status_code=401, detail="Credenciales inválidas")

    await _clear_failed(db, identifier)

    token = create_access_token(user["id"], user["email"], user["role"])
    user_public = UserPublic(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        created_at=user["created_at"],
    )
    return LoginResponse(
        access_token=token,
        expires_in_hours=int(os.environ.get("JWT_ACCESS_TTL_HOURS", "8")),
        user=user_public,
    )


@router.get("/me", response_model=UserPublic)
async def me(user: dict = Depends(get_current_user)):
    return UserPublic(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        created_at=user["created_at"],
    )


@router.post("/logout")
async def logout(request: Request, creds=Depends(bearer_scheme)):
    if creds is None:
        raise HTTPException(status_code=401, detail="No autenticado")
    await revoke_access_token(request.app.state.db, creds.credentials)
    return {"ok": True, "message": "Sesión cerrada"}


async def _optional_jwt_user(request: Request) -> Optional[dict]:
    creds = await bearer_scheme(request)
    if creds is None:
        return None
    # An explicit Bearer never falls back to the community cookie on failure.
    return await get_current_user(request, creds)


@router.get("/system-context")
async def system_context(request: Request):
    """Identity Core V1 (F13.1) — contexto unificado de SOLO LECTURA.

    Resuelve identidad desde las sesiones existentes (JWT y/o comunidad),
    calcula account_type/verticales/organizaciones/espacios y no persiste
    nada. No reemplaza /api/auth/me ni /api/community/auth/me.
    """
    db = request.app.state.db
    jwt_user = await _optional_jwt_user(request)
    community_user = await current_user_or_none(request)
    if not jwt_user and not community_user:
        raise HTTPException(status_code=401, detail="No autenticado")
    try:
        return await resolve_identity(db, jwt_user=jwt_user, community_user=community_user)
    except IdentityConflictError as exc:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "identity_conflict",
                "message": "Las sesiones JWT y comunidad pertenecen a usuarios distintos.",
                "jwt_user_id": exc.jwt_user_id,
                "community_user_id": exc.community_user_id,
            },
        )


def _require_verifier(request: Request):
    from mounted_secret import secret
    try:
        service_secret = secret("ONE_RUNTIME_SESSION_VERIFIER_SECRET", 32)
    except ValueError:
        service_secret = ""
    supplied = request.headers.getlist("x-runtime-verifier-credential")
    if not service_secret or len(service_secret.encode("utf-8")) < 32:
        raise HTTPException(status_code=503, detail="session_verifier_unavailable")
    if len(supplied) != 1 or not hmac.compare_digest(
        supplied[0].encode("utf-8"), service_secret.encode("utf-8")
    ):
        raise HTTPException(status_code=401, detail="service_not_authenticated")


@router.get("/internal/session/ready")
async def runtime_session_ready(request: Request):
    _require_verifier(request)
    from auth import _jwt_secret
    try:
        _jwt_secret()
        await request.app.state.db.command("ping")
    except Exception:
        raise HTTPException(status_code=503, detail="session_verifier_unavailable") from None
    return {"status": "ready"}


@router.post("/internal/session/verify")
async def verify_runtime_session(request: Request, creds=Depends(bearer_scheme)):
    """Verify a native One access session; never grant universal authorization."""
    _require_verifier(request)
    if len(request.headers.getlist("authorization")) != 1 or creds is None:
        raise HTTPException(status_code=401, detail="session_not_authenticated")
    db = request.app.state.db
    claims = await active_access_claims(db, creds.credentials)
    user = await db.users.find_one({"id": claims["sub"]}, {"id": 1, "_id": 0})
    if not user or user.get("id") != claims["sub"]:
        raise HTTPException(status_code=401, detail="session_not_authenticated")
    return {
        "source": "one",
        "session_reference": access_token_fingerprint(creds.credentials),
        "native_principal_reference": user["id"],
        "issued_at": datetime.fromtimestamp(claims["iat"], timezone.utc).isoformat(),
        "expires_at": datetime.fromtimestamp(claims["exp"], timezone.utc).isoformat(),
    }
