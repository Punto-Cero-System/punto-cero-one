"""Simulated trusted resolver. This does not certify an AI or Core connection."""
from copy import deepcopy

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from auth import access_token_fingerprint, get_current_user
from routes import assistant_routes
from routes.assistant_routes import router


@pytest.mark.parametrize("change, status", [
    (None, 200), ("tenant", 403), ("license", 403),
    ("capability", 403), ("user", 403), ("missing", 503),
    ("session", 403), ("malformed", 403), ("nested", 403),
    ("offline", 503), ("revoked_during_resolution", 401), ("no_token", 401),
])
def test_context_requires_scope_and_authorization(change, status, monkeypatch):
    application = FastAPI()
    application.include_router(router)
    application.dependency_overrides[get_current_user] = lambda: {"id": "one-user"}
    application.state.db = object()
    token = "fixture.payload.signature"
    native_session = access_token_fingerprint(token)
    revoked = False

    async def recheck(db, presented):
        assert db is application.state.db and presented == token
        if revoked:
            raise HTTPException(401, "Sesión revocada")
        return {"sub": "one-user"}

    monkeypatch.setattr(assistant_routes, "active_access_claims", recheck)
    snapshot = {
        "one_user_id": "one-user", "one_session_reference": native_session, "consumerId": "one",
        "context": {
            "identity": {"userId": "identity", "tenantId": "tenant", "sessionId": "session", "vertical": "one"},
            "organization": {"organizationId": "organization", "tenantId": "tenant"},
            "workspace": {"workspaceId": "workspace"},
            "license": {"licenseId": "license", "status": "active"},
            "execution": {"executionId": "execution"},
            "extra": "private",
        },
        "capability": {"capabilityId": "ai.respond", "status": "granted"},
    }
    if change == "tenant":
        snapshot["context"]["organization"]["tenantId"] = "other"
    elif change == "license":
        snapshot["context"]["license"]["status"] = "expired"
    elif change == "capability":
        snapshot["capability"]["status"] = "denied"
    elif change == "user":
        snapshot["one_user_id"] = "other"
    elif change == "session":
        snapshot["one_session_reference"] = "former-session"
    elif change == "malformed":
        snapshot["context"] = None
    elif change == "nested":
        snapshot["context"]["workspace"] = ["invalid"]

    async def resolve(request, user, page):
        nonlocal revoked
        if change == "offline":
            raise RuntimeError("fixture upstream unavailable")
        if change == "revoked_during_resolution":
            revoked = True
        assert user == {"id": "one-user"}
        assert page == "home"
        return deepcopy(snapshot)

    if change != "missing":
        application.state.resolve_assistant_authority = resolve
    with TestClient(application) as client:
        headers = {} if change == "no_token" else {"Authorization": f"Bearer {token}"}
        response = client.get("/api/assistant/context?page=home", headers=headers)
        assert response.status_code == status
        if status == 200:
            assert "extra" not in response.json()["context"]
            assert "one_session_reference" not in response.json()
            assert response.headers["cache-control"] == "no-store"
