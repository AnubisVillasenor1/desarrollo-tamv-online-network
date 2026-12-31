# TAMV Sonic Engine — implementación y validación v0.2.0

## Implementado en esta entrega

1. Contratos comunes `GenerationRequest`, `AudioBuffer`, `GenerationResult` y protocolo `MusicBackend`.
2. Registro extensible en runtime mediante `register_backend(name, factory)`; los adaptadores personalizados deben exponer `generate(request)` y devolver `AudioBuffer`.
3. Adaptadores con importación diferida para Transformers/MusicGen, AudioCraft/MusicGen, Diffusers/Stable Audio y Stable Audio Tools.
4. Magenta RealTime se registra explícitamente como interfaz pendiente. No se presenta como generación offline funcional.
5. Procesamiento de audio: normalización de pico, fundidos y composición por segmentos con crossfade. Las frecuencias de muestreo y canales incompatibles se rechazan, sin resampling silencioso.
6. Exportación WAV PCM16 mediante archivo temporal y reemplazo atómico.
7. Metadatos JSON con solicitud, modelo, motor, duración, tasa de muestreo, canales y SHA-256 del WAV.
8. Ledger JSONL enlazado por hashes con rutina de verificación.
9. CLI con `generate` y `backends`.
10. Pruebas unitarias de validación, exportación, traversal de nombre, composición, fundidos, registro personalizado, ledger y adaptador pendiente.

## Validación ejecutada

- `python -m pytest -q`: 10 pruebas aprobadas.
- `python -m compileall -q tamv_sonic`: correcto.
- La instalación editable vía `pip install -e . --no-deps` no pudo completarse porque el entorno no tiene acceso a Internet y pip intentó resolver `setuptools>=68` desde PyPI. No se interpreta como fallo de código, pero la instalación de paquete queda pendiente de verificar en un entorno con build dependencies disponibles.
- No se descargaron pesos ni se ejecutó inferencia real con modelos externos. La disponibilidad de GPU, licencias, versiones y memoria no se ha validado.

## Riesgos y limitaciones restantes

- Los adaptadores dependen de versiones y contratos upstream que deben validarse en una matriz de versiones soportadas.
- Magenta RealTime necesita una implementación basada en su API de streaming real.
- No están implementados MIDI, stems, edición no destructiva, masterización ni sincronización de vídeo.
- El ledger es detección de manipulación accidental/alteraciones de registros enlazados, no firma digital ni almacenamiento inmutable. En despliegues concurrentes o distribuidos debe sustituirse o respaldarse con almacenamiento transaccional.
- `register_backend` modifica el registro del proceso; la aplicación integradora debe registrar plugins de confianza al iniciar y no aceptar código/fábricas suministradas por usuarios finales.
- El WAV y el sidecar se reemplazan en operaciones separadas; para sistemas de auditoría estricta se recomienda escribir en un directorio temporal de artefactos y publicar un manifiesto de commit tras verificar ambos.
- No se declara certificación de producción hasta pasar pruebas de integración con cada proveedor, revisión de licencias, pruebas de carga y controles de seguridad del despliegue.
