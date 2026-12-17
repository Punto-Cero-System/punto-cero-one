# Home + Comunidad social layer: Universal Login JWT → feed edit/comments/replies, messaging, permissions
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
PW = "Prueba-2026!"


def _login(email, pw=PW):
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": pw}, timeout=20)
    if r.status_code != 200:
        pytest.skip(f"login failed {email}: {r.status_code} {r.text[:200]}")
    d = r.json()
    return d.get("access_token") or d.get("token")


def _s(token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def ana():
    return _s(_login("ana@puntocero.preview"))


@pytest.fixture(scope="module")
def luis():
    return _s(_login("luis@puntocero.preview"))


@pytest.fixture(scope="module")
def created_posts(ana):
    ids = []
    yield ids
    for pid in ids:
        ana.delete(f"{BASE_URL}/api/feed/posts/{pid}")


@pytest.fixture(scope="module")
def ana_post(ana, created_posts):
    r = ana.post(f"{BASE_URL}/api/feed/posts", json={"body": f"TEST_post {uuid.uuid4().hex[:8]}"})
    assert r.status_code == 200, r.text
    pid = r.json()["id"]
    created_posts.append(pid)
    return r.json()


# Universal login JWT recognised by social layer
class TestUniversalIdentity:
    def test_me_endpoint(self, ana):
        r = ana.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        assert r.json().get("email") == "ana@puntocero.preview"

    def test_invalid_bearer_401_on_write(self):
        r = requests.post(f"{BASE_URL}/api/feed/posts", json={"body": "TEST_x"},
                          headers={"Authorization": "Bearer invalid.token.here"})
        assert r.status_code == 401

    def test_invalid_bearer_on_messages(self):
        r = requests.get(f"{BASE_URL}/api/messages/conversations", headers={"Authorization": "Bearer garbage"})
        assert r.status_code == 401


# Post edit (PATCH)
class TestPostEdit:
    def test_create_post_author(self, ana_post):
        assert ana_post["author"]["name"]

    def test_patch_by_author(self, ana, ana_post):
        r = ana.patch(f"{BASE_URL}/api/feed/posts/{ana_post['id']}", json={"body": "TEST_edited body"})
        assert r.status_code == 200, r.text
        assert r.json()["body"] == "TEST_edited body"
        g = ana.get(f"{BASE_URL}/api/feed/posts/{ana_post['id']}")
        assert g.status_code == 200
        assert g.json()["body"] == "TEST_edited body"
        print("edited fields:", {k: v for k, v in g.json().items() if "edit" in k})

    def test_patch_by_non_author_403(self, luis, ana_post):
        r = luis.patch(f"{BASE_URL}/api/feed/posts/{ana_post['id']}", json={"body": "TEST_hack"})
        assert r.status_code == 403

    def test_patch_no_session_401(self, ana_post):
        r = requests.patch(f"{BASE_URL}/api/feed/posts/{ana_post['id']}", json={"body": "TEST_hack"})
        assert r.status_code == 401

    def test_patch_empty_body_422(self, ana, ana_post):
        r = ana.patch(f"{BASE_URL}/api/feed/posts/{ana_post['id']}", json={"body": ""})
        assert r.status_code == 422

    def test_patch_missing_post_404(self, ana):
        r = ana.patch(f"{BASE_URL}/api/feed/posts/nonexistent-xyz", json={"body": "TEST_x"})
        assert r.status_code == 404

    def test_delete_by_non_author_403(self, luis, ana_post):
        r = luis.delete(f"{BASE_URL}/api/feed/posts/{ana_post['id']}")
        assert r.status_code == 403


# Comments + replies
class TestComments:
    def test_comment_and_reply(self, ana, luis, ana_post):
        pid = ana_post["id"]
        c = luis.post(f"{BASE_URL}/api/feed/posts/{pid}/comments", json={"body": "TEST_root comment"})
        assert c.status_code == 200, c.text
        cid = c.json()["id"]
        assert c.json()["parent_id"] is None
        r = ana.post(f"{BASE_URL}/api/feed/posts/{pid}/comments", json={"body": "TEST_reply", "parent_id": cid})
        assert r.status_code == 200, r.text
        assert r.json()["parent_id"] == cid
        # reply to reply flattens to root
        r2 = luis.post(f"{BASE_URL}/api/feed/posts/{pid}/comments",
                       json={"body": "TEST_reply2", "parent_id": r.json()["id"]})
        assert r2.status_code == 200
        assert r2.json()["parent_id"] == cid
        lst = ana.get(f"{BASE_URL}/api/feed/posts/{pid}/comments")
        assert lst.status_code == 200
        items = lst.json()["items"]
        assert len([i for i in items if i.get("parent_id") == cid]) == 2
        p = ana.get(f"{BASE_URL}/api/feed/posts/{pid}").json()
        print("comments_count:", p.get("comments_count"))

    def test_parent_missing_404(self, ana, ana_post):
        r = ana.post(f"{BASE_URL}/api/feed/posts/{ana_post['id']}/comments",
                     json={"body": "TEST_x", "parent_id": "does-not-exist"})
        assert r.status_code == 404

    def test_comment_no_session_401(self, ana_post):
        r = requests.post(f"{BASE_URL}/api/feed/posts/{ana_post['id']}/comments", json={"body": "TEST_x"})
        assert r.status_code == 401


# React / save / share via JWT
class TestInteractions:
    def test_react_save_share(self, luis, ana_post):
        pid = ana_post["id"]
        r = luis.post(f"{BASE_URL}/api/feed/posts/{pid}/react", json={"kind": "like"})
        assert r.status_code == 200, r.text
        s = luis.post(f"{BASE_URL}/api/feed/posts/{pid}/save")
        assert s.status_code == 200, s.text
        sh = luis.post(f"{BASE_URL}/api/feed/posts/{pid}/share", json={"destination": "copy"})
        assert sh.status_code == 200, sh.text
        p = luis.get(f"{BASE_URL}/api/feed/posts/{pid}").json()
        print("after interactions:", {k: p.get(k) for k in p if "count" in k or k.startswith("viewer") or "saved" in k})


# Messaging
class TestMessaging:
    def test_conversation_flow(self, ana, luis):
        r = ana.get(f"{BASE_URL}/api/messages/conversations")
        assert r.status_code == 200, r.text
        items = r.json()["items"]
        assert len(items) >= 1
        me = ana.get(f"{BASE_URL}/api/auth/me").json()
        lme = luis.get(f"{BASE_URL}/api/auth/me").json()
        conv = next((c for c in items if any(p["id"] == lme["id"] for p in c["participants"])), None)
        assert conv, "Ana<->Luis conversation missing"
        m = ana.get(f"{BASE_URL}/api/messages/conversations/{conv['id']}/messages")
        assert m.status_code == 200

    def test_foreign_conversation_404(self, ana):
        adm = _s(_login("admin@puntocerosystem.com", "PuntoCero2026Admin"))
        # admin creates conversation with luis (not ana) if possible
        lid = requests.Session()
        luis_tok = _login("luis@puntocero.preview")
        luis_id = _s(luis_tok).get(f"{BASE_URL}/api/auth/me").json()["id"]
        c = adm.post(f"{BASE_URL}/api/messages/conversations",
                     json={"kind": "dm", "participants": [{"id": luis_id, "kind": "user", "name": "Luis"}]})
        if c.status_code != 200:
            pytest.skip(f"cannot create admin conversation: {c.status_code} {c.text[:200]}")
        r = ana.get(f"{BASE_URL}/api/messages/conversations/{c.json()['id']}/messages")
        assert r.status_code == 404

    def test_random_conversation_404(self, ana):
        r = ana.get(f"{BASE_URL}/api/messages/conversations/nonexistent-conv/messages")
        assert r.status_code == 404


# Groups list public
class TestGroups:
    def test_groups_list(self, ana):
        r = ana.get(f"{BASE_URL}/api/groups")
        assert r.status_code == 200, r.text
        print("groups keys:", list(r.json().keys()) if isinstance(r.json(), dict) else type(r.json()))

    def test_group_missing_404(self, ana):
        r = ana.get(f"{BASE_URL}/api/groups/nonexistent-group-xyz")
        assert r.status_code == 404
