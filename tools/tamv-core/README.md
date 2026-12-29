# TAMV Core 0.1

Núcleo ejecutable de TNIR + TINA + BookPI: decisiones `noul`, `choice` y `score` con inferencia
local (llama.cpp mediante node-llama-cpp), sin Ollama ni llamadas HTTP para inferir.

## Uso
    npm ci                # requiere Node 22+; descarga paquetes una vez
    npm test              # requiere además: pip install gguf numpy
    npm run build
    npm run decide -- --model /ruta/modelo.gguf --request examples/ticket.json

Los pesos NO vienen incluidos: usa un modelo GGUF de instrucciones compatible y revisa su licencia.
Para fijar los pesos, pasa `expectedSha256` a `LlamaDecisionProvider.load`.

## Qué hace
| Archivo | Función |
| --- | --- |
| contracts.ts | Entradas validadas con Zod (2–26 opciones, 2–10 niveles) |
| probability.ts | Rechaza distribuciones incompletas; score = Σ i·p; sin valores de relleno |
| llama-provider.ts | Inferencia local, cola de concurrencia, huella del modelo, sin recorte silencioso |
| engine.ts | Límite de tiempo y registro de éxitos y fallos (hashes, no el texto) |
| bookpi.ts | Cadena de hashes, checkpoint firmado Ed25519, pruebas de inclusión Merkle |
| tina.ts | Autorización por rol; aprobación humana de un solo uso, ligada a parámetros |
| image.ts | Firma, tipo, tamaño y SHA-256 de PNG/JPEG/WEBP |

## Límites
- Probado con un modelo de **pesos aleatorios**: demuestra que la tubería funciona, no que acierte.
- Probabilidades **sin calibrar**. No las uses como certeza.
- **No hay visión**: la imagen se valida y se le calcula hash, pero no se interpreta.
- TINA no autentica identidades: el llamador debe entregar un `Principal` ya autenticado.
  Las aprobaciones viven en memoria.
- Un solo proceso escritor por archivo de BookPI. Sin un checkpoint guardado fuera del equipo,
  quien controle el disco puede reescribir toda la cadena.
- Solo probado en Linux x64 sin GPU.
