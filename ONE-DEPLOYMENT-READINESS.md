# ONE-DEPLOYMENT-READINESS.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-2 (Deployment & Environment Readiness)  
**Alcance:** exclusivamente Punto Cero One. Sin commits ni cambios funcionales.

---

## 1. Arquitectura de despliegue

Arquitectura objetivo del ecosistema:

```
Usuario
   ↓
Punto Cero One (frontend SPA + API FastAPI)
   ↓
Universal Consumer Adapter
   ↓
Punto Cero System
   ↓
Verticales (Legal, Medical, Business, ...)
```

Despliegue actual de One (sin contenedores en el repositorio):
- **Frontend:** SPA React (CRA/craco) compilada a estáticos (`frontend/build`), servida por un servidor estático/CDN.
- **Backend:** proceso `uvicorn server:app` (FastAPI) sobre Python 3.11, escuchando `0.0.0.0:8000` (o puerto configurado).
- **Datos:** MongoDB (local/remoto) con DB `DB_NAME`.
- **Almacenamiento de archivos:** backend local por defecto (`Object storage backend: local`); guardia de producción opt-in.
- **Servicios auxiliares:** growth scheduler (APScheduler-like, intervalo 1800s), discovery seeder, realtime (WebSocket), notificaciones fanout.

No existe Dockerfile/Compose en el repositorio (solo en dependencias de node_modules). El despliegue es manual/proceso.

---

## 2. Ambientes

### 2.1 Desarrollo (local)

- Frontend: `npm start` (craco) en `http://localhost:3000`; `.env.local` sobrescribe `.env`.
- Backend: `uvicorn server:app --reload` en `http://127.0.0.1:8000`.
- Mongo: local (`mongodb://localhost:27017`, DB `punto_cero_local` o `test_database`).
- Configuración: `.env` (backend) + `.env.local` (frontend). CORS localhost.
- Uso: trabajo diario, debugging, pruebas manuales.

### 2.2 Testing (automatizado)

- Backend: `pytest` (serial `-n 0` recomendado por inestabilidad xdist) contra backend en ejecución.
- Frontend: `npm test -- --watchAll=false` (Jest/craco, CI).
- Variables: `REACT_APP_BACKEND_URL`, `MONGO_URL`, `DB_NAME` (inyectadas por entorno o `.env`).
- Uso: validación de regresiones antes de staging.

### 2.3 Staging (simulación cercana a producción)

- Frontend build (`npm run build`) servido estático.
- Backend `uvicorn` sin `--reload`, con `.env` de staging (secretos fuertes, CORS del dominio staging, PUBLIC_APP_URL staging).
- Mongo: instancia dedicada (no compartir con prod).
- Storage: preferir S3/objeto; activar guardia `DISALLOW_LOCAL_STORAGE_IN_PRODUCTION`.
- Uso: validación end-to-end, OAuth redirects, smoke tests.

### 2.4 Producción (operación real controlada)

- Frontend: build estático en CDN/dominio oficial (`www.puntocerosystem.com`).
- Backend: proceso gestionado (systemd/supervisor/container) con secretos fuera del repo.
- Mongo: producción (replica set recomendado).
- CORS restringido al dominio oficial; cookies `Secure`, `SameSite` adecuado.
- Uso: operación parcial controlada (sin migración de identidad real todavía).

Diferencias clave por ambiente: URLs, secretos, CORS, storage, Mongo, scheduler y OAuth redirect URIs.

---

## 3. Requisitos operacionales

### 3.1 Backend

- Python 3.11+.
- `pip install -r requirements.txt` (en venv).
- MongoDB accesible (local o remoto).
- Variables de entorno completas (ver `ONE-ENVIRONMENT-AUDIT.md`).
- Puerto 8000 (o configurado) libre.
- Acceso a servicios externos (RSS, OAuth, storage, email) según features.

### 3.2 Frontend

- Node.js 18+ (probado con v24 en validación).
- `npm install`.
- Variables `REACT_APP_BACKEND_URL`, `REACT_APP_AUTH_BACKEND_URL`, `REACT_APP_WORKSPACE_API`.
- Build: `npm run build` → `frontend/build`.
- Servidor estático para `build/`.

### 3.3 Infraestructura mínima para producción parcial

- Dominio + HTTPS (para cookies Secure y OAuth).
- MongoDB con backups.
- Proceso backend persistente + reinicio automático.
- Almacenamiento de objetos (S3 o equivalente) para media.
- Monitoreo/logs básicos.
- Variables/secretos gestionados fuera del repo.
---

## 4. Scripts y procesos

### 4.1 Backend — instalación y ejecución

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate   # Windows
pip install -r requirements.txt
cp .env.example .env   # completar valores
uvicorn server:app --host 0.0.0.0 --port 8000
```

Desarrollo con recarga:
```bash
uvicorn server:app --reload
```

Health check:
```bash
curl http://127.0.0.1:8000/api/health
# {"status":"ok","db":"connected"}
```

### 4.2 Frontend — build y ejecución

```bash
cd frontend
npm install
cp .env.example .env   # completar REACT_APP_BACKEND_URL / REACT_APP_AUTH_BACKEND_URL
npm start              # desarrollo
npm run build          # producción → build/
```

Servir build (ejemplo):
```bash
npx serve -s build
```

### 4.3 Validaciones

Backend:
```bash
cd backend
pytest -n 0          # recomendado (serial)
```

Frontend:
```bash
cd frontend
CI=true npm test -- --watchAll=false
```

Compilación backend:
```bash
cd backend
python -c "import compileall; print(compileall.compile_dir('.', force=True, quiet=1))"
```

### 4.4 Migraciones existentes

No hay migraciones de datos automáticas en el repositorio. Existen scripts de mantenimiento:
- `backend/scripts/dry_run_identity_migration.py`
- `backend/scripts/prepare_identity_audit_indexes.py`
- `backend/scripts/generate_workspace_contract.py`
- `backend/scripts/generate_workspace_projection.py`

Estos scripts son de auditoría/preparación, no migraciones de producción. No ejecutar sin revisión.

---

## 5. Base de datos e infraestructura

- Motor: MongoDB (Motor async en backend, PyMongo en tests).
- Variables: `MONGO_URL`, `DB_NAME`.
- Colecciones principales: users, profiles, feed posts, groups, follows, notifications, messaging, companies, jobs, events, content sources, categories, identity/system identity, workspace registry, etc.
- Índices: creados en startup (`ensure_indexes`, `ensure_system_identity_indexes`).
- Seeds: admin (`seed_admin`), categorías (`seed_default_categories`), discovery (`seed_public_entities`).
- Almacenamiento: local por defecto; S3/boto3 disponible en dependencias.
- Dependencias externas: RSS feeds, OAuth providers, email, object storage, Stripe (según features).

Requisitos mínimos producción parcial:
- Mongo con backups y acceso restringido.
- Secretos fuera del repo.
- Storage de objetos para media.
- Monitoreo de procesos y logs.

---

## 6. Revisión de bloqueadores ONE-1

### 6.1 Configuración no apta para producción

- **Corregir ahora (ONE-2):** documentar y alinear variables por ambiente; definir staging/prod; activar guardias (storage) en staging.
- **Dejar para fases posteriores:** rotación/secretos gestionados, OAuth productivo, integración System, migración de identidad.

### 6.2 Tests backend fallidos (60)

Clasificación:
- **Críticos:** fallos de identidad (`test_identity_core`) y acceso/política (`test_access_policy_*`) si afectan autorización.
- **Históricos/no bloqueantes:** growth/connectors, RSS externos, media, realtime, workspace placeholders.
- **No bloqueantes para deploy parcial:** fallos dependientes de datos externos/seeds.

No se corrigieron en esta fase (solo clasificados).

### 6.3 Inestabilidad xdist

- Causa probable: estado compartido entre tests (DB, admin, seeds) y paralelismo por worker.
- Impacto: crash interno de worker; resultados no confiables bajo `-n 2`.
- Prioridad: media/alta para CI; mitigación inmediata: ejecutar serial (`-n 0`).

---

## 7. Resultado esperado (ONE-2)

- ✅ Estrategia de despliegue definida.
- ✅ Ambientes documentados (dev/testing/staging/prod).
- ✅ Configuración auditada.
- ✅ Requisitos operacionales identificados.
- ✅ Bloqueadores clasificados.
- ✅ Sin migración arquitectónica.
- ✅ Sin cambios en otros proyectos.
- ✅ Sin ruptura funcional.

Notas: no se realizaron commits ni cambios funcionales. Los documentos son el entregable principal de ONE-2.

