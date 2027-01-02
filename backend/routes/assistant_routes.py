"""One host for the System AI SDK. Only a server-side authority binding may supply scope."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials

from auth import active_access_claims, access_token_fingerprint, bearer_scheme, get_current_user

router = APIRouter(prefix="/api/assistant", tags=["system-ai"])
PAGE_REFERENCES = frozenset({"home", "my-space", "ai-catalog"})


@router.get("/context")
async def assistant_context(
    request: Request, response: Response, page: str, user: dict = Depends(get_current_user),
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    if page not in PAGE_REFERENCES:
        raise HTTPException(status_code=403, detail="assistant_page_denied")
    if not creds or creds.scheme.lower() != "bearer" or not creds.credentials:
        raise HTTPException(status_code=401, detail="assistant_session_required")
    native_session = access_token_fingerprint(creds.credentials)
    # Installed by the integration host after it can resolve a verified Runtime
    # session and retrieve authorized workspace, license and capability evidence.
    resolve = getattr(request.app.state, "resolve_assistant_authority", None)
    if resolve is None:
        raise HTTPException(status_code=503, detail="assistant_authority_unavailable")
    try:
        snapshot = await resolve(request, user, page)
    except Exception as exc:
        raise HTTPException(status_code=503, detail="assistant_authority_unavailable") from exc
    if (not isinstance(snapshot, dict) or snapshot.get("one_user_id") != user.get("id")
            or snapshot.get("one_session_reference") != native_session):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    context = snapshot.get("context")
    if not isinstance(context, dict):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    identity, organization, workspace, license_data, execution = (
        context.get(key) for key in ("identity", "organization", "workspace", "license", "execution")
    )
    capability = snapshot.get("capability")
    if not all(isinstance(value, dict) for value in (
        identity, organization, workspace, license_data, execution, capability,
    )):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    required = (
        identity.get("userId"), identity.get("sessionId"), identity.get("tenantId"),
        identity.get("vertical"), organization.get("organizationId"),
        workspace.get("workspaceId"), license_data.get("licenseId"),
        execution.get("executionId"), snapshot.get("consumerId"),
    )
    if (not all(isinstance(value, str) and value.strip() for value in required)
            or organization.get("tenantId") != identity.get("tenantId")
            or license_data.get("status") != "active"
            or capability.get("capabilityId") != "ai.respond"
            or capability.get("status") != "granted"):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    # The local session may have been revoked while the trusted host resolved Core.
    # A matching user alone cannot authorize a snapshot from a previous login.
    claims = await active_access_claims(request.app.state.db, creds.credentials)
    if claims.get("sub") != user.get("id"):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    response.headers["Cache-Control"] = "no-store"
    return {
        "context": {
            "identity": dict(zip(("userId", "sessionId", "tenantId", "vertical"), required[:4])),
            "organization": {"organizationId": required[4], "tenantId": required[2]},
            "workspace": {"workspaceId": required[5]},
            "license": {"licenseId": required[6], "status": "active"},
            "execution": {"executionId": required[7]},
        },
        "capability": {"capabilityId": "ai.respond", "status": "granted"},
        "consumerId": required[8],
        "pageRef": page,
    }
