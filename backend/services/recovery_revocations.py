"""Offline recovery helper. Not an admission gate or a ledger verifier."""
import re
from datetime import datetime, timezone

async def reconcile_revocations(db, records):
    """Merge verified records from an externally authenticated complete snapshot.

    Caller must keep ingress closed, freeze writes, verify snapshot provenance
    and completeness, and independently validate recovery before reopening.
    Never deletes revocations. Errors propagate to the offline operator.
    """
    validated = []
    for record in records:
        key = record["_id"]
        expiry = record["expires_at"]
        if not isinstance(key, str) or not re.fullmatch(r"[a-f0-9]{64}", key):
            raise ValueError("Invalid revocation fingerprint")
        if not isinstance(expiry, datetime) or expiry.utcoffset() is None:
            raise ValueError("Timezone-aware expiry required")
        validated.append((key, expiry.astimezone(timezone.utc)))
    for key, expiry in validated:
        await db.revoked_access_tokens.update_one(
            {"_id": key}, {"$max": {"expires_at": expiry}}, upsert=True
        )
    return len(validated)
