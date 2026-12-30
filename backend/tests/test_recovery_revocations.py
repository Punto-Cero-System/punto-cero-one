import asyncio
import unittest
from datetime import datetime, timezone, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock

from services.recovery_revocations import reconcile_revocations

class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.collection = SimpleNamespace(update_one=AsyncMock())
        self.db = SimpleNamespace(revoked_access_tokens=self.collection)
        self.expiry = datetime.now(timezone.utc) + timedelta(hours=1)
        self.record = {"_id": "a"*64, "expires_at": self.expiry}

    def test_monotonic_upsert(self):
        self.assertEqual(asyncio.run(reconcile_revocations(self.db, [self.record])), 1)
        self.collection.update_one.assert_awaited_once_with(
            {"_id": "a"*64}, {"$max": {"expires_at": self.expiry}}, upsert=True)

    def test_invalid_batch_no_writes(self):
        with self.assertRaises(ValueError):
            asyncio.run(reconcile_revocations(self.db, [self.record, {"_id":"bad","expires_at":self.expiry}]))
        self.collection.update_one.assert_not_awaited()

    def test_naive_expiry_rejected(self):
        with self.assertRaises(ValueError):
            asyncio.run(reconcile_revocations(self.db, [dict(self.record, expires_at=self.expiry.replace(tzinfo=None))]))
        self.collection.update_one.assert_not_awaited()

    def test_database_failure_propagates(self):
        self.collection.update_one.side_effect = RuntimeError("unavailable")
        with self.assertRaises(RuntimeError):
            asyncio.run(reconcile_revocations(self.db, [self.record]))

    def test_empty_batch(self):
        self.assertEqual(asyncio.run(reconcile_revocations(self.db, [])), 0)
        self.collection.update_one.assert_not_awaited()

if __name__ == "__main__":
    unittest.main()
