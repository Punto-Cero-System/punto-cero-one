# ONE Local Discovery Report

**Fecha de auditoría:** 20 de octubre de 2026  
**Ruta revisada:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Modalidad:** auditoría estática de solo lectura. No se modificó código, configuración ni Git; no se ejecutaron pruebas ni se consultaron servicios externos.

## 1. Resumen ejecutivo

La ruta contiene un repositorio Git propio y una aplicación completa llamada Punto Cero One: frontend React y backend FastAPI, con datos MongoDB y funcionalidades sociales, de productividad y de acceso al ecosistema. La evidencia documental e interna la ubica como **producto de System L1**, opción **B: puerta de entrada del ecosistema**, no como vertical L2 ni como módulo aislado.

La implementación actual mantiene dentro del repositorio de One piezas que corresponden arquitectónicamente a System, incluidos flujos locales de identidad, autenticación, registro de identidad, evaluación de acceso y workspace. La documentación inspeccionada describe la integración con System Core como parcial: no se encontró evidencia de un intercambio remoto de tokens o de una conexión operativa con un Core externo. También se encontró acoplamiento de la configuración de espacios a `punto-cero-legal`.

One ya cuenta con una aplicación y funciones propias. La separación de responsabilidades y la conexión verificable con System siguen pendientes. No se modificó ningún archivo durante la auditoría.

## 2. Identidad, existencia e historia

- El directorio existe y contiene `.git`, `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE`, `backend`, `frontend`, `data`, `docs`, `memory`, `test_reports` y `tools`.
- El README identifica el proyecto como Punto Cero One y lo describe como plataforma social y de productividad, aplicación fundacional del ecosistema Punto Cero. Declara `www.puntocerosystem.com` y enlaza la organización `Punto-Cero-System`.
- Un documento de auditoría de One fechado el 7 de agosto de 2026 describe un antecedente del proyecto como Project B, desarrollado/desplegado en Emergent. Los metadatos locales sitúan la creación del directorio el 16 de septiembre de 2026 y las modificaciones más recientes del repositorio el 16 de octubre de 2026. Estas fechas documentan el material inspeccionado, pero no establecen por sí solas la fecha original de inicio del producto.
- La evidencia corresponde a un repositorio activo reorganizado con historia anterior, no a un simple módulo suelto. No hay evidencia suficiente para calificarlo como una copia obsoleta.
- `frontend/package.json` y `backend/requirements.txt` están presentes. No se encontró `pyproject.toml` ni un `package.json` raíz en la inspección.

## 3. Estado Git

| Dato | Evidencia local |
|---|---|
| Rama actual | `conflict_160926_0918` |
| Estado | Sin cambios reportados por `git status --short --branch`; rama local indicada como adelantada 5 commits respecto de `origin/conflict_160926_0918` |
| Remoto `institucional` | `https://github.com/Punto-Cero-System/punto-cero-one.git` |
| Remoto `origin` | `https://github.com/punto7cero7-arch/punto-cero-one.git` |
| Referencias locales | `institucional/main` apunta al commit `40ba93a`; `origin/main` a `38cb1ef`; `origin/conflict_160926_0918` a `8bd3221` |
| Etiqueta encontrada | `v1.0.0` |
| Historial reciente | Los últimos commits inspeccionados llegan al 16 de octubre de 2026; autor mostrado: `punto7cero7-arch <punto7cero7@gmail.com>` |

Estos datos proceden de la configuración y referencias Git locales. No se hizo `fetch`; por tanto, no se verificó el estado actual de los repositorios remotos ni su disponibilidad o visibilidad.

## 4. Árbol técnico resumido

```text
punto-cero-one/
├── backend/
│   ├── routes/       routers FastAPI de autenticación, comunidad y producto
│   ├── services/     identidad, acceso, workspace, feed, notificaciones y otros
│   ├── tests/        pruebas existentes (no ejecutadas)
│   ├── models*.py    modelos de perfil, feed, negocio y fuentes
│   ├── server.py     configuración y montaje de routers
│   └── auth.py       utilidades de autenticación
├── frontend/
│   └── src/
│       ├── pages/       páginas de producto y administración
│       ├── components/  componentes visuales y funcionales
│       ├── contexts/    contexto de sesión y estado compartido
│       ├── services/    llamadas y adaptadores de frontend
│       └── system/      integración/interfaz local para capacidades System
├── data/             archivos de datos y uploads
├── docs/             arquitectura, auditorías, gobierno y guías
├── memory/           PRD y changelog
├── test_reports/     resultados históricos de herramientas
└── tools/            herramientas e informes de auditoría
```

## 5. Inventario técnico

### Frontend

- **Framework:** React 19 con Create React App (`react-scripts` 5) y CRACO 7; React Router 7.15.
- **Librerías observadas:** Axios, TanStack Query, Tailwind CSS 3, Radix UI y Framer Motion.
- **Rutas y páginas observadas:** inicio, `mi-espacio`, registro (`join`), login, comunidad, perfil público/privado y personalización, eventos, empleos, empresas, marketplace, mensajes, notificaciones, noticias, videos, IA, configuración y páginas de administración/inversión.
- **Rutas de espacios/verticales:** `/workspace`, `/medical`, `/firm-os`, `/workspace/legal`, `/workspace/medical` y `/workspace/empresa`, entre otras. Las rutas de espacios revisadas usan `WorkspaceSpacePlaceholderPage`; su contenido indica que los módulos internos están en construcción y que no exponen aún sus datos, endpoints o permisos.
- Hay contextos de autenticación/estado, navegación por rutas y módulos bajo `frontend/src/system`. El inventario estático no determina por sí solo qué proveedores OAuth están habilitados en cada despliegue.

### Backend

- **Lenguaje y framework:** Python con FastAPI 0.110.1; el título configurado en `backend/server.py` es “Punto Cero System API”.
- **Persistencia/acceso:** Motor 3.3.1 y PyMongo, con configuración de MongoDB mediante `MONGO_URL` y `DB_NAME`.
- **Routers montados en `server.py`:** autenticación, inversionistas, pitch deck, autenticación/estadísticas de comunidad, SEO, documentos, feed y categorías, empresas y medios, trabajos, eventos, perfiles y medios, analítica, notificaciones, mensajería, búsqueda, administración, tiempo real, widgets, email, seguimientos, workspace, crecimiento, descubrimiento, fuentes de contenido, grupos, actividades y access bridge.
- **Módulos/servicios relevantes:** `community_auth_routes.py`, `auth_routes.py`, `system_identity.py`, `identity_registry.py`, `identity_core.py`, `workspace_registry.py`, `entitlement_service.py`, `policy_can.py`, `access_bridge.py` y `access_bridge_routes.py`.
- La lista anterior describe imports y montaje estáticos observados; no equivale a una comprobación dinámica de disponibilidad de cada endpoint.

### Datos

El backend usa MongoDB. Las referencias estáticas de colecciones incluyen `users`, `user_sessions`, `system_identities`, `oauth_states`, `login_attempts`, `email_verifications`, `password_reset_tokens`, `posts`, comentarios/reacciones/guardados/vistas/reportes/compartidos, `companies`, `jobs`, `events`, `notifications`, grupos, relaciones de seguimiento, conversaciones y mensajes, `user_workspaces`, actividades, fuentes y elementos de crecimiento. El inventario de colecciones se resume por dominio; no se consultó una base de datos desplegada.

Existe `backend/.env`, pero su contenido no se leyó. No se inspeccionaron ni expusieron credenciales o secretos.

### Árbol funcional orientativo

```text
One
├── frontend: aplicación React, páginas, navegación y contexto de sesión
├── backend: API FastAPI y routers de producto
├── database: MongoDB mediante Motor/PyMongo
├── auth: login comunitario y login JWT de administración/sistema
├── api: routers de comunidad, contenido, mensajería, eventos y otros
└── docs: arquitectura, auditorías, gobierno y guías
```

## 6. ¿Qué es One?

### Propósito actual observado

Es una aplicación social y de productividad con perfiles, comunidad/feed, eventos, empresas, empleos, mensajería, notificaciones y espacios de trabajo. Además presenta rutas de acceso a Legal, Medical y Empresa.

### Propósito arquitectónico

La documentación de frontera (`docs/architecture/ONE-SYSTEM-BOUNDARY.md`) y el README sitúan One bajo System L1 como producto comercial y puerta de entrada. Su función esperada es ofrecer la experiencia de producto y el descubrimiento/acceso al ecosistema, mientras System conserva los servicios universales.

### Clasificación

**B) Producto de System L1 como puerta de entrada del ecosistema.** Es un producto/aplicación con código, interfaz y datos propios; no es una vertical L2. Su código actual, sin embargo, contiene implementaciones locales de funciones que por propiedad deberían residir en System.

### Usuarios y problema que resuelve

La aplicación contempla usuarios con cuenta/perfil, miembros de comunidad, empresas y usuarios de espacios de trabajo. Resuelve la interacción social/productiva y sirve de superficie de entrada a productos del ecosistema. No se confirmó en esta auditoría un padrón o despliegue activo.

## 7. Identidad, login y dependencias

| Dependencia | Estado observado |
|---|---|
| System Core externo | No se verificó una conexión remota operativa; los documentos describen integración parcial/local. |
| Autenticación universal de System | No se encontró evidencia de un proveedor externo universal conectado. One implementa flujos de autenticación local. |
| Login de comunidad One | Existe en `backend/routes/community_auth_routes.py`, con usuarios y sesiones locales; el código contempla proveedores OAuth. |
| Login JWT administrativo/sistema | Existe una ruta separada en `backend/routes/auth_routes.py`, con login, usuario actual, logout y contexto de sistema. |
| Identidad persistida local | Existe el servicio `backend/services/system_identity.py` y referencias a la colección Mongo `system_identities`. La materialización no está garantizada en cada registro, según comentarios/documentación inspeccionados. |
| Sesiones | Existe referencia local a `user_sessions`; `identity_core.py` contempla sesiones comunitarias y JWT y puede detectar conflictos entre ambas. |
| Gateway | Hay rutas/servicios denominados access bridge. El material inspeccionado los describe como puente local, sin llamadas HTTP al Core. |
| Consumer Registry | Hay lógica/registro local relacionado con consumidores; no se verificó un registro central externo. |
| Capabilities / entitlements | Existen evaluadores y servicios locales (`policy_can.py`, `entitlement_service.py`); no se verificó autoridad externa de System. |
| Base de datos Legal | No se inspeccionó ni verificó acceso a una base Legal desplegada. La persistencia observada es la configurada para One. |
| Modelos/imports de Legal | No se encontró evidencia de que One importe el código Python del repositorio Legal. Sí hay adaptadores y referencias de integración/configuración de Legal. |
| Workspace System | Existe un registro local de espacios; no se verificó consumo de un servicio remoto universal de workspace. |

### Integración con Legal: evidencia y límites

- `backend/services/workspace_registry.py` asigna `CORE_OPERATIVO_UNICO = "punto-cero-legal"` a las entradas de espacios revisadas, incluidas comunidad One y espacios declarados para otras verticales.
- `frontend/src/services/coreLegalAdapter.js` normaliza formatos de datos atribuidos a Core Legal; es un adaptador de payload y no una llamada HTTP por sí mismo.
- Se encontraron enlaces/deep links a `legal.puntocerosystem.com/one`.
- `backend/services/access_bridge.py` documenta que no llama al Core por HTTP y que prepara códigos de intención en memoria con TTL de 300 segundos. La documentación de preparación indica que no hay intercambio de token con verticales y que `consume_intent()` no está conectado al flujo.
- Por tanto, la evidencia confirma acoplamiento conceptual/configurativo e intención de integración con Legal, pero no prueba una conexión de servicio activa entre One, System y Legal.

## 8. Inventario de ownership

| Componente | Ubicación observada | Función actual | Dependencias observadas | Propietario arquitectónico correcto |
|---|---|---|---|---|
| Perfiles y cuentas de producto | `backend` / Mongo `users`; `frontend/src/pages` | Cuenta y perfil utilizados por One | Auth local, Mongo | One: perfil social/producto; System: identidad universal y cuenta global |
| Login comunitario, sesiones y recuperación | `backend/routes/community_auth_routes.py` y servicios | Registro/login y sesiones de comunidad | `users`, `user_sessions`, email/proveedores | System: autenticación universal; One: experiencia/UI de acceso |
| Login JWT administrativo | `backend/routes/auth_routes.py` | Login, sesión/contexto administrativo | JWT y usuarios locales | Revisar separación: autenticación/identidad System; administración propia de One según dominio |
| Identidad System local | `backend/services/system_identity.py`, `identity_registry.py`, `identity_core.py` | IDs y resolución de identidades locales | Mongo `system_identities`, usuarios/sesiones | System |
| Entitlements y políticas | `backend/services/entitlement_service.py`, `policy_can.py` | Evaluación local de acceso/capacidades | Identidad, workspace y datos locales | System |
| Access bridge | `backend/services/access_bridge.py`, rutas asociadas | Preparación/resolución local de intents | Identidad y entitlements locales | System/Gateway; One consume el contrato |
| Registry de workspace | `backend/services/workspace_registry.py` | Registro de espacios y destinos | ID central configurado como Legal, URLs | System: organización/tenant/workspace y registry; One: presentación/selección |
| Comunidad, feed e interacción | `backend/routes` y modelos feed/comunidad | Publicaciones, comentarios, reacciones y grupos | Usuarios locales, Mongo | One |
| Eventos, empleos, mensajería y notificaciones de producto | `backend/routes` y servicios | Funciones sociales/productivas | Usuarios y colecciones propias | One para funciones de producto; notificación transversal/entrega universal en System si aplica |
| Empresas y perfiles de empresa | `models_business.py`, rutas de empresa | Directorio y presencia empresarial en One | Datos Mongo de One | One para directorio social; System para organización/tenant universal; Business L2 para procesos de negocio especializados |
| Rutas de Legal/Medical/Empresa | `frontend/src/pages` y router | Entrada/placeholders y navegación | Registry local y enlaces | One para navegación; cada vertical para sus flujos y datos; System para autorización/contratos |
| Adaptador de payload Legal | `frontend/src/services/coreLegalAdapter.js` | Normaliza formas de datos de Legal | Esquemas de payload Legal | Adaptador de integración; revisar contra contrato estable de System |

## 9. Comparación con la arquitectura objetivo

### Cumple según evidencia local

- Repositorio independiente para la aplicación One.
- Producto social/comercial con interfaz y backend propios.
- Documentación que lo ubica bajo System y describe una frontera.
- Rutas de acceso/descubrimiento a varias áreas del ecosistema.
- Separación de código en frontend y backend.

### No cumple o no se pudo verificar

- La autenticación e identidad universal siguen representadas por implementaciones locales en One; no se confirmó el consumo de Identity/Auth de System.
- Access bridge, entitlements y registro de workspace están implementados/documentados localmente y no se verificó autoridad remota de System.
- El registro de workspace usa `punto-cero-legal` como identificador operativo común.
- No se verificó intercambio de token, consumo de intents, registro central de consumidores ni autorización cruzada real con Legal, Medical o Business.
- Las rutas de verticales inspeccionadas son placeholders, no evidencia de verticales funcionales dentro de One.
- No se verificó despliegue actual, configuración productiva segura, observabilidad o funcionamiento de los servicios externos.

## 10. Qué pertenece a One y qué debe pertenecer a System

**Debe permanecer como producto One:** comunidad, feed, perfil público/social, grupos e interacción, descubrimiento, presentación de eventos/empleos/empresas propios de la comunidad, navegación comercial y experiencia de entrada.

**Debe ser autoridad de System:** identidad global, autenticación universal, sesiones y emisión/validación de credenciales transversales, organizaciones, tenant, workspace, RBAC/autorización, capabilities, licencias/entitlements, gateway/consumer registry y auditoría/notificación transversales.

La UI de One puede presentar esas funciones y consumir sus contratos. Las reglas y registros universales no deberían depender de la base de One ni de Legal como core implícito.

## 11. Riesgos y puntos pendientes

1. **Identidad duplicada:** existen dos rutas/patrones de autenticación locales y una representación de identidad System en el repositorio de One.
2. **Autoridad no delimitada en ejecución:** documentación de integración parcial junto a servicios locales con nombres System puede inducir a tratar One como autoridad del ecosistema.
3. **Acoplamiento a Legal:** `CORE_OPERATIVO_UNICO` conserva `punto-cero-legal` en el registro de espacios y existen adaptadores/deep links a Legal.
4. **Frontera de workspace:** varias verticales aparecen como entradas declaradas o placeholders sin integración demostrada.
5. **Documentación inconsistente:** `SYSTEM_ALIGNMENT_REPORT.md` afirma un grado de implementación completo, mientras documentos posteriores de readiness/frontera describen integración parcial y ausencia de intercambio de tokens. Debe verificarse y consolidarse la fuente de estado antes de producción.
6. **Configuración sensible no auditada:** existe `backend/.env`; se dejó sin leer por alcance de auditoría.
7. **Estado de producción desconocido:** no se hicieron conexiones, pruebas, despliegues ni consultas de datos remotos.

## 12. Madurez observada

No se asignan porcentajes: no se definió una escala cuantitativa verificable y el alcance fue estático. La evidencia describe una aplicación de producto sustancial, con frontera arquitectónica documentada pero con componentes universales todavía locales y conexión con System Core incompleta/no verificada. La preparación para producción como producto oficialmente integrado a System no queda demostrada por esta auditoría.

## 13. Recomendación futura de separación

1. Acordar contratos de System para identidad, autenticación, workspace, autorización, capabilities, entitlements y acceso a consumidores.
2. Inventariar cada implementación local de responsabilidad universal y marcarla como migración, adaptador o retiro posterior; preservar los flujos propios de One.
3. Reemplazar la referencia de `punto-cero-legal` por identificadores y contratos de System cuando estén definidos y disponibles.
4. Conectar One como consumidor de System mediante esos contratos y validar, por separado, cada destino vertical.
5. Mantener Legal, Medical y Business como propietarios de sus datos y procesos de dominio; One conserva su comunidad y experiencia comercial.
6. Reconciliar la documentación contradictoria y verificar configuración/operación en un entorno autorizado antes de declarar readiness de producción.

## 14. Archivos y límites de la auditoría

- Este informe fue creado como entregable de la auditoría.
- No se modificaron archivos de aplicación, dependencias, configuración ni estado Git.
- No se copiaron, movieron ni eliminaron archivos.
- No se ejecutaron pruebas ni se consultaron bases de datos, APIs, despliegues o remotos.
- Los directorios `backend/tests`, `frontend` y `test_reports/omega` contienen material de pruebas/resultados históricos; no se ejecutó ni revalidó.
- `backend/.env` fue identificado por su nombre, pero no se abrió ni se incluyeron valores.
