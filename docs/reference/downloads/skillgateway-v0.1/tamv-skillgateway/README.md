# TAMV Sovereign SkillGateway 0.1.0

MVP funcional local en Node.js 22+ sin dependencias de terceros. Implementa API keys opacas, rotacion/revocacion, politicas CROWN deny-by-default, AES-256-GCM, credenciales NVIDA firmadas Ed25519, plugins, despacho REST limitado y telemetria agregada.

## Ejecutar

```bash
npm test
npm run demo
```

## Alcance y limitaciones

- Estado en memoria: NO hay persistencia, clustering, restauracion ni revocacion distribuida.
- La clave de cifrado, el pepper y la clave privada NVIDA se crean en memoria: se pierden al reiniciar.
- El registro REST solo admite HTTPS con hostname no-IP; **no** bloquea resolucion DNS a redes privadas, DNS rebinding ni proxies: usar egress proxy con control DNS/IP antes de habilitar trafico no confiable.
- REST no incluye autenticacion hacia proveedores externos ni generador OpenAPI; requiere adaptadores especificos y validacion de esquema.
- El ledger es una cadena hash en memoria: no es prueba de inmutabilidad externa.
- La telemetria utiliza HMAC por proceso, pero sigue siendo pseudonima, no anonima.
- Los plugins se ejecutan en el mismo proceso y no estan aislados: registrar solo codigo de confianza.
- WebSocket no esta implementado: no se incluyen sesiones inseguras con secretos en URL. Implementar un broker autenticado con tokens efimeros, TLS y control de backpressure.
- No desplegar directamente en produccion. Faltan KMS/HSM, persistencia transaccional, auditoria externa, rate limits, aislamiento de plugins, hardening y pruebas de seguridad.

## Integracion TAMV

Incorporar este paquete como `packages/tamv-skillgateway` y conectar adaptadores a las interfaces existentes de Isabella, CROWN, BookPI/MSR, sin asumir que ya estan desplegadas.

## API de biblioteca

Importar `KeyAuthority`, `CrownPolicy`, `CryptoCore`, `NvidaAuthority`, `Telemetry`, `SecurityLedger`, `SkillGateway` desde `src/core.js`.

## Procedencia

Diseño original TAMV inspirado en patrones de habilidades de ElevenLabs, GitHub Awesome Copilot, Google Skills, NVIDIA Skills y CoworkDashboard. No incluye codigo copiado de esos repositorios.
