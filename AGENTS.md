# AGENTS.md — punto-cero-one

Repositorio del ecosistema **Punto Cero System** (organización `Punto-Cero-System`).

## Contexto central (fuente oficial del protocolo)

- Protocolo universal de agentes, contexto y estado: repositorio **`punto-cero-system`**.
  - `AGENTS.md` — reglas universales.
  - `.clinerules/` — reglas operativas (repositorios, contexto, ejecución, seguridad, reportes).
  - `PROJECT_CONTEXT.md` — arquitectura del ecosistema.
  - `CURRENT_STATE.md` — estado vigente de los nueve repositorios y baselines.
  - `TASK_REGISTRY.md`, `DECISION_LOG.md`, `NEXT_ACTIONS.md`, `reports/`.
- Constitución: `punto-cero-system/docs/governance/SYSTEM-CONSTITUTION.md`.

## Este repositorio

- URL: https://github.com/Punto-Cero-System/punto-cero-one
- Rol: producto comercial One (consumidor de System). Consume autoridades universales de System; no crea identidad universal paralela.
- Baseline funcional acreditado (B1-CLOSURE-03): rama `development/one-03-chatgpt`, SHA `a62f4721de37ead61383382ac862d28bc0f33635` (verificado por CLINE-02).

## Reglas obligatorias

1. GitHub es la fuente oficial de código, contexto, decisiones y evidencias; el filesystem local es solo entorno de ejecución.
2. Ejecutar `git fetch --prune` antes de trabajar y verificar el SHA remoto tras cada push.
3. No modificar `main` directamente; no usar force push; no eliminar ramas sin autorización.
4. No publicar secretos, credenciales, archivos de entorno ni datos de clientes.
5. No declarar PASS sin compilaciones/pruebas ejecutadas y SHA remoto verificado.
6. Preservar el trabajo de otros agentes (Codex, ChatGPT); registrar decisiones en el contexto central.
7. No reiniciar fases acreditadas ni simular pruebas productivas.
