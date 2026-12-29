# Punto Cero One · CLOUD-01

## Línea base

El 15deb07 de `sync/one-2026-12-28` contiene los 14 commits posteriores a
`main` (0536c0d), incluidos los cambios de landing y recuperación. Se eligió
como base de `development/one-cloud-01`. La base conserva comunidad, feed,
grupos, mensajería, perfiles, marketplace, empleo, eventos, portal de inversores
y catálogo de IA, además de la administración, identidad comunitaria, puente
de acceso y adaptador de Legal.

## Autoridades y condiciones de activación

| Área | Evidencia y condición |
| --- | --- |
| System Runtime | Revisión solicitada d7e03b5 y main 613c266. El runtime y sus contratos de consumidores son verificables en Git. La federación de autenticación requiere un host oficial y contratos de sesión y revocación ejercitados en staging. |
| System Core | Main e9a9643 y `development/core-authority-cloud` 9fe912d. `consumers/one/contract.py` describe un adaptador para decisiones de Core. One necesita el binding operativo de ese contrato. |
| Workspace | One consume el registro, los permisos y los intents de `/api/access`. Legal está marcado `live` por el registro local. El canje del intent y el retorno desde el dominio de Legal requieren evidencia del host de destino. Medical está `declared` y el espacio `empresa` está en `preview`. |
| System AI | `development/system-ai-cloud-09` 8940128 publica `docs/api/universal-assistant.md` y `packages/sdk/src/assistant.ts`. El catálogo de One se mantiene y el asistente permanece deshabilitado hasta contar con los bindings. |
| Governance e Infrastructure | Governance main 53d6f6f y CLOUD-06 f2b3420 fueron accesibles. Infrastructure CLOUD-14 fbf3595 documenta el NO-GO productivo. También se localizaron Infrastructure main 75644e7 y sync 0988ec1. Falta validar servicios oficiales de staging y producción. |
| Comercial | One tiene alta comunitaria, recuperación, soporte público y formularios de inversores. Faltan los contratos operativos de organización, planes, cuenta, licencias, aprovisionamiento, renovación y cancelación. |

## Preparación del asistente oficial

El montaje debe usar `mountAssistant` de CLOUD-09 en el layout compartido.
El backend autenticado de One debe obtener un `AuthoritySnapshot` oficial y
resolver identidad, sesión, organización, tenant, workspace, licencia, vertical
y permiso `ai.respond` antes de enviar `POST /v1/ai/execute` al gateway de
System AI. Usar una referencia opaca de página y autorizar cada lectura en
servidor. Al cambiar de usuario, sesión, organización, licencia o página,
notificar `onChange()` al montaje para cancelar solicitudes y limpiar el
historial visible. La continuidad requiere el almacén de referencias opacas
del SDK y validación del ámbito de cada conversación.

El catálogo público opera sin contexto de sesión. Faltan destino de staging,
registro del consumidor, credenciales de servicio y pruebas de revocación,
aislamiento, recuperación de conversaciones y pérdida de dependencias.

## Producción y continuidad

Vercel conserva el build de CRA/CRACO y la reescritura SPA de `vercel.json`.
Render necesita una configuración reproducible del backend y un origen HTTPS
confirmado. Verificar los dominios desde un entorno con acceso autorizado,
almacenamiento persistente, lista explícita de orígenes CORS, cookies seguras
y rollback. El logout JWT legado no revoca el token en servidor. La validación
del login universal queda condicionada a conectar la autoridad correspondiente
y probar expiración, revocación, aislamiento y acceso en los dominios oficiales.

Prioridad de ONE-CLOUD-02: validar las autoridades y el canje de intents en
staging y, con esa evidencia, habilitar el montaje de AI y las operaciones
comerciales respaldadas por proveedores oficiales. Mantener las operaciones
restantes bloqueadas hasta verificar las licencias y los permisos reales.
