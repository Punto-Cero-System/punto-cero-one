# ONE-IDENTITY-GOVERNANCE-AUDIT.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-3 (Identity & User Governance Readiness)  
**Alcance:** exclusivamente Punto Cero One. Sin migración ni cambios funcionales.

---

## 1. Resumen ejecutivo

La identidad en One es **híbrida y duplicada**: coexisten un sistema de administración basado en JWT (`auth.py`, `users`), un sistema comunitario basado en cookies/sesiones (`community_auth`, `users` compartida), y una capa canónica de identidad System (`system_identity`, `identity_core`, `identity_registry`) que hoy solo proyecta/deriva sin ser autoridad externa. La autorización se deriva de verticales/organizaciones/entitlements, no del rol. La futura integración con System debe convertir System en autoridad de identidad/autorización, conservando en One la experiencia/comunidad/contenido.

No se migraron usuarios ni se modificó código.

---

## 2. Modelo de identidad actual

### 2.1 Usuarios

- Colección `users` compartida por ambos flujos (admin JWT y comunidad).
- Campos base: `id` (UUID), `email`, `name`, `role`, `password_hash`, `created_at`, `must_change_password`.
- Roles (vocabulario técnico, no acceso a workspace): `member`, `admin` (alias legacy de `admin_system`), `investor`, `org_admin`, `agent`, `admin_system` (`models.UserRole`).
- `normalize_role()` mapea `admin` → `admin_system` (alias de lectura, no activado aún).
- Perfiles/comunidad: rutas `profile_*`, `profile_media`, public profiles; contenido asociado a usuario.
- Estados de usuario: `activo` / `pendiente` / `suspendido` (D1), usados para cortar acceso a espacios.
- Organizaciones/verticales: derivados en `identity_core` (no persistidos; calculados).

### 2.2 Autenticación

Dos flujos paralelos sobre la misma colección `users`:

1. **JWT administrativo** (`auth.py`, `auth_routes.py`):
   - Login email/password (admin).
   - Token Bearer HS256, TTL `JWT_ACCESS_TTL_HOURS` (8h).
   - `get_current_user` (Authorization Bearer) + `require_admin` (role == "admin").
   - Seeding de admin en startup.

2. **Comunidad (cookie session)** (`community_auth.py`, `community_auth_routes.py`):
   - Registro/login email/password y OAuth social (Google/Emergent, LinkedIn, Microsoft, GitHub, Facebook).
   - Sesión cookie httpOnly (`session_token`), TTL `COMMUNITY_SESSION_TTL_DAYS` (7d).
   - Recuperación de contraseña, verificación de email, OAuth state.
   - Proveedores registrados en `ProviderRegistry`.

Ambos flujos crean/actualizan documentos en `users` con el mismo `id` namespace.

### 2.3 Sesiones y tokens

- JWT: `sub`, `email`, `role`, `type=access`, `iat`, `exp`.
- Cookie: `session_token` (prefijo `cs_`), expiración en DB.
- No hay refresh token; JWT expira en 8h.
- Tokens de recuperación/verificación en Mongo con TTL.

### 2.4 Identidad canónica (System)

- `system_identity.py`: modelo `entity_id` (`pc_usr_<ULID>`), colección `system_identities`, linking `(source, external_id)`.
- `identity_registry.py`: catálogo de sistemas (tokens) y ciclo de vida (alta/activación/suspensión/etc.).
- Fuentes históricas: `community` y `workspace` (compatibilidad), owner token actual según registry.
- `project_user_identity()` proyecta `users.id` → `system_identities` (idempotente, no muta users).
- `identity_core.resolve_identity()` resuelve identidad unificada de solo lectura a partir de JWT + comunidad, detectando conflictos (409).

### 2.5 Autorización

- `entitlement_service.get_entitlements()`: deriva `workspace.open.<space>` desde verticales, organizaciones y estado; **el rol no concede acceso** (D2).
- `policy_can.can(subject, action, context)`: fail-closed; valida status, entity_id canónico, acción conocida, espacio del Core único, entitlement, estado del espacio.
- `access_bridge`: crea intenciones de acceso (códigos temporales en memoria) hacia Core Legal; valida con `can()`.
- `build_subject()`: sujeto canónico (id, entitlements, status, role informativo).
---

## 3. Componentes de identidad

### 3.1 Backend

- `models.py`: `UserPublic`, `UserRole`, `normalize_role`, `ROLE_ALIASES`.
- `auth.py`: hashing bcrypt, JWT encode/decode, dependencias.
- `services/community_auth.py`: providers OAuth, sesiones.
- `services/system_identity.py`: entity_id, colección, proyección.
- `services/identity_core.py`: resolución de identidad, verticales, workspaces.
- `services/identity_registry.py`: catálogo de sistemas.
- `services/identity_audit.py`: auditoría de identidad.
- `services/policy_can.py`, `entitlement_service.py`, `access_bridge.py`, `workspace_registry.py`.

### 3.2 Frontend

- `contexts/AuthContext.jsx`: JWT admin (token `pcl_token`, `pcl_user`), `AUTH_API`/`API`.
- `contexts/CommunityAuthContext.jsx`: sesión comunidad.
- `contexts/WorkspaceContext.jsx`: contexto de espacios.
- `system/accessContext.js`, `accessBridgeClient.js`, `accessBridgeEntry.js`, `sessionManager.js`, `systemEntryRules.js`, `systemIdentities.js`.
- `services/authService.js`, `coreLegalAdapter.js`, `workspaceBridge.js`.

### 3.3 Rutas relevantes

- `auth_routes.py`, `community_auth_routes.py`, `access_bridge_routes.py`, `workspace_routes.py`, `profile_routes.py`, `admin_platform_routes.py`.

---

## 4. Duplicaciones identificadas

| Elemento | Duplicación | Clasificación |
|---|---|---|
| Autenticación | JWT admin + cookie comunidad sobre misma `users` | 🟡 Preparar migración futura |
| Identidad | `users.id` + `system_identities.entity_id` + `identity_core` | 🟡/🔴 (entity_id debe ser System) |
| Roles | Vocabulario en `models.UserRole` + estado en users | 🟡 mantener vocabulario en One, autoridad futura System |
| Autorización | `policy_can` + `entitlement_service` + `access_bridge` (local) | 🔴 debe centralizarse en System |
| Catálogos de espacios | 4 copias (workspace_registry, identity_core, 2 frontend) | 🔴 consolidar en System/registry |
| Proveedores OAuth | Definidos en One (`community_auth`) | 🟡 mantener UX en One, identidad en System |
| Sesiones | JWT + cookie paralelas | 🟡 unificar vía System en futuro |

---

## 5. Responsabilidades propuestas

### 5.1 System (futuro)

- Identidad global (`entity_id`).
- Autenticación universal y sesiones.
- Autorización global (capabilities/entitlements).
- Gobernanza de roles/estados.
- Contexto de tenant/organización.

### 5.2 One (conservar)

- Perfil comunitario, preferencias.
- Contenido, feed, grupos, mensajería.
- Descubrimiento, entrada comercial.
- Adaptación de identidad (consumer adapter).
- UX de login/registro (consumiendo contratos System).

---

## 6. Matriz de riesgos de transición

| Área | Estado actual | Riesgo | Acción futura |
|---|---|---|---|
| Usuarios | `users` compartida por dos flujos | Conflicto de identidad dual | Proyectar a System entity_id (ya parcial) |
| Login | JWT + cookie paralelos | Sesiones inconsistentes | Unificar vía System |
| Roles | Vocabulario local, alias no activado | Deuda de alias `admin` | Activar normalización gradualmente |
| Permisos | Derivados localmente | Desalineación con System | Consumir capabilities de System |
| Datos | Identidad duplicada en `system_identities` | Migración compleja | Mantener proyección idempotente |
| Legal | Workspace acoplado a `punto-cero-legal` | Core implícito | Reemplazar por contratos System |

---

## 7. Federación futura (diseño, sin implementar)

Flujo objetivo:

```
Usuario
   ↓
System Identity
   ↓
One Consumer Adapter
   ↓
One Experience Layer
```

Información que One necesitaría recibir de System:
- `entity_id` (identidad global).
- Estado del usuario (activo/pendiente/suspendido).
- Capabilities/entitlements (`workspace.open.*`, otros).
- Organizaciones/tenant.
- Perfil básico (email, nombre, avatar) opcional.

Información que One enviaría a System:
- Eventos de uso/experiencia (no identidad).
- Solicitudes de acceso a verticales (intenciones).
- Actualizaciones de perfil comunitario (si se comparten).

Contratos necesarios:
- Token exchange (System → One) y validación.
- Endpoint de introspección/usuario actual.
- Catálogo de capabilities/entitlements.
- Webhooks/eventos de cambios de identidad/estado.

---

## 8. Validaciones y archivos revisados

Archivos revisados:
- `backend/models.py`, `backend/auth.py`
- `backend/services/system_identity.py`, `identity_core.py`, `identity_registry.py`, `identity_audit.py`
- `backend/services/community_auth.py`, `access_bridge.py`, `policy_can.py`, `entitlement_service.py`, `workspace_registry.py`
- `backend/routes/auth_routes.py`, `community_auth_routes.py`, `access_bridge_routes.py`, `workspace_routes.py`
- `frontend/src/contexts/AuthContext.jsx`, `CommunityAuthContext.jsx`, `WorkspaceContext.jsx`
- `frontend/src/system/*` (access bridges, session manager, entry rules)

Validaciones técnicas (ONE-1/ONE-2): compilación backend 0 errores; build frontend exitoso; tests backend 940 passed/60 failed; frontend 349 passed. Sin cambios de código.

---

## 9. Notas de alcance

- No se migraron usuarios ni se eliminaron tablas.
- No se cambió autenticación definitiva.
- No se integró productivamente con System.
- No se realizaron commits.

