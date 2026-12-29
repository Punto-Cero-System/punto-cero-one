"""Local access preflight. A code is scoped to one One session and has no authority in Legal."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe

from auth import access_token_fingerprint

TTL_SECONDS = 60


def _digest(value):
    return sha256(value.encode("utf-8")).hexdigest()


async def issue(db, *, token, subject, space):
    code = token_urlsafe(32)
    await db.workspace_intents.insert_one({
        "_id": _digest(code),
        "session": access_token_fingerprint(token),
        "subject": subject,
        "space": space,
        "expires_at": datetime.now(timezone.utc) + timedelta(seconds=TTL_SECONDS),
    })
    return code


async def consume(db, *, code, token, subject, space):
    return await db.workspace_intents.find_one_and_delete({
        "_id": _digest(code),
        "session": access_token_fingerprint(token),
        "subject": subject,
        "space": space,
        "expires_at": {"$gt": datetime.now(timezone.utc)},
    }) is not None
