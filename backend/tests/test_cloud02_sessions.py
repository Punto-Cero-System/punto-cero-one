"""HTTP integration tests against One backed by an isolated MongoDB."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from uuid import uuid4

import jwt
import pytest

from auth import JWT_ALGORITHM, _jwt_secret, hash_password
from services.system_identity import COLLECTION, generate_entity_id, get_owner_token


@pytest.fixture
def legal_accounts(api_client, base_url, mongo_db):
    accounts = []
    try:
        for _ in range(2):
            suffix = uuid4().hex
            user = {
                "id": f"TEST_cloud02_{suffix}", "email": f"{suffix}@example.org",
                "name": "Local integration account", "role": "member",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "verticals": ["legal"], "tenant_id": f"TEST_tenant_{suffix}",
            }
            password = uuid4().hex
            mongo_db.users.insert_one({**user, "password_hash": hash_password(password)})
            accounts.append((user, password))
            mongo_db[COLLECTION].insert_one({
                "entity_id": generate_entity_id(),
                "profiles": [{"source": get_owner_token(), "external_id": user["id"]}],
            })
        yield accounts
    finally:
        for user, _ in accounts:
            mongo_db.users.delete_one({"id": user["id"]})
            mongo_db[COLLECTION].delete_one({"profiles.external_id": user["id"]})


def authenticate(client, base_url, account):
    user, password = account
    response = client.post(f"{base_url}/api/auth/login", json={
        "email": user["email"], "password": password,
    }, timeout=10)
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


def test_logout_revokes_every_one_bearer_path(api_client, base_url, legal_accounts):
    account = legal_accounts[0]
    invalid = api_client.post(f"{base_url}/api/auth/login", json={
        "email": account[0]["email"], "password": "incorrect",
    }, timeout=10)
    assert invalid.status_code == 401
    headers = authenticate(api_client, base_url, account)
    assert api_client.get(f"{base_url}/api/auth/me", headers=headers, timeout=10).status_code == 200
    another_session = authenticate(api_client, base_url, account)
    community_session = authenticate(api_client, base_url, account)
    assert headers != another_session
    assert api_client.post(f"{base_url}/api/community/auth/logout", headers=community_session, timeout=10).status_code == 200
    assert api_client.get(f"{base_url}/api/auth/me", headers=community_session, timeout=10).status_code == 401
    for _ in range(2):
        assert api_client.post(f"{base_url}/api/auth/logout", headers=headers, timeout=10).status_code == 200
    for path in ("auth/me", "auth/system-context", "community/auth/me", "access/entitlements"):
        assert api_client.get(f"{base_url}/api/{path}", headers=headers, timeout=10).status_code == 401, path
    assert api_client.get(f"{base_url}/api/auth/me", headers=another_session, timeout=10).status_code == 200


def test_expired_token_is_rejected(api_client, base_url, legal_accounts):
    user = legal_accounts[0][0]
    now = datetime.now(timezone.utc)
    expired = jwt.encode({
        "sub": user["id"], "type": "access", "iat": now - timedelta(minutes=2),
        "exp": now - timedelta(minutes=1),
    }, _jwt_secret(), algorithm=JWT_ALGORITHM)
    assert api_client.get(f"{base_url}/api/auth/me", headers={
        "Authorization": f"Bearer {expired}",
    }, timeout=10).status_code == 401


def test_intent_is_single_use_and_bound_to_user_and_session(api_client, base_url, mongo_db, legal_accounts):
    headers, other = [authenticate(api_client, base_url, account) for account in legal_accounts]
    another_session = authenticate(api_client, base_url, legal_accounts[0])

    def issue(vertical):
        return api_client.post(f"{base_url}/api/access/intent", headers=headers,
                               json={"space_key": vertical}, timeout=10)

    def consume(intent, auth):
        return api_client.post(f"{base_url}/api/access/intent/consume", headers=auth, json={
            "space_key": "legal", "intent_code": intent["intent_code"],
        }, timeout=10)

    for space in ("medical", "empresa"):
        assert issue(space).status_code == 403
    issued = issue("legal")
    assert issued.status_code == 200, issued.text
    intent = issued.json()["intent"]
    assert intent["handoff_available"] is False
    assert consume(intent, other).status_code == 401
    assert consume(intent, another_session).status_code == 401
    assert consume(intent, headers).json()["status"] == "consumed"
    assert consume(intent, headers).status_code == 401
    expired = issue("legal").json()["intent"]
    mongo_db.workspace_intents.update_one(
        {"_id": sha256(expired["intent_code"].encode()).hexdigest()},
        {"$set": {"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)}},
    )
    assert consume(expired, headers).status_code == 401
    pending = issue("legal").json()["intent"]
    assert api_client.post(f"{base_url}/api/auth/logout", headers=headers, timeout=10).status_code == 200
    assert consume(pending, headers).status_code == 401


def test_assistant_fails_closed_and_browser_origin_is_checked(api_client, base_url, legal_accounts):
    headers = authenticate(api_client, base_url, legal_accounts[0])
    result = api_client.get(f"{base_url}/api/assistant/context?page=home", headers=headers, timeout=10)
    assert result.status_code == 503
    assert result.headers["Cache-Control"] == "no-store"
    response = api_client.post(f"{base_url}/api/auth/logout", headers={
        **headers, "Origin": "null",
    }, timeout=10)
    assert response.status_code == 403
    assert api_client.get(f"{base_url}/api/auth/me", headers=headers, timeout=10).status_code == 200


def test_runtime_verifier_observes_persistent_logout(api_client, base_url, legal_accounts):
    import os
    from auth import access_token_fingerprint

    from pathlib import Path

    secret_file = os.environ.get("ONE_RUNTIME_SESSION_VERIFIER_SECRET_FILE")
    credential = (Path(secret_file).read_text().strip() if secret_file
                  else os.environ["ONE_RUNTIME_SESSION_VERIFIER_SECRET"])
    assert len(credential) >= 32
    headers = authenticate(api_client, base_url, legal_accounts[0])
    endpoint = f"{base_url}/api/auth/internal/session/verify"
    assert api_client.post(endpoint, headers=headers, timeout=10).status_code == 401
    service_headers = {**headers, "X-Runtime-Verifier-Credential": credential}
    response = api_client.post(endpoint, headers=service_headers, timeout=10)
    assert response.status_code == 200
    facts = response.json()
    assert facts["source"] == "one"
    assert facts["native_principal_reference"] == legal_accounts[0][0]["id"]
    assert facts["session_reference"] == access_token_fingerprint(headers["Authorization"][7:])
    assert api_client.post(f"{base_url}/api/auth/logout", headers=headers, timeout=10).status_code == 200
    assert api_client.post(endpoint, headers=service_headers, timeout=10).status_code == 401
