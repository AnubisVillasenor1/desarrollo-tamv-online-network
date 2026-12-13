# Nanolize en Isabella y TAMV

Adaptación nativa de la idea de verificación del artículo «Nanolize Code with Agents»: hacer más pequeño un código sin cambiar lo que hace, y no aceptar el resultado sin comprobarlo. No reproduce los agentes ni las cifras del artículo; implementa el arnés de verificación.

## Uso

```bash
pnpm nanolize examples/nanolize/forum-offset
```

La carpeta contiene `baseline.mjs` (referencia), `candidate.mjs` (propuesta) y `cases.json` (nombre de la función exportada y argumentos).

## Qué garantiza

1. La conducta esperada se observa en la referencia y se congela con huella antes de juzgar el candidato.
2. El comparador se prueba con centinelas: debe aceptar un resultado igual y rechazar uno distinto.
3. Veredictos: `succeeded`, `completed_with_gaps` (pasa, pero con huecos declarados) y `delivered_with_failures`.
4. El veredicto queda atado a la huella del candidato; si el código cambia, deja de valer.
5. Cortafuegos por rol: quien escribe no ve los casos, quien diseña los casos no ve el candidato y quien controla no ve ninguno de los dos.
6. Se señalan importaciones y capacidades nuevas (procesos, archivos, red, código dinámico, entorno).

## En Isabella

La skill `skill.nanolize` y la ruta `POST /api/v1/isabella/nanolize/analyze` hacen **sólo análisis estático**. El código nunca se ejecuta desde una petición web.

## Límites

- Los casos sólo prueban lo que cubren; no demuestran equivalencia general.
- El proceso hijo hereda un entorno vacío y tiene límite de tiempo, pero **no es un sandbox**: ejecuta sólo código revisado.
- El conteo de tokens es aproximado (cuatro caracteres por token).
- El cortafuegos entrega vistas distintas; no impide que una misma persona lea los archivos.
