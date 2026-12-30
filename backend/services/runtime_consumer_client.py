"""Server-owned One -> Runtime client. No signing endpoint or browser key material."""
from __future__ import annotations

import base64
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import ssl
import stat
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from cryptography.hazmat.primitives.serialization import load_pem_private_key
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from auth import active_access_claims, access_token_fingerprint

_CONSUMER = "punto-cero-one"
_PATH = "/runtime/execute"
_REFERENCE = re.compile(r"[A-Za-z0-9._:-]{1,128}")
_VISIBLE = re.compile(r"[\x21-\x7e]{1,256}")
_TOKEN = re.compile(r"[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+")
_LIMIT = 1024 * 1024


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _digest(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def _ref(value: str) -> bool:
    return isinstance(value, str) and _REFERENCE.fullmatch(value) is not None


@dataclass(frozen=True)
class CanonicalSessionBinding:
    """Supplied by a trusted server-side canonical identity authority, not a client body."""
    native_principal_reference: str
    principal_reference: str
    session_reference: str


@dataclass(frozen=True)
class PreparedExecution:
    request_id: str
    body: bytes = field(repr=False)
    headers: dict[str, str] = field(repr=False)


@dataclass(frozen=True)
class RuntimeExecutionResponse:
    status: str
    http_status: int | None
    data: dict | None = field(default=None, repr=False)
    proof_verified: bool = False


class RuntimeConsumerClient:
    def __init__(self, *, origin: str, audience: str, credential_reference: str,
                 key: Ed25519PrivateKey, tls_context: ssl.SSLContext):
        url = urlsplit(origin)
        if (url.scheme != "https" or not url.hostname or url.username or url.password
                or url.path not in ("", "/") or url.query or url.fragment
                or not _VISIBLE.fullmatch(origin) or not _VISIBLE.fullmatch(audience)
                or not _ref(credential_reference) or not isinstance(key, Ed25519PrivateKey)
                or tls_context.verify_mode != ssl.CERT_REQUIRED or not tls_context.check_hostname):
            raise ValueError("Invalid Runtime consumer configuration")
        self._origin = origin.rstrip("/")
        self._audience, self._credential_reference, self._key = audience, credential_reference, key
        self._tls_context = tls_context

    @classmethod
    def from_environment(cls):
        """No fallback key generation; custody and enrollment are deployment responsibilities."""
        path = Path(os.environ["ONE_RUNTIME_CONSUMER_KEY_FILE"])
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
        fd = os.open(path, flags)
        with os.fdopen(fd, "rb") as handle:
            info = os.fstat(handle.fileno())
            if (not stat.S_ISREG(info.st_mode) or info.st_size > 8192
                    or (os.name == "posix" and info.st_mode & 0o077)):
                raise ValueError("Invalid private key file")
            key = load_pem_private_key(handle.read(8193), password=None)
        context = ssl.create_default_context(cafile=os.environ.get("ONE_RUNTIME_CA_FILE"))
        return cls(origin=os.environ["ONE_RUNTIME_ORIGIN"],
                   audience=os.environ["ONE_RUNTIME_CONSUMER_AUDIENCE"],
                   credential_reference=os.environ["ONE_RUNTIME_CONSUMER_CREDENTIAL_REFERENCE"],
                   key=key, tls_context=context)

    async def prepare_execution(self, db, *, token: str, binding: CanonicalSessionBinding,
                                action: str, capability: str, payload: dict, request_id: str | None = None) -> PreparedExecution:
        """Internal callers must resolve canonical identity and select the operation server-side.

        Native session verification is repeated here. The Runtime/Core authorities
        still decide admission and authorization; signing never grants either.
        """
        if (not isinstance(token, str) or len(token) > 8192 or not _TOKEN.fullmatch(token)
                or not isinstance(binding, CanonicalSessionBinding)
                or not _ref(binding.native_principal_reference) or not _ref(binding.principal_reference)
                or not _ref(action) or not _ref(capability) or not isinstance(payload, dict)):
            raise ValueError("Invalid Runtime execution input")
        claims = await active_access_claims(db, token)
        if (claims["sub"] != binding.native_principal_reference
                or access_token_fingerprint(token) != binding.session_reference):
            raise ValueError("Canonical session binding mismatch")
        user = await db.users.find_one({"id": claims["sub"]}, {"id": 1, "_id": 0})
        if not user or user.get("id") != claims["sub"]:
            raise ValueError("Native principal is unavailable")
        # An internal caller may carry its durable operation identity across retries.
        if request_id is None:
            request_id = uuid4().hex
        elif not isinstance(request_id, str) or not re.fullmatch(r"[0-9a-f]{32}", request_id):
            raise ValueError("Invalid operation identity")
        now = datetime.now(timezone.utc)
        operation = {
            "solicitud": {"cuerpo": payload, "referencia": request_id},
            "referencia_consumidor": _CONSUMER, "referencia_identidad": binding.principal_reference,
            "accion": action, "capacidad": capability, "destinatario": None,
        }
        body = json.dumps({
            "requestId": request_id, "consumerId": _CONSUMER,
            "principalReference": binding.principal_reference, "identityReference": binding.principal_reference,
            "credentialReference": self._credential_reference,
            "integrationMetadata": {"integrationVersion": "1"}, "initialContext": {},
            "operation": {"kind": "core-execution", "request": {
                "requestId": request_id, "consumerId": _CONSUMER,
                "timestamp": now.isoformat(), "payload": operation,
            }},
        }, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
        if len(body) > _LIMIT:
            raise ValueError("Runtime execution body too large")
        authorization = "Bearer " + token
        nonce, issued_at = _b64(secrets.token_bytes(32)), str(int(now.timestamp()))
        message = "\n".join((
            "PUNTO-CERO-CONSUMER-PROOF-V1", self._audience, "POST", _PATH,
            _CONSUMER, self._credential_reference, request_id, issued_at, nonce,
            _digest(body), _digest(authorization.encode("ascii")),
        )).encode("ascii")
        headers = {
            "Content-Type": "application/json", "Authorization": authorization,
            "X-Request-ID": request_id, "X-Consumer-Nonce": nonce,
            "X-Consumer-Issued-At": issued_at, "X-Consumer-Proof": _b64(self._key.sign(message)),
        }
        return PreparedExecution(request_id, body, headers)

    async def send(self, prepared: PreparedExecution) -> RuntimeExecutionResponse:
        """Exactly one HTTPS attempt; never follow redirects or re-sign on failure."""
        try:
            async with httpx.AsyncClient(verify=self._tls_context, follow_redirects=False,
                                         trust_env=False, timeout=httpx.Timeout(10.0, read=60.0)) as client:
                async with client.stream("POST", self._origin + _PATH,
                                         headers=prepared.headers, content=prepared.body) as response:
                    status = response.status_code
                    if response.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
                        return RuntimeExecutionResponse("unavailable", status)
                    chunks = bytearray()
                    async for chunk in response.aiter_bytes():
                        chunks.extend(chunk)
                        if len(chunks) > _LIMIT:
                            return RuntimeExecutionResponse("unavailable", status)
                    body = json.loads(chunks)
                    if not isinstance(body, dict):
                        return RuntimeExecutionResponse("unavailable", status)
                    if status == 200 and body.get("status") == "ok" and isinstance(body.get("data"), dict):
                        data = body["data"]
                        if data.get("requestId") == prepared.request_id and data.get("consumerId") == _CONSUMER:
                            return RuntimeExecutionResponse("executed", status, data)
                    if status in (401, 403):
                        return RuntimeExecutionResponse("rejected", status)
                    # An explicit development proof diagnostic remains HTTP 503.
                    return RuntimeExecutionResponse("unavailable", status, proof_verified=(
                        status == 503 and body.get("consumerProofVerified") is True
                        and body.get("admissionGranted") is False))
        except (httpx.HTTPError, ValueError):
            return RuntimeExecutionResponse("unavailable", None)

    async def execute(self, db, **operation) -> RuntimeExecutionResponse:
        return await self.send(await self.prepare_execution(db, **operation))
