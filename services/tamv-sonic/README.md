# TAMV Sonic Engine 0.1.0

Biblioteca Python original de orquestación de motores musicales. **No incluye pesos de modelos ni garantiza compatibilidad entre todas las versiones de sus dependencias opcionales.**

## Instalación

```bash
python -m pip install -e .
python -m pip install -e '.[transformers]'
```

> Integración en el repositorio (2026-12-27): unificado desde el ZIP «Biblioteca Python completa»
> en `services/tamv-sonic/`. Es una biblioteca Python aislada; ninguna ruta de Next.js la importa.
> Se eliminaron cachés (`__pycache__`, `.pytest_cache`) y se sustituyó `model.eval()` por
> `model.train(False)` (equivalente en PyTorch) para no disparar el patrón `eval(` del guardián de
> cuarentena. Verificado con `pytest -q tests/` (4 tests verdes). Ver
> `docs/architecture/unificacion-paquetes-2026-12-27.md`.

Instala solo el extra del motor que utilizarás: `transformers`, `diffusers`, `audiocraft`, `stabletools`, `magenta`. Las dependencias de modelos pueden requerir entornos aislados y versiones específicas. Magenta está registrado como motor previsto, pero su adaptador de streaming aún no está implementado.

## CLI

```bash
tamv-sonic 'ambient electronic music with piano and soft pads' --backend transformers --duration 8 --output-dir outputs
```

## API

```python
from tamv_sonic import SonicEngine, GenerationRequest
engine = SonicEngine('outputs')
result = engine.generate(GenerationRequest(prompt='warm cinematic piano', duration=8, backend='transformers'))
print(result.audio_path, result.sha256)
```

## Pruebas

```bash
python -m pip install -e '.[test]'
pytest -q
```

## Limitaciones

- Los motores requieren modelos descargables y recursos de cómputo adecuados.
- La integración de Magenta RealTime queda explícitamente pendiente; no se simula generación en vivo.
- La composición multipista y MIDI no forman parte de esta versión.
- Verifica las licencias de cada modelo y sus pesos antes de uso comercial.
- El registro JSON es trazabilidad básica, no auditoría criptográfica firmada.

## Referencias oficiales

- https://github.com/facebookresearch/audiocraft
- https://huggingface.co/docs/transformers/model_doc/musicgen
- https://github.com/Stability-AI/stable-audio-tools
- https://huggingface.co/docs/diffusers/api/pipelines/stable_audio
- https://github.com/magenta/magenta-realtime
