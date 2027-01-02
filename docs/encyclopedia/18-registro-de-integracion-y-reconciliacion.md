# 18. Registro de integración y reconciliación

> Este capítulo registra cómo se pasó de la estructura heredada a la estructura canónica. Es el único lugar donde se documentan decisiones de fusión, numeración y conflictos.

## 18.1 Reglas aplicadas

- **Capítulos canónicos:** 00 a 17 (dieciocho capítulos del cuerpo). El capítulo 17 es el perfil HCU, asignado porque el número 12 ya pertenece a Taxonomías alternativas.
- **Capítulo 19:** secciones heredadas sin integrar. Sale de este capítulo solo tras revisión.
- **Capítulo 20:** citas, referencias y anexos heredados como material no canónico.
- **Número más alto:** ante discrepancias de conteo o numeración se usa el valor más alto y se registra la decisión.
- **Calificación HCU:** la semilla histórica (6 dominios) y el perfil federativo sintético (7 dominios) se nombran siempre por separado.

## 18.2 Archivos heredados fusionados en el capítulo 20

| Archivo original | Anexo | Secciones pendientes en capítulo 19 |
|---|---|---|
| `00-prefacio-y-metodologia.md` | 20.1 | 28 |
| `01-taxonomia-ecosistema.md` | 20.2 | 17 |
| `02-arquitectura-heptafederada-y-variantes.md` | 20.3 | 17 |
| `03-entidades-modulos-subproyectos.md` | 20.4 | 19 |
| `04-librerias-estandares-referencias.md` | 20.5 | 13 |
| `05-matriz-trazabilidad-evidencia.md` | 20.6 | 15 |
| `06-guia-consulta-usuarios.md` | 20.7 | 11 |
| `07-estado-madurez-y-glosario.md` | 20.8 | 16 |
| `08-inventario-fisico-corpus.md` | 20.9 | 8 |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 20.10 | 11 |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 20.11 | 8 |
| `11-doctrina-verificacion-operativa.md` | 20.12 | 12 |
| `16-arquitectura-multiuniverso.md` | 20.13 | 2 |

Recuperación: los archivos originales están en la etiqueta git `archivo-enciclopedia-antes-unificacion-2026-12-05`.

## 18.3 Conflictos abiertos que no se resuelven aquí

- **C-022 (resuelto en su atribución el 2026-12-05):** DOI `10.5281/zenodo.19436662` corresponde al informe «Compendium of Technological Sovereignty» según el perfil ORCID del titular. La evaluación de Isabella es `10.5281/zenodo.20606360` (versión `20606361`). Pendiente: verificación externa en Zenodo y corrección de fuentes internas.
- **C-049:** declaración de cierre "100 %" no ejecutada.
- **C-051 (resuelto el 2026-12-05):** `data/operations/memory.json` tiene 41 registros con IDs únicos, verificado con conteo directo. El snapshot local de 42 no se adopta, según la decisión del análisis de brecha de 2026-12-03.

## 18.4 Decisiones pendientes del propietario

- Confirmar que el capítulo 18 es el registro de integración (interpretación de la instrucción de fusión).
- Aprobar o ajustar los destinos propuestos del capítulo 19.

## 18.5 Registro de implementación y CI — 31 de diciembre de 2026

### Alcance y procedencia

Este registro documenta una intervención técnica sobre el repositorio canónico actual `AnubisVillasenor1/desarrollo-tamv-online-network`. Es un corte histórico de seguimiento, no una declaración de cierre del proyecto ni una prueba de despliegue. Los estados de CI deben volver a consultarse contra el SHA de cada ejecución antes de tomar una decisión de liberación.

### Cambios registrados

| PR | Área | Cambio descrito | Estado de integración |
|---|---|---|---|
| [#129](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/129) | BookPI / presentación | Comprobación independiente del digest y sincronización de la presentación ejecutiva generada. | No consta fusionado en el corte histórico del 31 de diciembre de 2026. |
| [#130](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/130) | Worker ML de Isabella | La confirmación de finalización debe indicar `status=COMPLETED` y el mismo `jobId`; se añade una regresión para rechazar una confirmación incongruente. | No consta fusionado en el corte histórico del 31 de diciembre de 2026; Quarantine Guard requiere revisión independiente. |
| [#131](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/131) | CI | Evita superar el límite de tamaño del resumen de GitHub Actions; conserva el informe completo como artefacto mediante una acción fijada por SHA. | No consta fusionado en el corte histórico del 31 de diciembre de 2026. |
| [#132](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/132) | Dependencias / CI | Retira el SDK `mem0ai` no referenciado en el código inspeccionado y su árbol Zod 3 asociado; incluye ajustes de plantilla de entorno, contrato de build y presentación generada. | No consta fusionado en el corte histórico del 31 de diciembre de 2026; requiere validación de la punta actual. |
| [#133](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/133) | Contrato de build / documentación | Corrige la aserción obsoleta del contrato de build, sincroniza la presentación y declara `DATABASE_URL_UNPOOLED` en la plantilla de entorno. | No consta fusionado en el corte histórico del 31 de diciembre de 2026; puede solaparse con cambios incluidos en #132. |

### Evidencia de CI y límites

Al corte histórico del 31 de diciembre de 2026 se observó una aprobación de la auditoría de dependencias de producción en una ejecución de PR #132, además de resultados satisfactorios reportados para la generación de SBOM y la validación de integración de Undermind/Red Hat. Ese corte **no** acreditaba que todas las ejecuciones de entonces hubieran terminado correctamente: build, typecheck y suites integrales quedaron pendientes de confirmación en el reporte de seguimiento.

- **Quarantine Guard:** puerta de revisión independiente; no debe omitirse ni neutralizarse para conseguir un verde artificial.
- **Vercel:** se observó un bloqueo por límite de compilaciones. No equivale a un error de compilación ni prueba que el despliegue haya terminado.
- **Producción (corte histórico del 31 de diciembre de 2026):** en ese corte este registro no acreditaba un smoke test posterior al despliegue ni confirmación de fusión de estos PR. La actualización fechada el 1 de enero que sigue confirma las fusiones en `main`, pero no aporta por sí misma verificación productiva.
- **Dependencia Mem0 (pendiente en el corte histórico):** la eliminación del SDK se justificó por ausencia de referencias detectadas en el código inspeccionado y por el árbol de dependencia vulnerable observado. Antes de la fusión, el plan era revisar imports, carga dinámica, scripts, variables de entorno y cualquier integración REST independiente que pudiera existir; esta anotación histórica no afirma que esa revisión siga pendiente.
- **Presentación generada:** el Markdown y HTML son artefactos derivados; su validez depende de la comparación con el generador y la prueba de sincronización, no de la edición manual aislada.

### Criterios para avanzar al corte histórico del 31 de diciembre de 2026

1. Reconsultar los checks asociados al SHA actual de cada PR y resolver los fallos reproducibles.
2. Ejecutar typecheck, pruebas completas y build de producción sobre el mismo candidato.
3. Obtener la revisión independiente requerida por Quarantine Guard.
4. Resolver el solapamiento entre #132 y #133 antes de integrar, conservando una sola fuente canónica para cada corrección.
5. Aplicar las migraciones solo con el procedimiento de preflight y el entorno autorizados; no se deduce que estos cambios requieran una migración nueva.
6. Tras la integración, ejecutar smoke tests del deployment y registrar URL, SHA desplegado, fecha, resultado y límites.

**Clasificación de madurez del corte histórico del 31 de diciembre:** había documentación y cambios propuestos registrados, algunas comprobaciones parciales y no se había demostrado la integración ni la producción en ese corte. La actualización siguiente confirma la integración posterior de los cinco PR en `main`, pero sigue sin demostrar validación productiva. Aplica la regla TAMV: `ESPECIFICADO ≠ IMPLEMENTADO ≠ VALIDADO ≠ INTEGRADO ≠ EN PRODUCCIÓN ≠ EXTERNO-VERIFICADO`.

### Actualización de integración — 1 de enero de 2027

El cuadro anterior conserva deliberadamente el corte histórico del 31 de diciembre. La consulta posterior de GitHub confirma que los cinco PR se integraron en `main`; la fusión acredita integración de código, no despliegue ni validación productiva.

| PR | Fusionado (UTC) | Commit de merge |
|---|---|---|
| [#129](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/129) | 2027-01-01 08:10:32 | [`1740a9369cc39916445453d50041bfaf5d968d3f`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/1740a9369cc39916445453d50041bfaf5d968d3f) |
| [#130](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/130) | 2027-01-01 08:19:33 | [`762dbb0e9c090d06aefe4e133a7978567750a8db`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/762dbb0e9c090d06aefe4e133a7978567750a8db) |
| [#131](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/131) | 2027-01-01 08:18:07 | [`0ad1fd75175add6053b6ce90ebd1a517f15a5da1`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/0ad1fd75175add6053b6ce90ebd1a517f15a5da1) |
| [#132](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/132) | 2027-01-01 08:09:02 | [`6dcb28e145fc6cf11343edf2a92646058614c825`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/6dcb28e145fc6cf11343edf2a92646058614c825) |
| [#133](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/133) | 2027-01-01 08:17:18 | [`b450eb03edc872e7822acd3dfed9193774c8d6e6`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/b450eb03edc872e7822acd3dfed9193774c8d6e6) |

**Verificación de liberación al corte de esta actualización:** no se acredita un smoke test posterior al despliegue ni un SHA productivo. Vercel rechazó nuevas compilaciones por el límite diario del plan (`api-deployments-free-per-day`); ese bloqueo no demuestra que el build falle ni permite afirmar que la versión esté desplegada. Los checks de cada candidato deben leerse desde sus propias ejecuciones y SHA.
