# HCU Legal Reasoning Map — integración TAMV

**Estado:** prototipo de integración en revisión; plantilla demostrativa, no producto jurídico validado.  
**Versión del contrato de datos:** `tamv-hcu-legal-reasoning/v1`.  
**Fuente conceptual:** descripción aportada por el usuario sobre un grafo circular que organiza recursos, pruebas, reglas, valoraciones y decisión. El HTML interactivo original no fue incluido en el mensaje; esta integración reproduce los conceptos descritos, no el código ni el diseño exacto del prototipo externo.

## Objetivo

Incorporar al Observatorio HCU de TAMV una vista de razonamiento jurídico que aproveche el mapa de nodos y relaciones ya existente sin alterar los perfiles históricos del HCU ni presentar una reconstrucción analítica como si fuera el expediente judicial original.

La vista organiza cinco sectores:

1. Recursos y peticiones.
2. Elementos probatorios.
3. Normas y estándares.
4. Valoraciones judiciales.
5. Decisión.

Las relaciones deben tener semántica tipada: fundamento normativo, evaluación probatoria, contraste, objeción, respuesta judicial o hipótesis analítica. No se debe interpretar toda arista como apoyo positivo.

## Contrato de evidencia

Cada nodo y relación debe poder contener una referencia de procedencia: identificador del documento, página, párrafo o apartado, cita textual y URL. Los valores vacíos de la semilla indican que el contenido aún no se ha vinculado a una sentencia; no deben sustituirse por citas inventadas.

Estados recomendados:

- `verified-source`: pasaje localizado en una fuente primaria y revisado.
- `source-attached`: existe una referencia, pendiente de revisión.
- `analyst-interpretation`: interpretación identificada como tal.
- `hypothesis`: hipótesis de lectura no validada.
- `unverified`: afirmación sin respaldo suficiente.
- `disputed`: contradicción registrada, no resuelta.

La UI debe mostrar el estado junto a cada nodo y arista. El mapa no debe calcular ni exhibir una puntuación de culpabilidad, inocencia o corrección jurídica a partir de conectividad.

## Integración con HCU existente

- Mantener el grafo HCU general y el perfil federativo sintético sin mezclarlos semánticamente con un expediente.
- Versionar el nuevo contrato de datos por separado.
- Reutilizar la navegación HCU (selección, inspección, filtros y lectura de procedencia) en una ruta especializada.
- La disposición circular es una proyección de lectura adicional; no reemplaza el lienzo 3D ni transforma coordenadas del HCU en una secuencia temporal.
- La importación futura debe validar IDs únicos, tipos de relación, nodos de origen/destino existentes, límites de tamaño y URLs HTTP(S).
- Los pasajes originales deben conservarse con localizadores estables; un resumen generado por IA nunca sustituye la cita de la fuente primaria.

## Plantilla inicial

`data/seed/hcu-legal-reasoning-prototype.json` incluye cinco grupos y nodos/aristas de demostración sin hechos de un caso real. Está deliberadamente marcada como `demonstration-template`; no representa la sentencia de Dani Alves ni verifica las afirmaciones del texto de redes sociales aportado.

## Flujo de trabajo propuesto

1. Adjuntar la sentencia íntegra desde una fuente oficial o el PDF exacto.
2. Extraer citas con página/segmento y hash del archivo original.
3. Separar afirmaciones, evidencia, norma, razonamiento judicial y resolutivos.
4. Registrar cada arista como apoyo, objeción, contraste, respuesta o fundamento.
5. Ejecutar validación estructural y revisar enlaces huérfanos.
6. Mostrar mapa y panel «Relaciones y pasajes de la sentencia».
7. Someter la reconstrucción a revisión humana especializada antes de publicar.
8. Versionar dataset, procedencia, revisiones y cambios; mantener visible el carácter analítico.

## Límites actuales

Esta primera entrega establece el contrato semántico y una semilla de integración. No ingiere PDFs, no consulta bases jurídicas, no verifica jurisprudencia, no constituye asesoría legal y no certifica una reconstrucción de una sentencia concreta. La implementación visual interactiva debe integrarse y probarse con el HTML original y con una sentencia primaria disponible.
