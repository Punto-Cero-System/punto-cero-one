"""Simulated trusted resolver. This does not certify an AI or Core connection."""
from copy import deepcopy

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from auth import get_current_user
from routes.assistant_routes import router


@pytest.mark.parametrize("change, status", [
    (None, 200), ("tenant", 403), ("license", 403),
    ("capability", 403), ("user", 403), ("missing", 503),
])
def test_context_requires_scope_and_authorization(change, status):
    application = FastAPI()
    application.include_router(router)
    application.dependency_overrides[get_current_user] = lambda: {"id": "one-user"}
    snapshot = {
        "one_user_id": "one-user", "consumerId": "one",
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

    async def resolve(request, user, page):
        assert user == {"id": "one-user"}
        assert page == "home"
        return deepcopy(snapshot)

    if change != "missing":
        application.state.resolve_assistant_authority = resolve
    with TestClient(application) as client:
        response = client.get("/api/assistant/context?page=home")
        assert response.status_code == status
        if status == 200:
            assert "extra" not in response.json()["context"]
