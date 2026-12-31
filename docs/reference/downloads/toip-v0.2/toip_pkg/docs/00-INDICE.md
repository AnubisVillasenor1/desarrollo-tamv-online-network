# TOIP · TAMV Origin Integrity Protocol — Documentación 0.2

**Titular:** TAMV Online Network · **Versión del protocolo:** 0.2 · **Fecha:** 24 de diciembre de 2026
**Estado:** especificación y prototipo de referencia. No es una infraestructura certificada ni desplegada.

| Documento | Contenido |
| --- | --- |
| 01-CONCEPTUAL-FILOSOFICO | Visión, ideales, misión, principios, motivos y repercusiones |
| 02-PROTOCOLO | Definiciones, requisitos normativos, tipos de registro, algoritmos, estados de verificación |
| 03-ARQUITECTURA | Blueprint, componentes, flujos, límites de confianza, árbol del proyecto |
| 04-API | Interfaz HTTP y de biblioteca |
| 05-FORMATOS-JSON | Formato de cada registro, con ejemplos generados por el código |
| 06-INTEGRACION-TAMV | Unificación propuesta con BookPI, MSR, Isabella, HAAL, TINA y el monorepo |
| 07-SEGURIDAD | Modelo de amenazas, límites y requisitos de producción |
| 08-PRUEBAS | Matriz de pruebas automatizadas y su resultado |
| 09-HOJA-DE-RUTA | Etapas, criterios de aceptación y pendientes |

## Estados de verificación usados en toda la documentación

| Estado | Significado |
| --- | --- |
| Identificado | Se conoce el componente por la descripción del autor |
| Propuesto | Hay diseño de integración, sin código acoplado |
| Comprobado | Implementado y ejecutado en el prototipo con pruebas |
| Validado | Probado en el entorno real con criterios de aceptación |

## Estado real de este paquete

- **Comprobado (66 pruebas aprobadas):** serialización canónica, firmas Ed25519, hashes SHA-256 y SHA-512, genealogía documental, regla PNSAO, árbol de Merkle con pruebas de inclusión, log append-only con cadena de hashes, verificación de contenido, puntos de control firmados, capa de afirmaciones (SPE) de línea base, API HTTP de extremo a extremo, vectores de prueba reproducibles.
- **Propuesto:** adaptadores a BookPI y MSR (existen como interfaces y dobles de prueba), integración con Isabella/HAAL, perfil poscuántico, anclaje externo.
- **Identificado, no auditado:** los módulos del repositorio desarrollo-tamv-online-network. El repositorio no pudo abrirse durante este trabajo; ninguna ruta o API del repo se da por existente.
- **No implementado:** marca de agua, análisis semántico probabilístico, gestión empresarial de identidades, revocación de claves, sello de tiempo de terceros.
