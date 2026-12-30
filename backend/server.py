"""Punto Cero System API — server entry.
Structure:
- /api/          → public content status
- /api/auth/     → authentication (login, me, logout)
- /api/investor-requests/  → public investor access request submission
- /api/admin/investor-requests/  → admin CRUD & workflow
"""
import os
from mounted_secret import secret
import uuid
import logging
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from fastapi import FastAPI, APIRouter
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from auth import hash_password, verify_password
from routes.auth_routes import router as auth_router
from routes.investor_routes import (
    public_router as investor_public_router,
    admin_router as investor_admin_router,
    admin_extra_router as investor_admin_extra_router,
    investor_router,
    public_auth_router as investor_public_auth_router,
)
from routes.pitch_deck_routes import public_router as pitch_public_router
from routes.pitch_deck_routes import admin_router as pitch_admin_router
from routes.community_auth_routes import router as community_auth_router
from routes.community_stats_routes import router as community_stats_router
from routes.seo_routes import router as seo_router
from routes.document_routes import router as document_router
from routes.feed_routes import router as feed_router
from routes.category_routes import router as category_router
from routes.company_routes import router as company_router
from routes.job_routes import router as job_router
from routes.event_routes import router as event_router
from routes.profile_routes import router as profile_router
from routes.analytics_routes import router as analytics_router
from routes.notification_routes import router as notification_router
from routes.messaging_routes import router as messaging_router
from routes.search_routes import router as search_router
from routes.admin_platform_routes import router as admin_platform_router
from routes.realtime_routes import router as realtime_router
from routes.widget_routes import router as widget_router
from routes.company_media_routes import router as company_media_router
from routes.profile_media_routes import router as profile_media_router
from routes.email_routes import router as email_router
from routes.follows_routes import router as follows_router
from routes.workspace_routes import router as workspace_router
from routes.growth_routes import router as growth_router
from routes.discovery_routes import router as discovery_router
from routes.sources_admin_routes import router as sources_admin_router
from routes.content_sources_routes import router as content_sources_router
from routes.groups_routes import router as groups_router
from routes.activities_routes import router as activities_router
from routes.access_bridge_routes import router as access_bridge_router
from routes.assistant_routes import router as assistant_router
from services.growth.scheduler import scheduler as growth_scheduler
from services.system_identity import ensure_indexes as ensure_system_identity_indexes
from services.discovery.seeder import seed_public_entities
from models_category import DEFAULT_CATEGORIES


# -------------------- Logging --------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("punto-cero-api")


# -------------------- App --------------------
app = FastAPI(title="Punto Cero System API", version="1.0.0")


# -------------------- Mongo --------------------
mongo_url = secret("MONGO_URL")
mongo_client = AsyncIOMotorClient(mongo_url)
db = mongo_client[os.environ["DB_NAME"]]
app.state.mongo_client = mongo_client
app.state.db = db


# -------------------- Health & meta --------------------
meta_router = APIRouter(prefix="/api", tags=["meta"])


@meta_router.get("/")
async def root():
    return {
        "service": "Punto Cero System API",
        "status": "ok",
        "version": app.version,
    }


@meta_router.get("/health")
async def health():
    try:
        await db.command("ping")
        return {"status": "ok", "db": "connected"}
    except Exception:
        return JSONResponse({"status": "degraded", "db": "unreachable"}, status_code=503)


# -------------------- Routers --------------------
app.include_router(meta_router)
app.include_router(auth_router)
app.include_router(investor_public_auth_router)
app.include_router(investor_public_router)
app.include_router(investor_admin_router)
app.include_router(investor_admin_extra_router)
app.include_router(investor_router)
app.include_router(pitch_public_router)
app.include_router(pitch_admin_router)
app.include_router(community_auth_router)
app.include_router(community_stats_router)
app.include_router(seo_router)
app.include_router(document_router)
app.include_router(feed_router)
app.include_router(category_router)
app.include_router(company_media_router)
app.include_router(profile_media_router)
app.include_router(company_router)
app.include_router(job_router)
app.include_router(event_router)
app.include_router(profile_router)
app.include_router(analytics_router)
app.include_router(notification_router)
app.include_router(messaging_router)
app.include_router(search_router)
app.include_router(admin_platform_router)
app.include_router(realtime_router)
app.include_router(widget_router)
app.include_router(email_router)
app.include_router(follows_router)
app.include_router(workspace_router)
app.include_router(growth_router)
app.include_router(discovery_router)
app.include_router(sources_admin_router)
app.include_router(content_sources_router)
app.include_router(groups_router)
app.include_router(activities_router)
app.include_router(access_bridge_router)
app.include_router(assistant_router)


# -------------------- CORS --------------------
allowed_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",")
                   if origin.strip() and origin.strip() not in ("*", "null")]


@app.middleware("http")
async def protect_browser_writes(request, call_next):
    if request.url.path.startswith("/api/") and request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        fetch_site = request.headers.get("sec-fetch-site")
        if (origin is not None and origin not in allowed_origins) or (
            origin is None and fetch_site == "cross-site"
        ):
            return JSONResponse({"detail": "Origen no autorizado"}, status_code=403)
    response = await call_next(request)
    if (request.url.path.startswith(("/api/auth/", "/api/community/auth/", "/api/access/", "/api/assistant/"))
            or "authorization" in request.headers or "session_token" in request.cookies):
        response.headers["Cache-Control"] = "no-store"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------- Startup: indexes + admin seed --------------------
async def ensure_indexes():
    await db.workspace_intents.create_index("expires_at", expireAfterSeconds=0)
    await db.revoked_access_tokens.create_index("expires_at", expireAfterSeconds=0)
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.investor_requests.create_index("id", unique=True)
    await db.investor_requests.create_index("email")
    await db.investor_requests.create_index("status")
    await db.investor_requests.create_index("submitted_at")
    await db.login_attempts.create_index("identifier", unique=True)
    await db.pitch_deck_events.create_index("session_id")
    await db.pitch_deck_events.create_index("slide_number")
    await db.pitch_deck_events.create_index("created_at")
    await db.investor_access_log.create_index("user_id")
    await db.investor_access_log.create_index("created_at")
    # Community auth
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.user_sessions.create_index("expires_at")

    # Password reset — TTL index on `expires_at` cleans up expired tokens.
    await db.password_reset_tokens.create_index("token", unique=True)
    await db.password_reset_tokens.create_index("user_id")
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)

    # Email verification — same TTL pattern.
    await db.email_verifications.create_index("token", unique=True)
    await db.email_verifications.create_index("user_id")
    await db.email_verifications.create_index("expires_at", expireAfterSeconds=0)
    # Ensure the invitation_token can be queried quickly and is unique when present.
    await db.users.create_index(
        "invitation_token", unique=True, partialFilterExpression={"invitation_token": {"$type": "string"}}
    )
    # Growth invite codes — sparse so users without invite_code don't collide.
    await db.users.create_index(
        "invite_code", unique=True, partialFilterExpression={"invite_code": {"$type": "string"}}
    )
    # Categories
    await db.categories.create_index("key", unique=True)
    await db.categories.create_index("group")
    # Documents signed links
    await db.document_signed_links.create_index("token", unique=True)
    await db.document_signed_links.create_index("expires_at")
    # Feed
    await db.posts.create_index("id", unique=True)
    await db.posts.create_index("created_at")
    await db.posts.create_index("hashtags")
    await db.posts.create_index("category_key")
    await db.posts.create_index("status")
    await db.posts.create_index([("status", 1), ("created_at", -1)])
    await db.posts.create_index("author_id")
    await db.post_comments.create_index("post_id")
    await db.post_reactions.create_index([("post_id", 1), ("user_id", 1)], unique=True)
    await db.post_saves.create_index([("post_id", 1), ("user_id", 1)], unique=True)
    await db.post_views.create_index([("post_id", 1), ("session_id", 1)], unique=True)
    await db.post_views.create_index([("post_id", 1), ("user_id", 1)])
    await db.hashtags.create_index("tag", unique=True)
    # Business core
    await db.companies.create_index("id", unique=True)
    await db.companies.create_index("slug", unique=True)
    await db.companies.create_index("vertical")
    await db.companies.create_index("owner_id")
    await db.companies.create_index("created_at")
    await db.company_follows.create_index([("company_id", 1), ("user_id", 1)], unique=True)
    await db.jobs.create_index("id", unique=True)
    await db.jobs.create_index("company_id")
    await db.jobs.create_index("created_at")
    await db.jobs.create_index("is_active")
    await db.job_saves.create_index([("job_id", 1), ("user_id", 1)], unique=True)
    await db.job_applications.create_index("id", unique=True)
    await db.job_applications.create_index("job_id")
    await db.job_applications.create_index("applicant_id")
    await db.events.create_index("id", unique=True)
    await db.events.create_index("company_id")
    await db.events.create_index("starts_at")
    await db.event_rsvps.create_index([("event_id", 1), ("user_id", 1)], unique=True)
    # Analytics
    await db.analytics_events.create_index("name")
    await db.analytics_events.create_index("created_at")
    await db.analytics_events.create_index("day")
    await db.analytics_counters.create_index([("name", 1), ("day", 1)])
    # Wave 2.5 core services
    await db.notifications.create_index("recipient_id")
    await db.notifications.create_index([("recipient_id", 1), ("is_read", 1)])
    await db.notifications.create_index("created_at")
    await db.notification_preferences.create_index("user_id", unique=True)
    await db.conversations.create_index("participants.id")
    await db.conversations.create_index("updated_at")
    await db.conversations.create_index("participant_key")
    await db.chat_messages.create_index([("conversation_id", 1), ("created_at", -1)])
    # Wave 4A — unified social graph
    try:
        await db.follows.create_index(
            [("user_id", 1), ("entity_type", 1), ("entity_id", 1)], unique=True
        )
        await db.follows.create_index([("entity_type", 1), ("entity_id", 1)])
    except Exception as e:
        logger.warning(f"follows index warning: {e}")
    # OMEGA F0.9.4 — social activity log (write-only, no consumers yet).
    #
    # No UNIQUE index on `activity_key` on purpose: activities records
    # historical facts, and "user A follows group X" / "user A joins group X"
    # are two different facts that must both survive. Dedupe belongs to the
    # delivery layer (contract §3), not here.
    try:
        # TTL: expireAfterSeconds=0 means "expire at the stored expires_at",
        # which services/activities.py writes as now + retention_days.
        await db.activities.create_index("expires_at", expireAfterSeconds=0)
        # Future consumers: feed by audience, user history, entity activity.
        await db.activities.create_index(
            [("audience.type", 1), ("audience.id", 1), ("created_at", -1)]
        )
        await db.activities.create_index([("actor_id", 1), ("created_at", -1)])
        await db.activities.create_index(
            [("subject_type", 1), ("subject_id", 1), ("created_at", -1)]
        )
        # Lookup for the future idempotent upsert in activities.record().
        # Non-unique on purpose — see the note above.
        await db.activities.create_index("activity_key")
    except Exception as e:
        logger.warning(f"activities index warning: {e}")
    # Wave 4B — Mi Espacio user workspaces
    try:
        await db.user_workspaces.create_index("user_id", unique=True)
    except Exception as e:
        logger.warning(f"user_workspaces index warning: {e}")
    # Growth Engine — public content ingestion
    try:
        await db.growth_items.create_index("id", unique=True)
        await db.growth_items.create_index([("country", 1), ("published_at", -1)])
        await db.growth_items.create_index([("vertical", 1), ("published_at", -1)])
        await db.growth_items.create_index("source_id")
        await db.growth_sources.create_index("source_id", unique=True)
    except Exception as e:
        logger.warning(f"growth index warning: {e}")
    # Kick off the growth scheduler
    try:
        if os.environ.get("GROWTH_SCHEDULER_ENABLED", "true").lower() != "false":
            growth_scheduler.start(app)
    except Exception as e:
        logger.warning(f"growth scheduler start warning: {e}")
    # Discovery — seed curated public entities into the companies collection.
    try:
        try:
            await db.companies.create_index("slug", unique=True, sparse=True)
        except Exception:
            pass
        try:
            await db.companies.create_index("is_public_seed")
            await db.companies.create_index("hashtags")
            await db.companies.create_index("tags")
        except Exception:
            pass
        await seed_public_entities(db)
    except Exception as e:
        logger.warning(f"discovery seed warning: {e}")
    # Sources Center — CRUD-driven fuentes
    try:
        await db.sources.create_index("id", unique=True)
        await db.sources.create_index([("kind", 1), ("status", 1)])
        await db.sources.create_index("country")
        await db.sources.create_index("next_sync_at")
        await db.source_syncs.create_index("source_id")
        await db.source_syncs.create_index("started_at")
    except Exception as e:
        logger.warning(f"sources index warning: {e}")
    # Wave 3 — external widgets cache (TTL index for auto-eviction)
    try:
        await db.widget_cache.create_index(
            [("provider", 1), ("cache_key", 1)], unique=True
        )
        await db.widget_cache.create_index("expires_at", expireAfterSeconds=0)
    except Exception as e:
        logger.warning(f"widget_cache index warning: {e}")
    # System Identity (FASE 1.2) - indices de la capa canonica de identidad.
    # Se invoca el metodo existente; no se declara ningun indice aqui.
    try:
        await ensure_system_identity_indexes(db)
    except Exception as e:
        logger.warning(f"system identity index warning: {e}")


async def seed_admin():
    admin_email = os.environ["ADMIN_EMAIL"].lower().strip()
    admin_password = secret("ADMIN_PASSWORD")
    admin_name = os.environ.get("ADMIN_NAME", "Admin")

    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        doc = {
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "name": admin_name,
            "role": "admin",
            "password_hash": hash_password(admin_password),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.users.insert_one(doc)
        logger.info(f"Admin seeded: {admin_email}")
        return

    # Refresh hash if the .env password changed
    if not verify_password(admin_password, existing.get("password_hash", "")):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password), "name": admin_name}},
        )
        logger.info(f"Admin password refreshed: {admin_email}")


async def seed_default_categories():
    """Idempotent taxonomy seed. New keys are inserted, existing ones untouched."""
    now = datetime.now(timezone.utc).isoformat()
    for cat in DEFAULT_CATEGORIES:
        existing = await db.categories.find_one({"key": cat["key"]}, {"_id": 0})
        if existing:
            continue
        doc = {
            "key": cat["key"],
            "label": cat["label"],
            "group": cat.get("group", "vertical"),
            "icon": cat.get("icon"),
            "color": cat.get("color"),
            "order": cat.get("order", 100),
            "active": True,
            "parent_key": cat.get("parent_key"),
            "created_at": now,
            "updated_at": now,
        }
        await db.categories.insert_one(doc)


@app.on_event("startup")
async def _startup():
    await ensure_indexes()
    await seed_admin()
    await seed_default_categories()
    # Initialize object storage lazily on first use — no crash if backend unavailable.
    try:
        from services.object_storage import get_storage
        s = get_storage()
        logger.info(f"Storage backend ready: {s.backend_name}")
        # Opt-in guard for production deployments: fail fast if local storage
        # is explicitly disallowed via env var and persistence is unverified.
        disallow = os.environ.get("DISALLOW_LOCAL_STORAGE_IN_PRODUCTION", "").strip()
        if disallow.lower() in ("1", "true", "yes"):
            from services.object_storage import enforce_production_storage

            try:
                enforce_production_storage(True)
            except Exception as e:
                # Raising here prevents the app from finishing startup.
                logger.error("Storage configuration guard failed: %s", e)
                raise
    except Exception as e:
        logger.warning(f"Storage backend init warning (non-fatal): {e}")
    logger.info("Punto Cero System API ready.")


@app.on_event("shutdown")
async def _shutdown():
    try:
        await growth_scheduler.stop()
    except Exception:
        pass
    mongo_client.close()
