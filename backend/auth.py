"""
Auth utilities: bcrypt hashing, JWT encode/decode, FastAPI dependencies.
Token strategy: JWT Bearer (access token only) for admin panel.
"""
import hashlib
import os
from mounted_secret import secret
from uuid import uuid4
import jwt
import bcrypt
from datetime import datetime, timezone, timedelta
from fastapi import Depends, HTTPException, Request, status
from pymongo.errors import PyMongoError
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

JWT_ALGORITHM = "HS256"
bearer_scheme = HTTPBearer(auto_error=False)


def _jwt_secret() -> str:
    return secret("JWT_SECRET", 32)


def _access_ttl_hours() -> int:
    return int(os.environ.get("JWT_ACCESS_TTL_HOURS", "8"))


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "jti": uuid4().hex,
        "email": email,
        "role": role,
        "type": "access",
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=_access_ttl_hours()),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, _jwt_secret(), algorithms=[JWT_ALGORITHM],
                          options={"require": ["sub", "exp", "iat"]})
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def access_token_fingerprint(token: str) -> str:
    # Hash the verified signing input. Alternate encodings of the signature
    # must map to the same revocation record, including for pre-CLOUD-02 tokens.
    return hashlib.sha256(token.rsplit(".", 1)[0].encode("ascii")).hexdigest()


async def active_access_claims(db, token: str) -> dict:
    claims = decode_token(token)
    if claims.get("type") != "access":
        raise HTTPException(status_code=401, detail="Tipo de token inválido")
    try:
        revoked = await db.revoked_access_tokens.find_one({"_id": access_token_fingerprint(token)})
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Sesiones no disponibles") from exc
    if revoked is not None:
        raise HTTPException(status_code=401, detail="Sesión revocada")
    return claims


async def revoke_access_token(db, token: str) -> None:
    claims = decode_token(token)
    if claims.get("type") != "access":
        raise HTTPException(status_code=401, detail="Tipo de token inválido")
    try:
        await db.revoked_access_tokens.update_one(
            {"_id": access_token_fingerprint(token)},
            {"$setOnInsert": {"expires_at": datetime.fromtimestamp(claims["exp"], timezone.utc)}},
            upsert=True,
        )
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="No se pudo revocar la sesión") from exc


async def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    """Extract user from Authorization: Bearer <token>. DB reference is injected via request.app.state.db."""
    token = None
    if creds and creds.scheme.lower() == "bearer":
        token = creds.credentials
    if not token:
        raise HTTPException(status_code=401, detail="No autenticado")

    db = request.app.state.db
    payload = await active_access_claims(db, token)
    user = await db.users.find_one({"id": payload["sub"]}, {"password_hash": 0, "_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Usuario no encontrado")
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Se requiere rol administrador")
    return user
