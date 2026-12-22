# Isabella AI, HCU, MSR, CEV y TPVA: ámbitos no intercambiables

## Isabella y sus fronteras

La enciclopedia separa **agente de la app**, **runtime nativo ML tabular** y **Terminus V6 en otro repositorio**. El runtime tabular documenta regresión logística, evaluación holdout y aprobación de modelos. No equivale a entrenamiento de modelo conversacional o IA general. La documentación técnica advierte que la aprobación de la aplicación no constituye firma CROWN ni autosupervisión completa. Terminus V6 se registra como borrador sujeto a revisión humana y con orquestación de LLM externos declarada en su propia fuente. [Fuente técnica](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos).

## Hyper Core Turbo: inserción controlada PROPUESTA

No anunciar aceleración ya lograda. Insertar un orquestador **después** de autorización, con límites de costo/tiempo/recursos y cancelación. Sus adaptadores realizan sólo operaciones declaradas; la caché incorpora `actor permissions fingerprint`, tenant, versión de política/datos y fecha de expiración. Prohibir caché para respuestas sensibles si no se puede demostrar aislamiento. Medir P50/P95/P99 y throughput por trabajo antes/después.

## HCU

Dos inventarios diferentes: semilla histórica de **seis dominios, 26 átomos y 8 hiperaristas**, y perfil federativo sintético de siete dominios descrito en el capítulo técnico. Son modelos y hipótesis de simulación, no equivalencia automática ni mediciones territoriales independientes. Sus parámetros y métricas no deben publicarse como predicciones causales comprobadas. No confundir perspectiva CSS/canvas 2D con motor WebGL 3D probado.

## MSR v2

Se documentan canonicalización, firmas Ed25519, recibos, Merkle, políticas y API transaccional con outbox. Límites expresos: tenant fijo, dispatcher duradero pendiente, tests reales PostgreSQL de concurrencia pendientes, checkpoint local `PREPARED` sin anclaje externo, no consenso distribuido, no CROWN total. El subconjunto de RFC 8785 no es conformidad plena. [Fuente](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos).

## Tres verificadores: nunca colapsar significados

| Subsistema | Qué permite sostener | Qué NO permite sostener |
|---|---|---|
| CEV | estructura e integridad de payload | verdad, autoría, firma, timestamp confiable |
| TPVA | integridad y firma de recibo según clave aportada | certificación externa, emisión productiva, identidad de titular por sí misma |
| MSR | recibo, estado y prueba local según contrato | consenso, root independiente, anclaje blockchain automático |

## Pruebas recomendadas

- CEV: canonical data, alteración de 1 byte, campos faltantes y límites de body.
- TPVA: firma válida, clave equivocada, payload alterado, status desconocido y versión incompatible.
- MSR: reintento idempotente, transacción fallida/outbox rollback, dos escritores simultáneos, recolección/retención, checkpoint local vs externo.
- Isabella: consentimiento, dataset de entrenamiento, segregación, aprobación, evaluación de sesgo y límites de salida.
- CROWN: integración por frontera, políticas cambiadas y denegación ante fallos de dependencia.
