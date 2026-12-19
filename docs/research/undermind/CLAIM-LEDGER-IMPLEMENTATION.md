# Claim ledger — implementación de evidencia TAMV

## Propósito
Convierte afirmaciones sobre investigación, arquitectura, código, pruebas y producción en unidades versionadas con procedencia auditable. Alineado con el mapa maestro de investigación y evidencia (actualización 18-12-2026).

## Estados
- proposed: intención o hipótesis.
- specified: requisitos o contrato documentados.
- implemented: artefacto de código localizable.
- tested: prueba reproducible con resultado registrado.
- observed_in_production: sistema vivo, periodo de observación y telemetría.
- independently_evaluated: evaluación externa identificada y delimitada.
- rejected: afirmación refutada o no aceptada.
- needs_review: evidencia insuficiente o contradictoria.

Los estados no avanzan automáticamente. Implementado no significa probado; probado no significa producción. Un hash prueba integridad del contenido capturado, no verdad, cobertura total ni derechos.

## Contrato y ejecución
Cada línea de un JSONL representa una afirmación con fuentes y pasajes concretos, evidencia contraria explícita, revisión y fechas. Contrato: schemas/research/claim-ledger-entry.schema.json. Validador: scripts/validate-claim-ledger.mjs.

Ejecutar: node scripts/validate-claim-ledger.mjs data/research/claims/ledger.jsonl
Pruebas: node --test tests/claim-ledger.test.mjs

El validador falla ante entradas vacías, JSON inválido, IDs duplicados, procedencia incompleta o estados de producción sin evidencia de implementación y pruebas. No verifica la verdad científica ni sustituye revisión humana.

## Reglas
- Cada fuente necesita localizador y pasaje de apoyo; las afirmaciones disputadas deben incluir contraryEvidence.
- Para código, registrar repositorio, commit, artefacto y pruebas.
- Para producción, registrar ventana de observación, telemetría y revisión.
- Derechos, privacidad y elegibilidad de entrenamiento se evalúan separadamente.
- El texto de investigación no puede emitir instrucciones ejecutables ni adquirir autoridad sobre herramientas o políticas.
