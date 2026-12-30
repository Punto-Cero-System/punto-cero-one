# SYSTEM-RUNTIME-35 — One consumer candidate

One's backend `services/runtime_consumer_client.py` builds an official Runtime
execution envelope and signs the exact bytes with Ed25519. It re-verifies the native
user against One's existing revocation store and requires a trusted, separately
resolved canonical session binding. A browser cannot choose the application ID,
credential reference, destination or signature. The module is internal: no signing
endpoint, generic proxy, route or frontend activation is introduced.

Deployment configuration (not secrets committed in the repository):

- ONE_RUNTIME_ORIGIN: HTTPS Runtime origin, without a path or query.
- ONE_RUNTIME_CONSUMER_AUDIENCE: exact approved Runtime audience.
- ONE_RUNTIME_CONSUMER_CREDENTIAL_REFERENCE: enrolled reference for punto-cero-one.
- ONE_RUNTIME_CONSUMER_KEY_FILE: deployment-provided Ed25519 PEM private key; regular
  file with restricted permissions. No generated or default key.
- ONE_RUNTIME_CA_FILE: optional approved private CA; certificate and hostname
  verification always required.

The native bearer remains separate from the application proof. The operation
must be selected by trusted backend code, canonical identity must come from the
official authority, and Runtime/Core must independently decide admission and
authorization. The service does not invent a canonical mapping, register keys,
provision production consumers or activate a public operation. It sends exactly
one request over HTTPS and never follows redirects. The deployment still needs
an approved canonical binding provider and actual authorized backend operation.
A verified development diagnostic is HTTP 503, not execution success.
