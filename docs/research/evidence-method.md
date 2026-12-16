# Método de evidencia y revisión bibliográfica

## Clases de fuente

| Clase | Uso permitido | No permite afirmar |
|---|---|---|
| Estándar o documentación primaria | Definir protocolo, contrato o práctica | Que TAMV cumple el estándar |
| Artículo revisado por pares | Sustentar hallazgo dentro del método y muestra del estudio | Efectividad universal o implementación local |
| Preprint | Identificar resultados o propuestas aún no necesariamente arbitrados | Revisión por pares |
| Informe/whitepaper | Contextualizar una propuesta o evaluación | Certificación independiente |
| Repositorio/código de tercero | Identificar software, versión y licencia publicada | Que esté integrado en TAMV |
| Evidencia del proyecto | Demostrar un hecho acotado del repositorio o entorno | Verdades fuera del alcance observado |
| Declaración del proyecto | Describir intención, política o decisión | Implementación o corroboración externa |
| Evaluación de tercero | Respaldar solo el alcance que realmente evaluó | Certificación más amplia que el informe |

## Madurez de cada referencia

Cada registro debe separar los siguientes campos; uno no implica otro:

- metadatos importados;
- metadatos cotejados con página editorial/primaria;
- resumen consultado;
- texto completo leído;
- PDF disponible;
- derecho de almacenamiento/redistribución revisado;
- método y limitaciones examinados;
- cita revisada para la versión/estilo de publicación.

## Madurez de afirmaciones técnicas

1. `proposed`
2. `specified`
3. `implemented`
4. `locally_tested`
5. `integrated`
6. `deployed_verified`
7. `independently_evaluated`

Conservar también `failed`, `blocked`, `unknown`, `stale` y `retired`. Para cada cambio de estado registrar fuente, ubicación, commit, comando, salida, entorno, responsable y revisor.

## Revisión de agentes e Isabella

Para un test de agente describir: componente atacable, origen del input no confiable, herramienta/argumento, recurso, precondición, resultado de seguridad, utilidad de la tarea, modelo/versión, entorno, logs y límites. Medir simultáneamente fallos de seguridad y bloqueos excesivos de tareas legítimas. No declarar inmunidad universal frente a prompt injection.

## Seguridad de identidad y federación

Probar, según protocolo, emisor, audiencia, firma, expiración, estado/nonce, rotación de claves, revocación y autorización por objeto/tenant. La prueba formal de un protocolo no certifica a un proveedor ni a una configuración desplegada. Identidades federadas se deben vincular por los identificadores del protocolo aplicable; no confiar únicamente en email o en roles enviados por el cliente.

## Evidencia criptográfica

Separar:
- integridad del dato;
- control de la clave privada;
- identidad del titular de la clave;
- autenticidad y autoridad de la fuente;
- completitud del registro;
- orden y consistencia;
- timestamp confiable;
- anclaje externo/testigos;
- operación federada.

Una firma acredita una relación matemática con una clave. Para atribuirla a una persona u organización hace falta validar el vínculo de la clave. Ninguno de estos mecanismos prueba por sí solo la veracidad científica del contenido.

## Audit cards y revisión externa

Registrar identidad/experiencia del auditor, sistema y versión, alcance, método, acceso/recursos, integridad del proceso, conflictos de interés, restricciones, revisión, fecha, hallazgos, evidencias y limitaciones. Una revisión interna o comunitaria debe llevar su denominación exacta y no presentarse como peer review académico cuando no lo sea.
