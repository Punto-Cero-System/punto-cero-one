# ONE-SYSTEM-INTEGRATION-MATRIX.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-4 (System Integration Readiness)

---

## Matriz de integración One ↔ System

| Componente | Estado actual | Dependencia | Acción futura |
|---|---|---|---|
| Identidad (users) | Local, duplicada (JWT + cookie) | Mongo `users` | Delegar a System; mantener proyección idempotente |
| system_identity (entity_id) | Local, proyección | Mongo `system_identities` | Convertir a consumidor de System |
| identity_core (resolve_identity) | Local, solo lectura | JWT + cookie | Consumir identidad System |
| identity_registry (catálogo sistemas) | Local, en memoria | Ninguna | Reemplazar por registro System |
| Autenticación (auth_routes) | Local JWT admin | Mongo users | Delegar a System |
| Comunidad auth (community_auth_routes) | Local cookie + OAuth | Mongo users, providers | Delegar a System, mantener UX |
| Autorización (policy_can) | Local, fail-closed | workspace_registry, entity_id | Consumir capabilities System |
| Entitlements (entitlement_service) | Local, derivados | verticales/orgs | Consumir capabilities System |
| Access Bridge | Local, en memoria | Legal core | Conectar a System → Legal |
| Workspace Registry | Local, core = punto-cero-legal | Ninguna | Reemplazar por catálogo System |
| coreLegalAdapter / coreLegalContext | Frontend → Legal | Legal `:8001` | Migrar a System adapter |
| workspaceBridge | Frontend → Legal API | Legal `:8001` | Migrar a System adapter |
| Frontend AuthContext | Local JWT | Backend One | Consumir System token |
| CommunityAuthContext | Local cookie | Backend One | Consumir System session |
| WorkspaceContext | Local | Backend One | Consumir System context |
| APIs internas `/api/*` | Compatibles | Frontend One | Mantener como fachada |
| Growth/RSS | Local, externos | Red externa | Mantener, no bloqueante |
| Email | Relay Emergent | Servicio externo | Adaptar a System si aplica |
| Object storage | Local/S3 | FS/S3 | Activar S3 en prod |
| OAuth providers | Configurados en One | Proveedores externos | Delegar identidad a System |

---

## Clasificación

- 🟢 Compatible con System (mantener como fachada/consumidor).
- 🟡 Requiere adaptación (contratos, configuración).
- 🔴 Debe aislarse o eliminarse (acoplamiento directo a Legal/Core local).

---

## Acciones futuras (sin implementar)

1. Introducir One Consumer Adapter que hable con System.
2. Reemplazar referencias directas a Legal por System → Legal.
3. Delegar identidad/autorización a System.
4. Unificar catálogos de espacios.
5. Mantener One como experiencia/comunidad/contenido.

---

## Notas de alcance

- Sin conexión real con System.
- Sin migración de usuarios.
- Sin cambios externos.
- Sin commits.
- Entregable principal de ONE-4 (junto con ONE-SYSTEM-INTEGRATION-READINESS.md).
