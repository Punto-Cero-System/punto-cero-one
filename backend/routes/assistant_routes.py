"""One host for the System AI SDK. Only a server-side authority binding may supply scope."""
from fastapi import APIRouter, Depends, HTTPException, Request

from auth import get_current_user

router = APIRouter(prefix="/api/assistant", tags=["system-ai"])
PAGE_REFERENCES = frozenset({"home", "my-space", "ai-catalog"})


@router.get("/context")
async def assistant_context(
    request: Request, page: str, user: dict = Depends(get_current_user),
):
    if page not in PAGE_REFERENCES:
        raise HTTPException(status_code=403, detail="assistant_page_denied")
    # Installed by the integration host after it can resolve a verified Runtime
    # session and retrieve authorized workspace, license and capability evidence.
    resolve = getattr(request.app.state, "resolve_assistant_authority", None)
    if resolve is None:
        raise HTTPException(status_code=503, detail="assistant_authority_unavailable")
    snapshot = await resolve(request, user, page)
    if not snapshot or snapshot.get("one_user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="assistant_access_denied")
    context = snapshot["context"]
    identity = context.get("identity") or {}
    organization = context.get("organization") or {}
    workspace = context.get("workspace") or {}
    license_data = context.get("license") or {}
    capability = snapshot.get("capability") or {}
    required = (
        identity.get("userId"), identity.get("sessionId"), identity.get("tenantId"),
        identity.get("vertical"), organization.get("organizationId"),
        workspace.get("workspaceId"), license_data.get("licenseId"),
        (context.get("execution") or {}).get("executionId"), snapshot.get("consumerId"),
    )
    if (not all(isinstance(value, str) and value.strip() for value in required)
            or organization.get("tenantId") != identity.get("tenantId")
            or license_data.get("status") != "active"
            or capability.get("capabilityId") != "ai.respond"
            or capability.get("status") != "granted"):
        raise HTTPException(status_code=403, detail="assistant_access_denied")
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
