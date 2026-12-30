import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from auth import create_access_token, access_token_fingerprint
from routes.auth_routes import verify_runtime_session


def test_runtime_session_verifier(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "test-only-signing-key-not-for-production")
    secret = "test-only-service-credential-0123456789"
    monkeypatch.setenv("ONE_RUNTIME_SESSION_VERIFIER_SECRET", secret)
    token = create_access_token("native-user", "test@example.org", "member")
    db = SimpleNamespace(
        revoked_access_tokens=SimpleNamespace(find_one=AsyncMock(return_value=None)),
        users=SimpleNamespace(find_one=AsyncMock(return_value={"id": "native-user"})),
    )
    def request(credential, duplicate=False):
        headers = [(b"authorization", ("Bearer " + token).encode())]
        if credential is not None:
            headers.append((b"x-runtime-verifier-credential", credential.encode()))
            if duplicate:
                headers.append(headers[-1])
        return Request({"type": "http", "headers": headers,
                        "app": SimpleNamespace(state=SimpleNamespace(db=db))})
    creds = SimpleNamespace(credentials=token)
    async def run():
        for req in (request(None), request("wrong"), request(secret, True)):
            with pytest.raises(HTTPException) as exc:
                await verify_runtime_session(req, creds)
            assert exc.value.status_code == 401
        db.revoked_access_tokens.find_one.assert_not_awaited()
        result = await verify_runtime_session(request(secret), creds)
        assert result["source"] == "one"
        assert result["native_principal_reference"] == "native-user"
        assert result["session_reference"] == access_token_fingerprint(token)
        assert set(result) == {"source", "native_principal_reference", "session_reference", "issued_at", "expires_at"}
        db.revoked_access_tokens.find_one.return_value = {"_id": access_token_fingerprint(token)}
        with pytest.raises(HTTPException) as exc:
            await verify_runtime_session(request(secret), creds)
        assert exc.value.status_code == 401
        monkeypatch.delenv("ONE_RUNTIME_SESSION_VERIFIER_SECRET")
        with pytest.raises(HTTPException) as exc:
            await verify_runtime_session(request(secret), creds)
        assert exc.value.status_code == 503
    asyncio.run(run())


def test_single_mounted_source(monkeypatch, tmp_path):
    from mounted_secret import secret
    name = "ONE_RUNTIME_SESSION_VERIFIER_SECRET"
    monkeypatch.delenv(name, raising=False)
    path = tmp_path / "verifier"
    monkeypatch.setenv(name + "_FILE", str(path))
    with pytest.raises(ValueError):
        secret(name, 32)
    path.write_text("x"*32 + "\n")
    assert secret(name, 32) == "x"*32
    for invalid in ["short", "x"*32 + "\nsecond", "x"*32+" "]:
        path.write_text(invalid)
        with pytest.raises(ValueError):
            secret(name, 32)
    monkeypatch.setenv(name, "x"*32)
    with pytest.raises(ValueError):
        secret(name, 32)


def test_verifier_readiness_needs_service_and_database(monkeypatch):
    from routes.auth_routes import runtime_session_ready
    monkeypatch.setenv("ONE_RUNTIME_SESSION_VERIFIER_SECRET", "x"*32)
    monkeypatch.setenv("JWT_SECRET", "y"*32)
    db = SimpleNamespace(command=AsyncMock())
    scope = {"type": "http", "app": SimpleNamespace(state=SimpleNamespace(db=db)),
             "headers": [(b"x-runtime-verifier-credential", b"x"*32)]}
    assert asyncio.run(runtime_session_ready(Request(scope))) == {"status": "ready"}
    db.command.side_effect = TimeoutError()
    with pytest.raises(HTTPException) as exc:
        asyncio.run(runtime_session_ready(Request(scope)))
    assert exc.value.status_code == 503
    with pytest.raises(HTTPException) as exc:
        asyncio.run(runtime_session_ready(Request({**scope, "headers": []})))
    assert exc.value.status_code == 401
