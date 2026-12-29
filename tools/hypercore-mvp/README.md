# TAMV Hyper Core Turbo: MVP gobernado local

**Implementación propia e independiente**. No sustituye ni modifica los repositorios de TAMV. No implementa LLM, CROWN remoto, Veritas semántico, SLSA, multi-tenant, cola durable ni caché distribuida. El análisis es estadístico y determinista; la verificación solo comprueba la identidad exacta del resultado recomputado.

## Requisitos
Node.js >=22, sin dependencias npm externas.

## PowerShell (desde esta carpeta)
```powershell
$env:HYPERCORE_API_KEY = "REEMPLAZAR-POR-UN-SECRETO-ALEATORIO-DE-AL-MENOS-24-CARACTERES"
npm test
npm start
```
En otra terminal (misma clave en el ejemplo):
```powershell
$headers = @{ Authorization = "Bearer $env:HYPERCORE_API_KEY" }
$body = @{ text = "Isabella verifica esta cadena."; deadlineMs = 5000 } | ConvertTo-Json
Invoke-RestMethod -Uri "http://127.0.0.1:8787/v1/text/analyze" -Method Post -Headers $headers -ContentType "application/json" -Body $body
```
`HYPERCORE_LEDGER_FILE` permite establecer la ruta local absoluta del archivo JSONL. No exponga este servidor a Internet ni coloque datos personales sensibles en el ejemplo. El ledger append-only es lógico, no WORM. Use `npm test` para comprobar los invariantes cubiertos; las pruebas no certifican un despliegue real.
