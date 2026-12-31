# TAMV Sovereign MVP - Implementacion local de referencia

## Objetivo
MVP funcional offline-first para TAMV e Isabella con claves API, CROWN basico por tenant/scopes, siete dominios federativos logicos, documentos TOIP primarios y derivados, recuperacion lexical con citas a ids, BookPI local encadenado, tres pools de ejecucion y API REST de loopback. El corpus fuente esta incluido como documento de referencia, no se importa automaticamente a una base de datos ni se presenta como hechos verificados.

## Instalacion y pruebas
Requiere Python 3.11+ sin dependencias de terceros.

```bash
python -m unittest discover -s tests -v
export TAMV_MASTER_KEY_B64="$(openssl rand -base64 32)"
TAMV_BOOTSTRAP=1 python -m tamv.server --db tamv.db --port 8765
```

Guarda la clave maestra en un gestor de secretos y conserva el mismo valor para reinicios. La clave API bootstrap se muestra una vez en consola. No habilites bootstrap de nuevo sobre una base existente salvo que quieras emitir otra clave administrativa.

```bash
curl -s http://127.0.0.1:8765/health
curl -s -X POST http://127.0.0.1:8765/v1/docs -H "Authorization: Bearer $TAMV_API_KEY" -H 'Content-Type: application/json' -d '{"federation":"F7","content":"Patrimonio cultural de Real del Monte"}'
curl -s -X POST http://127.0.0.1:8765/v1/search -H "Authorization: Bearer $TAMV_API_KEY" -H 'Content-Type: application/json' -d '{"query":"Real del Monte"}'
```

## Trazabilidad de fuentes
- `docs/corpus_fuente.txt`: corpus enviado por el usuario; contiene ideas y codigo de conversaciones previas, no evidencia de despliegue.
- `docs/verification_source.txt`: registro de una verificacion de workflow de issues aportado por el usuario; no equivale a prueba del MVP.
- `evoluciona Servicios de Desarrollo e Integracion d.pdf`: leido en contenido adjunto, orienta prioridades de calidad, procedencia, 7 federaciones y 14 polos. No se redistribuye porque no hay PDF binario accesible localmente.
- `UTAMV-Online.pdf`: el adjunto disponible es un marcador de archivo no encontrado; no se ha podido incorporar su contenido.

## Contratos y decisiones
- Los 14 polos se representan como una arquitectura objetivo, no como 14 motores reales de inferencia.
- CROWN MVP verifica tenant y scopes; no incluye una autoridad externa ni delegacion federativa.
- BookPI registra hashes HMAC de eventos; no es blockchain ni un registro inmutable frente al administrador de base de datos.
- TOIP identifica documentos y relaciones parentales, no certifica veracidad ni fidelidad semantica.
- Los pools turbo/batch/guardian estan implementados como ejecutores Python, sin benchmarks.
- No se incluyen conectores reales a Hermes, modelos multimodales, PostgreSQL, S3, MSR o WebSockets en este MVP autocontenido.
- Para uso publico se requieren TLS, rate limiting, controles de concurrencia, KMS, migraciones, backups y pruebas de seguridad externas.

## Comp puerta AAA
No es correcto calificar el prototipo como AAA certificado. AAA queda como objetivo: pruebas de regresion, amenaza, resiliencia, privacidad, evaluacion de respuestas fundamentadas y evidencia de despliegue.
