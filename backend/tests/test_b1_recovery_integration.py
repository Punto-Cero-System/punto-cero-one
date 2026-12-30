"""Integration test: disposable CI MongoDB only; simulates stale revocation state."""
import os
import secrets
import unittest
from datetime import timezone
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from auth import create_access_token, active_access_claims, revoke_access_token, access_token_fingerprint
from services.recovery_revocations import reconcile_revocations

@unittest.skipUnless(os.getenv("B1_RECOVERY_TEST") == "1", "Explicit isolated CI opt-in required")
class RecoveryIntegration(unittest.IsolatedAsyncioTestCase):
    async def test_revocation_survives_stale_state(self):
        client = AsyncIOMotorClient("mongodb://127.0.0.1:27017", tz_aware=True, serverSelectionTimeoutMS=10000)
        name = "b1_recovery_" + uuid4().hex
        db = client[name]
        try:
            await client.admin.command("ping")
            with patch.dict(os.environ, {"JWT_SECRET": secrets.token_hex(32)}):
                os.environ.pop("JWT_SECRET_FILE", None)
                token = create_access_token("synthetic-user", "test@example.invalid", "user")
                self.assertEqual((await active_access_claims(db, token))["sub"], "synthetic-user")
                await revoke_access_token(db, token)
                key = access_token_fingerprint(token)
                record = await db.revoked_access_tokens.find_one({"_id": key})
                self.assertIsNotNone(record)
                with self.assertRaises(HTTPException) as revoked:
                    await active_access_claims(db, token)
                self.assertEqual(revoked.exception.status_code, 401)
                # Simulate a stale backup in this unique disposable database only.
                await db.revoked_access_tokens.delete_one({"_id": key})
                self.assertEqual((await active_access_claims(db, token))["sub"], "synthetic-user")
                await reconcile_revocations(db, [record])
                await reconcile_revocations(db, [record])
                with self.assertRaises(HTTPException) as recovered:
                    await active_access_claims(db, token)
                self.assertEqual(recovered.exception.status_code, 401)
        finally:
            try:
                await client.drop_database(name)
            finally:
                client.close()
