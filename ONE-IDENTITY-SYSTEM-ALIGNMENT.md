# ONE-IDENTITY-SYSTEM-ALIGNMENT.md

**Proyecto:** Punto Cero One  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-3 (Identity & User Governance Readiness)  
**Alcance:** exclusivamente Punto Cero One. Sin migración ni cambios funcionales.

---

## 1. Propósito

Definir la alineación de identidad entre Punto Cero One y Punto Cero System: responsabilidades, límites arquitectónicos, transición futura y preparación necesaria, sin implementar migración.

---

## 2. Responsabilidades

### 2.1 System (autoridad del ecosistema)

- Identidad global (`entity_id`).
- Autenticación universal (login, OAuth, sesiones).
- Autorización global (capabilities/entitlements).
- Roles/estados y gobernanza.
- Contexto de tenant/organización.
- Auditoría de identidad transversal.

### 2.2 One (experiencia y comunidad)

- Experiencia de usuario, navegación, landing.
- Comunidad: perfiles, feed, grupos, mensajería, notificaciones.
- Descubrimiento de contenido y verticales.
- Entrada comercial (investors, capital, empresas).
- Adaptador consumidor de identidad System.
- Perfil comunitario y preferencias (datos propios de One).

Separación objetivo:

```
SYSTEM
Identity
Authorization
Capabilities
Context

ONE
Profile
Community
Content
Experience
```

---

## 3. Límites arquitectónicos

- One **no** debe ser autoridad de identidad global ni de autorización.
- One **no** debe duplicar Core ni gobernar identidad.
- One **mantiene** lógica propia de experiencia/comunidad/contenido/descubrimiento.
- System **será autoridad** del ecosistema; One consumirá sus contratos.
- Acceso a verticales (workspace) se deriva de entitlements/capabilities, no de roles.
- Catálogos de espacios deben converger a una fuente (System/registry), no 4 copias.

---

## 4. Transición futura (diseño)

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

Etapas sugeridas (sin fechas ni migración real):
1. Acordar contratos (token exchange, introspección, capabilities).
2. Implementar One Consumer Adapter (leer identidad de System).
3. Proyectar usuarios existentes a `entity_id` (idempotente, sin mutar users).
4. Activar login universal (System) detrás de feature flag.
5. Migrar autorización a capabilities System.
6. Retirar flujos locales duplicados (JWT admin/community) gradualmente.

---

## 5. Contratos necesarios

- **Token exchange:** System emite token consumible por One; One valida firma/claims.
- **Usuario actual:** endpoint de introspección con `entity_id`, estado, email, nombre, avatar.
- **Capabilities/entitlements:** lista de permisos (`workspace.open.*`, etc.).
- **Organizaciones/tenant:** contexto de pertenencia.
- **Eventos:** cambios de identidad/estado (webhooks) para invalidar sesiones.
- **Errores/estados:** 401/403/409 consistentes.

---

## 6. Preparación inmediata (sin migración)

- Mantener proyección `users.id → system_identities.entity_id` idempotente.
- Conservar `normalize_role` y alias como preparación (no activar aún).
- Documentar y reconciliar catálogos de espacios.
- Alinear configuración (secretos, CORS, storage) por ambiente (ONE-2).
- Triage de tests de identidad/autorización (críticos primero).
- No eliminar tablas ni cambiar autenticación definitiva.

---

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Usuarios existentes con dos sesiones | Detección de conflicto (409) ya implementada en `identity_core` |
| Alias `admin` no activado | Activar gradualmente con ventana de TTL |
| Catálogos desincronizados | Contrato de registry + tests de contrato |
| Acoplamiento a Legal | Reemplazar por contratos System cuando existan |
| Fallos de tests identidad | Triage priorizado, no bloquear deploy parcial |

---

## 8. Resultado esperado (ONE-3)

- ✅ Identidad actual auditada.
- ✅ Responsabilidades definidas (System vs One).
- ✅ Duplicaciones identificadas.
- ✅ Relación futura con System diseñada.
- ✅ Riesgos documentados.
- ✅ Sin migración de usuarios.
- ✅ Sin cambios externos.
- ✅ Sin ruptura funcional.

Notas: no se realizaron commits ni cambios funcionales. Los documentos son el entregable principal de ONE-3.
