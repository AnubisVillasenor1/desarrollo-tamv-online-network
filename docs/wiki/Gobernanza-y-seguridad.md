# Gobernanza, CROWN, LATAMV y seguridad transversal

## Regla institucional

La IA propone y estructura; el servidor verifica identidad, autorización y recursos; una persona autoriza operaciones que requieren supervisión; el adaptador ejecuta dentro de capacidad; la auditoría explica qué ocurrió. No identificar el diseño de CROWN con un guardrail plenamente conectado: la matriz documental registra ausencia de prueba transversal.

## Modelo de decisión deseado

```mermaid
flowchart LR
  Q[Solicitud autenticada] --> V[Validar esquema y actor]
  V --> C[Clasificar recurso y acción]
  C --> P[Evaluar política versionada]
  P -->|Denegar| N[Rechazo y evidencia mínima]
  P -->|Permitir| H{¿Requiere revisión humana?}
  H -->|Sí| R[Revisión autenticada]
  H -->|No| X[Ejecutor con privilegio mínimo]
  R -->|Aprobada| X
  R -->|Rechazada| N
  X --> A[Auditoría y reconciliación]
```

- La demostración visual «CROWN inspector» del portal es **local e ilustrativa**, no política de producción.
- Decisiones sensibles deben registrar policyId/version, actor derivado de token, resource, action y resultado; minimización de datos obligatoria.
- El middleware de la interfaz nunca sustituye autorización dentro de cada endpoint.
- No usar scopes OAuth de un dominio como permisos concedidos automáticamente por otro.

## Controles prioritarios

1. **P0: identidad:** audiencias correctas, issuer confiable, expiración y revocación; MFA para privilegios elevados cuando aplique.
2. **P0: ramas y suministro:** impedir secretos en Git; control de dependencias y licencias; artefactos reproducibles o attestations según capacidad.
3. **P0: datos:** minimización, clasificación, consentimiento, retención y borrado legalmente procedente.
4. **P1: servicios:** listas de destino para bridges, DNS/IP/redirect validation, protección SSRF, límites de cuerpo, cuotas.
5. **P1: auditoría:** registros inmutables sólo si almacenamiento/retención externa y controles probados; hash encadenado por sí solo no es WORM.
6. **P1: incidentes:** identificación, contención reversible, evidencia, comunicación, recuperación, postmortem y prueba de regresión.

## Confianza y firmas

Ed25519, SHA-256/512, Merkle y PQC nombran algoritmos/primitivas o estructuras, **no un sistema seguro por sí mismos**. Documentar qué se firma, quién controla claves, protección y rotación, confianza en tiempo, testigo y revocación. CEV/TPVA/MSR tienen alcances diferentes. No proclamar conformidad legal ni criptográfica sin una evaluación de alcance.

## Criterios de aceptación de autorización

Pruebas negativas de: token ausente, expired, aud incorrecta, issuer incorrecto, rol distinto, recurso ajeno, tenant incorrecto, política caducada, petición repetida y body malformado. Pruebas positivas con rutas autorizadas y logs redaccionados. Fail-closed cuando el motor de políticas no responde, salvo endpoints públicos explícitos.

Fuentes: [Gobernanza institucional](https://desarrollo-tamv-online-network.vercel.app/quienes-somos), [Matriz de trazabilidad](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/09-matriz-trazabilidad).
