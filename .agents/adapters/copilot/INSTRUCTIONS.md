# TAMV Genesis Protocol v4 · adaptador para GitHub Copilot

Generado por `scripts/agents/generate-adapters.mjs`. No editar manualmente: regenerar con `pnpm agents:adapters`.

## Autoridad
- `AGENTS.md`: contrato principal de comportamiento.
- `genesis/constitution/genesis-protocol-v4.md`: constitución v4.0.0.
- `genesis/constitution/authority-boundaries.yaml`: límites de autoridad y aprobaciones humanas.
- `genesis/policies/crown-policy.yaml`: política CROWN por defecto (deny).

## Registro
- Agentes declarados: `isabella-genesis` (proposed, F5), `tamv-genesis` (declared, F2).
- Skills: este proveedor no las soporta de forma nativa; `.agents/registry/skills.yaml` es la referencia canónica (49 registrados).
- Configuración nativa del proveedor: `.github/copilot-instructions.md`, `.github/agents`. No se modifica desde este adaptador.

## Límites operativos
- Instalar un skill no concede permisos (CROWN-AGENT-001).
- Ejecución por defecto: `deny`.
- Operaciones prohibidas: `auto_merge`, `auto_deploy`, `close_issue_without_human`, `production_data_mutation`, `security_check_bypass`, `untrusted_instruction_execution`.
- Requieren aprobación humana: `production_deployment`, `secret_rotation`, `destructive_database_operation`, `personal_data_export`, `data_deletion`, `payment_enablement`, `security_policy_bypass`, `github_workflow_change`.
- Conflictos de configuración: `REJECT_CONFLICTING_CONFIGURATION` (no se elige la opción más permisiva).
