# ONE-SYSTEM-INTEGRATION-READINESS.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-4 (System Integration Readiness)  
**Alcance:** exclusivamente Punto Cero One. Sin integración productiva ni cambios funcionales.

---

## 1. Resumen ejecutivo

One es hoy una aplicación autónoma con APIs internas, identidad local (duplicada), workspace con Core único = `punto-cero-legal`, y puentes (`coreLegalAdapter`, `workspaceBridge`, `accessBridge*`) que apuntan a Legal, no a un System Core externo. No existe conexión real con Punto Cero System. La preparación para integración consiste en definir responsabilidades, contratos futuros y una ruta de adaptación, manteniendo One como consumidor oficial del ecosistema.

No se realizó conexión real ni migración.

---

## 2. Arquitectura actual

```
Usuario
  ↓
Punto Cero One (Frontend SPA + API FastAPI)
  ↓ (interno)
Auth (JWT/Cookie) + Identity local + Workspace Registry (core = punto-cero-legal)
  ↓
Legal (Core operativo actual)
```

Puntos de integración actuales (internos):
- Auth/JWT y comunidad.
- Workspace/access bridge hacia Legal.
- Growth/RSS, email, object storage, OAuth providers.
- Frontend services hacia backend One (`REACT_APP_BACKEND_URL`) y workspace API (`REACT_APP_WORKSPACE_API` → Legal `:8001`).

---

## 3. Arquitectura objetivo

```
Usuario
   ↓
Punto Cero One
   ↓
One Consumer Adapter
   ↓
Universal Consumer Adapter
   ↓
Punto Cero System
   ↓
Core L1 (Legal/Medical/Business/...)
```

Principios:
- System gobierna identidad global, autorización, capabilities, contexto, contratos.
- One opera experiencia, comunidad, contenido, interacción, descubrimiento.

---

## 4. Responsabilidades

| Capacidad | Responsable actual | Responsable objetivo |
|---|---|---|
| Identidad global | One (local, duplicada) | System |
| Perfil usuario | One | One |
| Autenticación | One (JWT + cookie) | System |
| Autorización | One (policy_can/entitlements) | System |
| Comunidad | One | One |
| Capacidades | One (derivadas localmente) | System |
| Contexto | One (workspace/identity_core) | System |
| Contenido | One | One |

---

## 5. Auditoría de integración actual (clasificación)

### 5.1 APIs internas

- `/api/*` (auth, community auth, feed, discovery, content sources, groups, activities, follows, messaging, notifications, companies, jobs, events, profiles, workspace, access bridge, growth, search, admin platform, etc.) → 🟢 Compatible (consumidas por frontend One).

### 5.2 Servicios externos

- OAuth providers (Google/Emergent, LinkedIn, Microsoft, GitHub, Facebook) → 🟡 Requiere adaptación (identidad debe delegarse a System).
- Email (Emergent email relay) → 🟡 Requiere adaptación.
- RSS/growth connectors → 🟡 No bloqueante.
- Object storage (local/S3) → 🟡 Requiere adaptación para prod.

### 5.3 Dependencias entre proyectos

- Referencias a `punto-cero-legal` como Core operativo único → 🔴 Debe aislarse/remplazarse por System.
- `workspaceBridge` → Legal `:8001` → 🔴 Debe migrar a System → Legal.
- `coreLegalAdapter`/`coreLegalContext` → 🔴 Aislar mediante adapter.

### 5.4 Puntos de integración

- Access Bridge (intenciones de acceso) → 🟡 Preparado, pero en memoria; requiere contratos System.
- Identity Core / System Identity → 🟡 Preparado (proyección), no autoridad externa.
- Entitlements/Policy → 🔴 Deben centralizarse en System.
---

## 6. Contratos futuros (diseño, sin implementar)

### 6.1 Identity Contract

- Identificación del usuario: `entity_id` global (System).
- Referencia externa: mapping `source + external_id`.
- Estado: `activo` / `pendiente` / `suspendido`.
- Perfil básico: email, nombre, avatar (opcional).

### 6.2 Context Contract

- Workspace: espacios disponibles y recomendados.
- Sesión: tokens/cookies, expiración.
- Contexto permitido: tenant/organización, vertical activa.

### 6.3 Capability Contract

- Capacidades disponibles: `workspace.open.*`, etc.
- Permisos derivados de System (no roles).
- Estado del espacio (live/preview/declared/deprecated).

### 6.4 Consumer Contract

- One como consumidor oficial del ecosistema.
- Autenticación/autorización delegadas a System.
- One consume contratos vía Universal Consumer Adapter.
- One no duplica Core ni gobierna identidad.

---

## 7. Flujo futuro de integración

### 7.1 Usuario existente

```
Usuario
  ↓
One
  ↓
Validación System
  ↓
Contexto autorizado
  ↓
Experiencia One
```

### 7.2 Usuario nuevo

```
Registro
  ↓
System Identity
  ↓
One Profile
  ↓
Comunidad
```

Sin implementar en esta fase.

---

## 8. Evaluación de dependencias

Objetivo: evitar `One → Legal` directo y preparar `One → System → Legal`.

- Referencias a Legal: `CORE_OPERATIVO_UNICO = "punto-cero-legal"`, workspace registry, access bridge, coreLegalAdapter/Context, workspaceBridge.
- Servicios compartidos: auth, identity, entitlements, workspace.
- Modelos duplicados: User/roles, espacios, verticales.
- APIs internas: `/api/*` de One.

Acción futura: introducir System como intermediario y reemplazar referencias directas a Legal por contratos System.

---

## 9. Riesgos

- Acoplamiento a Legal impide evolución multi-vertical.
- Identidad duplicada dificulta unificación.
- Catálogos de espacios desincronizados (4 copias).
- OAuth/cookies configurados para dominios específicos.
- Tests dependen de entorno local.

---

## 10. Validaciones y archivos revisados

Archivos revisados:
- `backend/services/access_bridge.py`, `workspace_registry.py`, `entitlement_service.py`, `policy_can.py`, `system_identity.py`, `identity_core.py`, `identity_registry.py`
- `backend/routes/access_bridge_routes.py`, `workspace_routes.py`
- `frontend/src/services/coreLegalAdapter.js`, `workspaceBridge.js`, `coreServices.js`
- `frontend/src/system/*` (access bridges, coreLegalContext, sessionManager)
- `docs/architecture/*` (ONE-CORE-*, ONE-SYSTEM-BOUNDARY, WORKSPACE-*)

Validaciones técnicas (ONE-1/ONE-2): compilación backend 0 errores; build frontend OK; tests backend 940 passed/60 failed; frontend 349 passed. Sin cambios de código ni conexión real.

---

## 11. Notas de alcance

- No se conectó a System.
- No se migraron usuarios.
- No se cambió login.
- No se realizaron commits.
- Los documentos son el entregable principal de ONE-4.

