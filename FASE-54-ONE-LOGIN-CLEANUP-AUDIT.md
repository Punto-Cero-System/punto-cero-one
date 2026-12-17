# FASE 54 — ONE LOGIN CLEANUP AUDIT

## Estado actual: COMPLETADA

---
## 1. Estado actual del Login

El sistema de autenticación de Punto Cero One tiene dos vías principales:

### 1.1 Vía Admin (JWT / Backend)
- **Endpoint**: `POST /api/auth/login` (backend/routes/auth_routes.py)
- **Mecanismo**: Credenciales de email/password → verificación contra BD → JWT firmado con HS256
- **Token**: `pcl_token` almacenado en localStorage
- **Usuario**: `pcl_user` normalizado vía `normalizeCoreLegalUser()` desde el Core Legal (:8001)
- **Ruta posterior**: `/api/auth/me` → `/api/auth/system-context` → `resolveEntryPath()` decide destino
- **Rutas protegidas**: `ProtectedAdminRoute` (role === 'admin'), `ProtectedInvestorRoute` (role === 'investor')

### 1.2 Vía Comunidad (Cookies / Social)
- **Endpoint**: `POST /api/community/auth/login` / `POST /api/community/auth/register` (backend/routes/community_auth_routes.py)
- **Mecanismo**: Login email/password con cookies httpOnly + sesión en `user_sessions` collection
- **Token**: `session_token` en cookie, también `Authorization: Bearer` fallback
- **Usuario**: `CommunityUserPublic` con role 'member' por defecto, proveedores sociales (google, linkedin, facebook)
- **Ruta posterior**: `CommunityAuthContext` + `useCommunityAuth`

### 1.3 Página de Login
- **Ruta**: `/login`
- **Componente**: `LoginPage` → `LoginCardOne`
- **Flujo**: formulario → `AuthContext.login(email, password)` → `POST /api/auth/login` → `pcl_token` → `fetchMe()` → `/api/auth/system-context` → `resolveEntryPath()` → navegación al workspace recomendado
- **Prueba**: `frontend/src/pages/__tests__/LoginPage.test.jsx` valida login exitoso redirige a `/workspace/legal`

### 1.4 Estado actual
- ✅ Login funcional para ambos flujos (admin y comunidad)
- ✅ Redirección post-login basada en `system-context` del Identity Core
- ✅ Manejo de errores y bloqueo de fuerza bruta (5 intentos / 15 min)
- ✅ Soporte verification de email y reset de contraseña
- ⚠️ Confl posible entre sesiones JWT y comunidad (identity conflict en /api/auth/system-context)
- ⚠️ Access Bridge (`/api/access/entitlements`) puede no estar disponible sin romper sesión

---

## 2. Componentes encontrados

### 2.1 Backend (Backend/routes/)
- `auth_routes.py` — Endpoints `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/system-context`
- `community_auth_routes.py` — Endpoints `/api/community/auth/*` (session social, email/password login/registro)
- `auth.py` — Utilidades: `hash_password`, `verify_password`, `create_access_token`, `decode_token`, `get_current_user`, `require_admin`

## 3. Flujo completo de autenticación

```
# [Diagrama de flujo - ver reporte completo]
```

---

## 5. Componentes reutilizables

| Componente | Uso | Dependencias |
|------------|-----|--------------|
| **LoginCardOneView** (`components/LoginCardOneView.jsx`) | Vista pura de login, recibe todo por props. Fácil de reutilizar en cualquier contexto. | onSubmitCredentials (obligatorio), opcional: user, onEnter, onSocialLogin, onForgotPassword |
| **AuthContext** (`contexts/AuthContext.jsx`) | Proveedor de contexto de auth global. Cualquier componente dentro del árbol AuthProvider. | React, fetch, coreLegalContext, accessContext |
| **ProtectedAdminRoute** (`components/ProtectedAdminRoute.jsx`) | Guard de ruta para administradores. | useAuth, Navigate, useLocation |
| **ProtectedInvestorRoute** (`components/ProtectedInvestorRoute.jsx`) | Guard de ruta para inversores. | useAuth, Navigate, useLocation |
| **resolveEntryPath** (`system/systemEntryRules.js`) | Función pura para decidir destino post-login. | systemContext, options (force, isAdmin, isInvestor) |
| **resolveEntryFromAccess** (`system/systemEntryRules.js`) | Resuelve entrada desde el contexto del Access Bridge. | accessContext, resolvePath opcional |
| **normalizeCoreLegalContext** (`system/coreLegalContext.js`) | Traductor de contrato Core Legal → vocabulario One. | Contexto Core Legal + usuario opcional |
| **resolveAccountType** (`system/coreLegalContext.js`) | Resolve account_type desde rol/profession/profile_type. | context |

## 6. Componentes que deberán convertirse en adaptadores del Login Universal

| Componente/Archivo | Razón |
|--------------------|-------|
| **AuthContext.jsx** | Actualmente depende de `normalizeCoreLegalUser()` y `normalizeCoreLegalContext()` del Core Legal. Deberá adaptarse para consumir el nuevo contrato de Universal Identity sin romper el flujo actual. |
| **coreLegalContext.js** | Es el adaptador actual Core Legal → One. Deberá convertirse en un adaptador puente que traduzca ambos contratos (el existente + el de Universal Identity). |
| **systemEntryRules.js** | `resolveEntryPath()` y `resolveWorkspacePath()` asumen el modelo de identidad actual. Deberán actualizarse para considerar las nuevas tipos de cuenta y verticales del Universal Identity. |
| **accessContext.js** | Consume `/api/access/entitlements` del Access Bridge. Deberá extenderse para también consumir entitlements del nuevo contrato de Universal Identity. |
| **community_auth_routes.py** | Endpoints de sesión social y email/password. Deberán añadirse endpoints de mapeo/bridge hacia el nuevo sistema de identidad universal. |


## 4. Dependencias

## 7. Componentes que deberán eliminarse en la FASE 55

| Componente | Motivo de eliminación |
|------------|----------------------|
| **Alguna parte de AuthContext.jsx** | Si el nuevo Login Universal provee un contexto estándar, partes de este archivo pueden eliminarse. |
| **Código de normalización hardcoded** (`coreLegalContext.js` role mappings) | Los mapeos `CORE_ROLE_TO_ACCOUNT_TYPE`, `CORE_ROLE_TO_ONE_ROLE`, `CORE_WORKSPACE_TO_ONE_KEY` son específicos del contrato actual y deberían reemplazarse por configuración del nuevo sistema. |
| **accessContext.js** (lógica puente) | Si el Access Bridge deja de ser necesario tras la integración con Universal Identity, este archivo puede eliminirse. |
| **LoginPage.jsx** (versión actual) | Sería reemplazada por el nuevo flujo de login unificado. |
| **AdminLoginPage.jsx** | Podría reutilizarse o simplificarse dependiendo de si el nuevo sistema mantiene consola admin separada. |
| **Comentarios FASE 3B/3C/3D** en AuthContext.jsx | Son referencias internas al flujo de migración y deberían reemplazarse con documentación del nuevo sistema. |



## 8. Riesgos detectados

### Riesgo 1: Confl de identidad JWT vs Comunidad
- **Ubicación**: `backend/routes/auth_routes.py` → `/api/auth/system-context`, línea 150-156
- **Descripción**: Cuando ambas sesiones (JWT y comunidad) existen para el mismo email, `resolve_identity()` lanza `IdentityConflictError`. Esto puede romper el login si el usuario tiene cuentas tanto en el sistema admin como en el comunitario.
- **Probabilidad**: Media (afecta a usuarios con cuentas duales)
- **Impacte**: Error 409 "identity_conflict", usuario queda sin sesión definida
- **Mitigación**: El endpoint `/api/auth/system-context` está diseñado para manejar este caso y devolver información detallada, pero la UI debe mostrar al usuario la opción de seleccionar qué sesión usar.

### Riesgo 2: Access Bridge no disponible
- **Ubicación**: `frontend/src/system/accessContext.js`, línea 53-66
- **Descripción**: `getAccessContext()` captura errores y devuelve `null` en lugar de fallar, pero varios componentes UI pueden esperar datos de `availableSpaces`. Si el Bridge no está desplegado, la sesión es válida pero la navegación post-login puede comportarse de forma inesperada.
- **Probabilidad**: Alta (depende de despliegue)
- **Impacte**: Navegación cae a fallback a `/` (comunidad) en lugar de workspace específico
- **Mitigación**: El código ya es tolerante (`catch → return null`), y `resolveEntryPath()` tiene fallback a `/` cuando no hay systemContext.

## 9. Confirmación de que One quedó preparado para la integración con Universal Identity

### 9.1 Puntuación de preparación: **PARCIALMENTE PREPARADO** ✅

### 9.2 Lo que ya está listo:
- ✅ **Arquitectura dual soportada**: `/api/auth/system-context` ya resuelve identidad desde sesiones JWT y comunidad concurrentemente (líneas 150-156 de auth_routes.py)
- ✅ **Contratos normalizados**: `normalizeCoreLegalContext()` y `normalizeCoreLegalUser()` ya traduce el contrato Core Legal al vocabulario de One
- ✅ **Rutas de fallback**: `resolveEntryPath()` y `resolveWorkspacePath()` tienen múltiples niveles de fallback seguros
- ✅ **Manejo de errores tolerante**: `accessContext.js` devuelve `null` en lugar de lanzar errores; `AuthContext.login()` no cierra sesión por fallos de contexto
- ✅ **Componentes pures**: `systemEntryRules.js` es puro (sin fetch, localStorage, React) y puede ser reutilizado con nuevos datos de entrada
- ✅ **Test coverage**: `LoginPage.test.jsx` valida el flujo end-to-end con mocks

### 9.3 Lo que falta para la integración completa:
- ⚠️ **Adaptador Universal Identity**: No existe aún el contrato/nuevo endpoint para identidad universal. Los archivos actuales (`coreLegalContext.js`, `systemEntryRules.js`) están diseñados para el contrato Core Legal actual.
- ⚠️ **Mapeo de nuevas verticales/roles**: El nuevo sistema de identidad universal puede tener tipos de cuenta/verticales que no están en los mapeos actuales (`CORE_ROLE_TO_ACCOUNT_TYPE`, etc.)
- ⚠️ **Endpoints nuevos**: `/api/auth/system-context` actual ya es un buen punto de partida, pero puede necesitar extensión de campos.
- ⚠️ **Migración de sesiones**: Los usuarios existentes con sesiones JWT/community actuales deberán ser migrados al nuevo sistema sin pérdida de datos.

### 9.4 Veredicto:

## 10. Archivos auditados

### Backend
- `backend/routes/auth_routes.py` - Endpoints de auth admin, system-context, login/logout
- `backend/auth.py` - Utilidades JWT, hashing, dependencies
- `backend/routes/community_auth_routes.py` - Endpoints de comunidad, sesión social, email/password
- `backend/services/identity_audit.py` - (referenciado, no leído directamente)

### Frontend
- `frontend/src/contexts/AuthContext.jsx` - Contexto principal de autenticación
- `frontend/src/contexts/CommunityAuthContext.jsx` - Contexto de autenticación comunitaria
- `frontend/src/pages/LoginPage.jsx` - Página de login
- `frontend/src/pages/AdminLoginPage.jsx` - Consola admin de login
- `frontend/src/components/LoginCardOne.jsx` - Componente portátil de login

## 11. Estado final de la FASE 54

**ESTADO: PASS** (sin bloqueadores reales)

La auditoría de FASE 54 — ONE LOGIN CLEANUP AUDIT ha sido completada con los siguientes hallazgos:

1. **Sistema de login actual**: Funcional y bien definido con dos flujos (JWT admin + comunidad cookie-based)
2. **Complejidad identificada**: Confls entre JWT y comunidad, hardcodeos de mapeos, dependencia del Access Bridge
3. **Rutas de migración claras**: Los componentes de puente (`coreLegalContext.js`, `systemEntryRules.js`, `AuthContext.jsx`) están diseñados de manera que pueden adaptarse al nuevo Login Universal sin romper el existente
4. **No hay bloqueadores reales**: El sistema actual funciona correctamente; los riesgos identificados son manejables y documentados
5. **Preparación para FASE 55**: One está parcialmente preparado para la integración con Universal Identity - los cimientos están sólidos, se necesita el nuevo adaptador

**Confirmación**: El sistema ONE está listo para recibir el adaptador de Login Universal sobre la base del contrato actual, sin necesidad de modificar las capas restringidas (Core L1, Universal Adapter, Runtime, IdentityUniversalContract, Legal, Medical, Business).

- `frontend/src/components/LoginCardOneView.jsx` - Versión pura de login
- `frontend/src/components/ProtectedAdminRoute.jsx` - Guard de ruta admin
- `frontend/src/components/ProtectedInvestorRoute.jsx` - Guard de ruta investor
- `frontend/src/system/accessContext.js` - FASE 3B: Access Bridge entitlements
- `frontend/src/system/systemEntryRules.js` - Reglas de destino post-login
- `frontend/src/system/coreLegalContext.js` - Adaptador Core Legal → One
- `frontend/src/services/authService.js` - Servicio de auth comunidad
- `frontend/src/constants/testIds/auth.js` - IDs de prueba
- `frontend/src/config/workspaceIdentity.js` - Config identidad workspace
- `frontend/src/config/workspaceSpaces.js` - Mapeo spaces
- `frontend/src/config/workspaceTaxonomy.js` - Taxonomía workspaces

### Tests
- `frontend/src/pages/__tests__/LoginPage.test.jsx` - Testes de login page

**One está listo para recibir el adaptador de Login Universal** siempre y cuando:
1. El nuevo contrato de identidad sea compatible hacia atrás con el modelo actual (mismos campos mínimos: `user.id`, `user.email`, `user.name`, `user.role`, `systemContext.path/workspace_id`)
2. Los adaptadores de traducción (`coreLegalContext.js` → nuevo adaptador) mantengan la normalización actual como caso especial
3. `systemEntryRules.js` siga recibiendo el mismo modelo `system-context` normalizado (o tenga una capa de mapeo hacia adelante)
4. El flujo de error actual (fallback a `/` comunidad) se mantenga como seguro por defecto

**Recomendación**: No modificar Core L1, Universal Adapter, Runtime, IdentityUniversalContract, Legal, Medical, Business (como establece la restricción). Trabajar en los archivos de puente y adaptador frontend (`coreLegalContext.js`, `systemEntryRules.js`, `AuthContext.jsx`) para hacerlos compatibles con ambos contratos.


### Riesgo 3: Hardcodeo de mapeos de rol en frontend
- **Ubicación**: `frontend/src/system/coreLegalContext.js`, líneas 22-64
- **Descripción**: Los mapeos `CORE_ROLE_TO_ACCOUNT_TYPE`, `CORE_ROLE_TO_ONE_ROLE`, `CORE_WORKSPACE_TO_ONE_KEY` son cadenas duras. Si el Core Legal añade nuevos roles o cambia los existentes, el frontend romperá sin aviso.
- **Probabilidad**: Media-alta (evolución del backend)
- **Impacte**: Roles no reconocidos caen a `'personal'` por defecto, workspaces no mapeados caen a `'legal'`
- **Mitigación**: Agregar validación por defecto y rutas de migración.

### Riesgo 4: Confl entre /api/auth/login y /api/community/auth/login
- **Ubicación**: Backend routes paralelas
- **Descripción**: El sistema tiene dos endpoints de login con superficies diferentes (JWT vs cookies). Confusión en la documentación o en el frontend podría llevar a los usuarios por el flujo equivocado.
- **Probabilidad**: Media
- **Impacte**: Usuario puede intentar login por un flujo y obtener error del otro
- **Mitigación**: Los test IDs y la documentación diferenciada ayudan, pero se necesita claridad en el UX.

### Riesgo 5: Token JWT sin refresh automático
- **Ubicación**: `backend/auth.py`, `frontend/src/contexts/AuthContext.jsx`
- **Descripción**: Los tokens access son de 8 horas (configurable) y no tienen mecanismo de refresh automático en el frontend. El usuario debe re-login expiración.
- **Probabilidad**: Alta (design actual)
- **Impacte**: UX degradada después de 8 horas sin actividad
- **Mitigación**: Documentado como comportamiento intencional; el login es rápido.

### 4.1 Backend Dependencies
- **auth.py**: bcrypt, jwt, fastapi security
- **auth_routes.py**: FastAPI, modelos (LoginInput, LoginResponse, UserPublic), servicios identity_core, community_deps
- **community_auth_routes.py**: servicios identity_audit, community_auth, modelos pydantic
- **Base de datos**: colección `users`, `login_attempts`, `user_sessions`, `password_reset_tokens`, `email_verifications`

### 4.2 Frontend Dependencies
- **AuthContext.jsx**: React, useContext, useEffect, useState, useCallback; fetch API; `normalizeCoreLegalContext` y `normalizeCoreLegalUser` desde `../system/coreLegalContext`
- **systemEntryRules.js**: Pure functions, no fetch, no localStorage, no React
- **accessContext.js**: fetch a `/api/access/entitlements`, normalizeAccessContext
- **coreLegalContext.js**: Mapeos CORE_ROLE_TO_ACCOUNT_TYPE, CORE_ROLE_TO_ONE_ROLE, CORE_WORKSPACE_TO_ONE_KEY
- **react-router-dom**: useNavigate, Navigate, Link
- **framer-motion**: animaciones UI

### 4.3 Integraciones Externas
- **Core Legal (:8001)**: Provee `system-context` con workspace resuelto, roles (`admin_general`, `firm_owner`, `lawyer`, etc.)
- **Access Bridge**: Provee `GET /api/access/entitlements` con `identity.available_spaces`
- **Auth provider externo**: Google (configurado), LinkedIn/Facebook/OTROS (deshabilitados `available: false`)

