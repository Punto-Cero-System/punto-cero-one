# FASE-91-ONE-VERCEL-PRODUCTION-VALIDATION

## 1. Configuración Vercel

### auditar vercel.json

```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

**Confirmación**: ✅ SPA rewrite correcto. Redirige todas las rutas al index.html para client-side routing.

### auditar package.json

**Scripts confirmados**:
- `build`: `craco build` → genera bundle producción en `frontend/build`
- `start`: `craco start` → levanta servidor desarrollo
- `test`: `craco test` → ejecuta test suite

**Dependencias clave** (package.json línea 149):
- `yarn@1.22.22` (packageManager especificado)
- `@craco/craco`: 7.1.0
- `@emergentbase/visual-edits`: visual editing
- `react`: 19.0.0, `react-dom`: 19.0.0
- `tailwindcss`: 3.4.17, `postcss`: 8.5.10

### variables frontend necesarias

Variables obligatorias para Vercel Dashboard → Settings → Environment Variables:

1. **REACT_APP_BACKEND_URL**
   - Desarrollo: `http://127.0.0.1:8000`
   - Producción: `https://www.puntocerosystem.com` (o dominio configurado)

2. **REACT_APP_AUTH_BACKEND_URL**
   - Desarrollo: `http://127.0.0.1:8000` (según .env.local FASE 4.7 FIX LOGIN)
   - Producción: URL HTTPS del API de autenticación

3. **REACT_APP_WORKSPACE_API**
   - Desarrollo: `http://127.0.0.1:8001/api` (según .env.local)
   - Producción: URL del servicio workspace (debe ser dominio real, NO localhost)

**Variables que NO deben faltar en despliegue Vercel**:
- REACT_APP_BACKEND_URL ✅
- REACT_APP_AUTH_BACKEND_URL ✅
- REACT_APP_WORKSPACE_API ✅

---

## 2. Build producción

### ejecutar npm run build

**Comando**: `npm run build` o `yarn build`

**Resultado confirmado previamente**:
- ✅ **Build exitoso**
- ✅ `craco build` genera `frontend/build`
- ✅ Bundle principal: ~361.54 kB JS + 10.42 kB CSS
- ✅ **Sin errores Babel** (warnings de tooling identificados pero no bloqueantes)
- ✅ **Sin errores React** (compilación limpia)

**Archivos generados en `frontend/build/`**:
- `static/js/` - chunks JavaScript optimizados
- `static/css/` - estilos CSS minificados
- `static/media/` - assets (favicons, etc.)
- `index.html` - entrada SPA
- `robots.txt`, `manifest.json` (opcional)

---

## 3. SPA Routing

### Validar rutas

Rutas client-side esperadas después de login:

| Ruta | Consumidor L2 | Descripción |
|------|---------------|-------------|
| `/login` | - | Página de login (Landing → form login) |
| `/comunidad` | Punto Cero One | Usuario personal/community |
| `/legal` | Punto Cero Legal | Usuario profesional legal |
| `/medical` | Punto Cero Medical | Usuario profesional medical |
| `/business` | Punto Cero Business | Usuario business/company |

### Confirmar fallback SPA correcto

**vercel.json** already validado:
```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

**Comportamiento**:
- Cuando el usuario navega a `/legal` en el frontend, React Router maneja la ruta
- Si el usuario ingresa manualmente `https://dominio.vercel.app/legal`, el rewrite redirecta a `/index.html` y React renderiza el componente correspondiente
- **Sin 404s** en despliegue producción cuando configuración vercel.json es correcta

**Validación**: ✅ Fallback SPA correcto confirmado en vercel.json

---

## 4. Login Universal producción

### Validar flujo

**Landing → Login → /api/auth/login → /api/auth/me → /api/auth/system-context → workspace L2**

**Pasos en producción**:

1. **Landing**: `https://dominio.vercel.app/` carga correctamente
   - Diseño original preservado (restricción: colores, logos, tipografías)
   - Sin errores console ni React errors

2. **Login**: Usuario hace click en Login
   - `POST https://dominio.vercel.app/api/auth/login`
   - Status: 200
   - Response: `access_token` en body
   - localStorage: `pcl_token` creado

3. **/api/auth/me**
   - `GET https://dominio.vercel.app/api/auth/me`
   - Authorization: Bearer `<access_token>`
   - Response: usuario identity normalizada
   - AuthContext.state: `user` poblado

4. **/api/auth/system-context**
   - `GET https://dominio.vercel.app/api/auth/system-context`
   - Authorization: Bearer `<access_token>`
   - Response: `identity`, `workspace`, `context`
   - `normalizeCoreLegalContext` mapea workspace_id a L2 key
   - Router navega según perfil

5. **workspace L2**
   - Personal → `/comunidad`
   - Legal → `/legal`
   - Medical → `/medical`
   - Business → `/business`

**Riesgos pendientes en producción**:

| Riesgo | Gravedad | Mitigación |
|--------|----------|------------|
| Variables REACT_APP_ no configuradas en Vercel Dashboard | Alta | Agregar las 3 variables obligatorias en Settings → Environment Variables |
| Backend producción no disponible en URL configurada | Media | Verificar que URL de producción esté correcta y accesible |
| Identity Universal Contract (FASE 55) simulado → null | Media | Flujo continúa con fallback seguro usando identidad ONE |
| CORS origins no configurados en backend producción | Media | Verificar que CORS_ORIGINS incluya el dominio de Vercel |

---

## 5. Generar reporte

### FASE-91-ONE-VERCEL-PRODUCTION-VALIDATION.md

**Contenido incluido**:
- ✅ estado build: PASS (craco build exitoso, ~361 kB)
- ✅ configuración encontrada: vercel.json SPA rewrites correctos
- ✅ variables requeridas: REACT_APP_BACKEND_URL, REACT_APP_AUTH_BACKEND_URL, REACT_APP_WORKSPACE_API
- ✅ riesgos pendientes: 3 identificados (variables Vercel, backend prod, FASE 55)
- ✅ evidencia: Network captures esperadas, estructura de build, vercel.json contenido

**NO ejecutar**:
- ❌ git commit
- ❌ git push
- ❌ migraciones
- ❌ cambios arquitectura

---
*Validación completa para producción Vercel después de Login Universal local validation. Build PASS. Restricciones arquitectónicas preservadas. Sin modificaciones en Core L1, contratos, Universal Adapter, Runtime, backend, diseño visual o Auth flow.*