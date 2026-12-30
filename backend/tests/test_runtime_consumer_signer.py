import asyncio
import base64
import hashlib
import json
import ssl
from types import SimpleNamespace
from unittest.mock import AsyncMock
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi import HTTPException

from auth import create_access_token, access_token_fingerprint
from services.runtime_consumer_client import RuntimeConsumerClient, CanonicalSessionBinding


def test_signer_binds_exact_bytes_and_native_session(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "ci-local-ephemeral-only-secret-for-tests")
    token = create_access_token("native-user", "ci@example.org", "member")
    binding = CanonicalSessionBinding("native-user", "canonical-user", access_token_fingerprint(token))
    key = Ed25519PrivateKey.generate()
    db = SimpleNamespace(revoked_access_tokens=SimpleNamespace(find_one=AsyncMock(return_value=None)),
                         users=SimpleNamespace(find_one=AsyncMock(return_value={"id":"native-user"})))
    client = RuntimeConsumerClient(origin="https://runtime.invalid", audience="runtime-ci",
                                   credential_reference="ci-one-key", key=key,
                                   tls_context=ssl.create_default_context())
    async def run():
        kwargs = dict(token=token, binding=binding, action="ci.read", capability="ci.cap", payload={"text":"á"})
        a = await client.prepare_execution(db, **kwargs)
        retry = await client.prepare_execution(db, request_id=a.request_id, **kwargs)
        assert retry.request_id == a.request_id
        assert retry.headers["X-Consumer-Nonce"] != a.headers["X-Consumer-Nonce"]
        b = await client.prepare_execution(db, **kwargs)
        assert a.request_id != b.request_id
        assert a.headers["X-Consumer-Nonce"] != b.headers["X-Consumer-Nonce"]
        assert a.headers["X-Request-ID"] == a.request_id
        assert token.encode() not in a.body
        body = json.loads(a.body)
        assert body["consumerId"] == "punto-cero-one"
        assert body["principalReference"] == "canonical-user"
        wire = body["operation"]["request"]["payload"]
        assert wire["referencia_identidad"] == "canonical-user"
        assert wire["solicitud"]["referencia"] == a.request_id
        message = "\n".join(("PUNTO-CERO-CONSUMER-PROOF-V1", "runtime-ci", "POST", "/runtime/execute",
                            "punto-cero-one", "ci-one-key", a.request_id,
                            a.headers["X-Consumer-Issued-At"], a.headers["X-Consumer-Nonce"],
                            hashlib.sha256(a.body).hexdigest(),
                            hashlib.sha256(("Bearer "+token).encode()).hexdigest())).encode()
        proof = base64.urlsafe_b64decode(a.headers["X-Consumer-Proof"] + "==")
        key.public_key().verify(proof,message)
        with pytest.raises(ValueError):
            await client.prepare_execution(db, **{**kwargs,"binding":CanonicalSessionBinding(
                "native-user","canonical-user","foreign-session")})
        db.revoked_access_tokens.find_one.return_value = {"_id":binding.session_reference}
        with pytest.raises(HTTPException) as exc:
            await client.prepare_execution(db, **kwargs)
        assert exc.value.status_code == 401
        assert token not in repr(a)
    asyncio.run(run())


def test_invalid_transport_configuration():
    key = Ed25519PrivateKey.generate()
    for origin in ("http://localhost:10000", "https://user@runtime.invalid", "https://runtime.invalid/other",
                   "https://runtime.invalid?query=1"):
        with pytest.raises(ValueError):
            RuntimeConsumerClient(origin=origin,audience="runtime-ci",credential_reference="ci-key",
                                  key=key,tls_context=ssl.create_default_context())
    with pytest.raises(ValueError):
        RuntimeConsumerClient(origin="https://runtime.invalid",audience="runtime-ci",credential_reference="ci-key",
                              key=key,tls_context=ssl._create_unverified_context())
