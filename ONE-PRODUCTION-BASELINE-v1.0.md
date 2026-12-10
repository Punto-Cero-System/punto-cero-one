# ONE-PRODUCTION-BASELINE-v1.0.md

**Proyecto:** Punto Cero One  
**Versión:** v1.0  
**Estado:** Partially Production Ready  
**Ruta:** `C:\Users\darwi\puntoceroone\punto-cero-one`  
**Fecha:** 30 de octubre de 2026  
**Fase:** ONE-6 (Production Candidate)

---

## 1. Versión y estado

- **Producto:** Punto Cero One
- **Versión:** v1.0
- **Estado:** Partially Production Ready
- **Tag Git:** `v1.0.0` (commit `40ba93a`)

---

## 2. Arquitectura aprobada

```
Usuario
   ↓
Punto Cero One (experiencia/comunidad/contenido/descubrimiento)
   ↓ (futuro)
One Consumer Adapter
   ↓
Universal Consumer Adapter
   ↓
Punto Cero System (gobierno del ecosistema)
   ↓
Verticales (Legal, Medical, Business, ...)
```

Arquitectura actual (sin integración productiva):
```
Usuario → Punto Cero One → (interno) Legal (Core operativo actual)
```

---

## 3. Límites arquitectónicos

- One no es autoridad de identidad global ni de autorización.
- One no duplica Core ni gobierna el ecosistema.
- One mantiene lógica propia de experiencia, comunidad, contenido y descubrimiento.
- System será autoridad del ecosistema (futuro).
- Las verticales son propietarias de su dominio.

---

## 4. Responsabilidades

### System (futuro)

- Identidad global.
- Autenticación universal.
- Autorización global.
- Capacidades/contexto.
- Contratos del ecosistema.

### One (actual y futuro)

- Experiencia de usuario.
- Comunidad.
- Contenido.
- Descubrimiento.
- Entrada comercial.
- Adaptador consumidor (futuro).

---

## 5. Reglas de evolución

### Permitido

- Mejoras de experiencia.
- Correcciones.
- Contenido y comunidad.
- Preparación comercial.
- Preparación para System (adaptadores, contratos).

### No permitido

- Crear identidad paralela.
- Duplicar System.
- Crear gateways propios.
- Romper contratos futuros.
- Integración productiva sin aprobación.

---

## 6. Bloqueadores y riesgos (resumen)

- identity_unresolved (admin sin entity_id).
- Configuración dev/prod mezclada.
- Secretos dev.
- Storage local por defecto.
- 60 fallos backend (mayoría históricos/externos).
- Inestabilidad xdist.

Riesgos aceptados para producción parcial: tests históricos, mejoras internas, catálogos desincronizados.

---

## 7. Validaciones finales

- Compilación backend: 0 errores.
- Build frontend: exitoso.
- Tests backend: 940 passed / 60 failed / 5 skipped.
- Tests frontend: 349 passed / 0 failed.
- Health: OK.
- `git status`/`git diff`: sin cambios trackeados.

---

## 8. Notas de alcance

- Baseline v1.0 establece el estado inicial para evolución.
- No se realizaron commits.
- No se realizaron cambios funcionales.
- Entregable principal de ONE-6 (junto con ONE-V1-PRODUCTION-CANDIDATE.md).
