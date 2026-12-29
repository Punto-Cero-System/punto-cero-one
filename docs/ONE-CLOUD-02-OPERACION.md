# Operación de One después de CLOUD-02

## Recursos y autoridades

- Runtime `7acc200` documenta `/runtime/execute` para consumidores y publica gates de readiness. One conserva el login legado y la opción de apuntar al origen histórico de autenticación. El endpoint de Runtime no sustituye la emisión o revocación de sesiones.
- Legal `d554c82` publica `POST /api/auth/system-assertion` para sesiones autenticadas y `POST /api/auth/runtime-exchange` para aserciones firmadas de Runtime en modo habilitado. El contrato de intercambio exige un emisor de Runtime, un consumidor, un workspace y capacidades verificados. El handler consultado tampoco acredita un canje atómico compartido por todos los workers. Para activar la navegación entre dominios se requiere validar esos controles además del retorno fijo a One. Los intents locales carecen de validez en Legal.
- Core `9fe912d` y su revisión de transporte `19080f6` se consultaron en lectura. El transporte requiere verificación de identidad de servicio y declara indisponibles ciertas resoluciones sin determinaciones previas. No conectarlo desde el navegador.
- System AI `8940128` define `mountAssistant` y el contexto autorizado del host. One deja el montaje sin integración instalada. El punto de montaje necesita el SDK oficial, un ejecutor de servidor y una suscripción a cambios de la autoridad. El backend exige una resolución verificada y descarta datos ajenos a los campos del SDK. Validar también el binding al gateway antes de cualquier activación. No se encontró una rama publicada CLOUD-10 durante la revisión.
- Infrastructure `fbf3595` y Governance `f2b3420`, este último publicado como `governance-cloud-06`, se usaron como referencias de preparación. Se requiere un entorno oficial con las autoridades conectadas para emitir un dictamen productivo.

## Preparación de Render y Vercel

Render usa `render.yaml`, el perfil Python local fijado, un disco persistente para archivos y un MongoDB externo. Configurar el origen exacto de Vercel en `CORS_ORIGINS`, una URL pública HTTPS y secretos independientes por entorno. `/api/health` devuelve 503 si MongoDB no responde. La revocación de One requiere que todas las réplicas compartan la misma base y que el balanceador aplique una configuración explícita de proxies de confianza.

Vercel usa `frontend/` como directorio raíz, Yarn Classic con lockfile congelado, `yarn build` y salida `build/`. Definir `REACT_APP_BACKEND_URL` para cada entorno. Solo definir `REACT_APP_AUTH_BACKEND_URL` y `REACT_APP_WORKSPACE_API` para autoridades validadas. Sus tokens y sesiones se rigen por el servicio emisor.

## Sesiones de One

El logout revoca el JWT firmado por One en MongoDB hasta su expiración. Los nuevos JWT incluyen un identificador único y se limita su reutilización después del cierre. El JWT legado activo sigue siendo un Bearer hasta el logout o la expiración. Los clientes conservan el almacenamiento heredado del token en el navegador para mantener las integraciones existentes. Las cookies de comunidad siguen siendo HttpOnly y en Render se marcan Secure. El servidor rechaza orígenes de escritura ajenos a la lista configurada. Probar CORS, cookies, aislamiento y expiración en ambos dominios con clientes reales antes de habilitar federación.
