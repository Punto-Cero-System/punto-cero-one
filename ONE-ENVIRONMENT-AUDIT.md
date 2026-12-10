# ONE-ENVIRONMENT-AUDIT.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-2 (Deployment & Environment Readiness)  
**Alcance:** exclusivamente Punto Cero One. No se exponen secretos.

---

## 1. Estado general

- Backend carga `.env` desde `backend/.env` (`load_dotenv(ROOT_DIR / ".env")`).
- Frontend carga `.env` y `.env.local` (craco carga `.env.local` primero en dev).
- Git ignora `.env`, `.env.*` (excepto `.env.example`), `.venv`, `node_modules`, `build`.
- Configuración local actual mezcla valores de desarrollo y producción (ver riesgos).

Clasificación de ítems: 🟢 Correcto · 🟡 Requiere ajuste · 🔴 Bloqueante.

---

## 2. Variables de entorno — Backend

### 2.1 Definidas en `.env.example` / `.env`

| Variable | Uso | Estado |
|---|---|---|
| `MONGO_URL` | Conexión MongoDB | 🟡 local en dev; debe ser remoto/seguro en prod |
| `DB_NAME` | Nombre de base de datos | 🟢 definido |
| `JWT_SECRET` | Firma JWT | 🔴 valor dev (`local_dev_secret...`) no apto para prod |
| `JWT_ACCESS_TTL_HOURS` | TTL token de acceso | 🟢 default 8 |
| `ADMIN_EMAIL` | Seed admin | 🟡 credenciales dev conocidas; rotar en prod |
| `ADMIN_PASSWORD` | Seed admin | 🔴 valor dev conocido |
| `ADMIN_NAME` | Nombre admin | 🟢 |
| `CORS_ORIGINS` | Orígenes permitidos | 🟡 localhost en dev; debe ser dominio prod |
| `COOKIE_SECURE` | Cookie secure | 🟡 false en dev; true en prod |
| `COOKIE_SAMESITE` | SameSite cookie | 🟡 lax en dev; none/secure cross-site en prod |
| `PUBLIC_APP_URL` | URL pública (links, OAuth, reset) | 🔴 prod (`https://www.puntocerosystem.com`) mezclado con CORS localhost |

### 2.2 Descubiertas en código (adicionales)

| Variable | Uso | Default | Estado |
|---|---|---|---|
| `COMMUNITY_SESSION_TTL_DAYS` | TTL sesión comunidad | 7 | 🟢 |
| `PASSWORD_RESET_TTL_MINUTES` | TTL reset password | 60 | 🟢 |
| `EMAIL_VERIFY_TTL_HOURS` | TTL verificación email | 24 | 🟢 |
| `EMAIL_VERIFY_RESEND_COOLDOWN_S` | Cooldown reenvío | 60 | 🟢 |
| `OAUTH_STATE_TTL_MINUTES` | TTL estado OAuth | 10 | 🟢 |
| `DISALLOW_LOCAL_STORAGE_IN_PRODUCTION` | Guardia storage | (vacío) | 🟡 opt-in; activar en prod |
| `REACT_APP_BACKEND_URL` | Usado por tests para base URL | (vacío) | 🟡 depende de entorno |
| `REACT_APP_AUTH_BACKEND_URL` | (tests) | (vacío) | 🟡 |
| `REACT_APP_WORKSPACE_API` | (tests/frontend) | localhost:8001 | 🟡 |

Otras variables pueden existir en servicios (storage, email, OAuth, Stripe). Revisar `services/object_storage.py`, `services/email.py`, `routes/community_auth_routes.py` para claves específicas antes de producción.

---

## 3. Variables de entorno — Frontend

| Variable | Uso | Archivo | Estado |
|---|---|---|---|
| `REACT_APP_BACKEND_URL` | API principal (comunidad/feed/etc.) | `.env` (prod) / `.env.local` (dev) | 🔴 inconsistente entre archivos |
| `REACT_APP_AUTH_BACKEND_URL` | API de autenticación | `.env` (prod) / `.env.local` (dev) | 🔴 inconsistente |
| `REACT_APP_WORKSPACE_API` | Puente workspace (Legal `:8001`) | `.env.local` solo | 🟡 no definido en `.env` (prod) |
| `NODE_ENV` | Modo craco | automático | 🟢 |
| `ENABLE_HEALTH_CHECK` | Health check webpack plugin | (vacío) | 🟢 opcional |

Observación: `.env` apunta a producción (`https://www.puntocerosystem.com`), mientras `.env.local` sobrescribe a localhost. En builds de CI/producción debe garantizarse que `.env.local` no se incluya o que las variables se inyecten explícitamente.

---

## 4. Servicios y dependencias

| Servicio | Requerido | Estado |
|---|---|---|
| MongoDB | Sí | 🟢 disponible local; prod requiere instancia dedicada |
| Backend FastAPI (uvicorn) | Sí | 🟢 ejecutable |
| Frontend build estático | Sí | 🟢 build exitoso |
| Object storage (local/S3) | Parcial | 🟡 local por defecto |
| Growth scheduler | Opcional | 🟡 ejecuta en startup; depende de red externa |
| Realtime/WebSocket | Opcional | 🟢 integrado |
| Email/OAuth | Parcial | 🟡 depende de configuración externa |
| Cron (system_deps) | Opcional | 🟢 declarado en `.emergent` |

---

## 5. Estado actual de configuración

- Backend `.env` presente con valores de desarrollo (secretos débiles, CORS localhost).
- Frontend `.env` y `.env.local` presentes; `.env.local` sobrescribe a localhost.
- `PUBLIC_APP_URL` configurado a dominio de producción mientras el resto es dev → **inconsistencia crítica**.
- `ADMIN_PASSWORD` conocido/dev → no apto para producción.
- Storage local por defecto; guardia de producción opt-in.

---

## 6. Riesgos

1. 🔴 Secretos débiles/valores dev en `.env` (JWT_SECRET, ADMIN_PASSWORD).
2. 🔴 Mezcla dev/prod (`PUBLIC_APP_URL` prod + `CORS_ORIGINS` localhost) → OAuth/cookies/links rotos.
3. 🔴 Inconsistencia frontend `.env`/`.env.local` → builds incorrectos.
4. 🟡 Storage local en producción → pérdida de archivos en redeploys.
5. 🟡 OAuth redirect URIs deben coincidir exactamente con `PUBLIC_APP_URL`.
6. 🟡 Growth scheduler depende de RSS externos (fallos 404) → ruido, no bloqueante.
7. 🟡 Tests dependen de `REACT_APP_BACKEND_URL` y Mongo; sin inyección consistente → fallos ambientales.

---

## 7. Acciones recomendadas (sin cambios funcionales)

- Crear `.env.staging`/`.env.production` (o usar gestor de secretos) con valores fuertes.
- Alinear `PUBLIC_APP_URL`, `CORS_ORIGINS`, `COOKIE_SECURE`, `COOKIE_SAMESITE` por ambiente.
- Definir `REACT_APP_WORKSPACE_API` para producción (o deshabilitar puente).
- Activar `DISALLOW_LOCAL_STORAGE_IN_PRODUCTION=true` en staging/prod con S3 configurado.
- Rotar `JWT_SECRET` y `ADMIN_PASSWORD` fuera del repo.
- Estandarizar inyección de variables en CI (no depender de `.env.local`).
- Mantener `.env.example` actualizado con todas las variables descubiertas.

---

## 8. Notas de alcance

- No se expusieron secretos en este documento.
- No se modificó código ni configuración.
- No se realizaron commits.
- Validaciones de ONE-2 reutilizan las de ONE-1 (compilación, build, tests).
