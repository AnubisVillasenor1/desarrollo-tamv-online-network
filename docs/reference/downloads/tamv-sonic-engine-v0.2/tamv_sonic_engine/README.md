# TAMV Sonic Engine 0.2.0

Biblioteca Python independiente y modular para orquestar adaptadores de generación musical, componer segmentos de audio, exportar WAV y registrar procedencia. Es una capa de integración: **no entrena modelos ni incluye sus pesos**.

## Funciones y estado real

- **Transformers / MusicGen:** adaptador de inferencia local; requiere instalar el extra y descargar un modelo compatible.
- **AudioCraft / MusicGen:** adaptador de inferencia local; sus dependencias pueden requerir un entorno específico.
- **Diffusers / Stable Audio:** adaptador de pipeline Stable Audio; sujeto a compatibilidad de modelo, versión y hardware.
- **Stable Audio Tools:** adaptador de inferencia por difusión.
- **Magenta RealTime:** registrado como interfaz prevista, pero no tiene adaptador funcional. La API de generación offline lanza `NotImplementedError` para evitar simular soporte.
- **Procesamiento:** normalización de pico, fundidos, composición de segmentos con crossfade y exportación WAV PCM16.
- **Gobernanza:** JSON lateral por resultado, SHA-256 del audio y ledger JSONL enlazado por hashes.

El ledger detecta modificaciones de registros, pero no es una firma digital ni protege frente a un atacante que pueda reescribir el ledger completo. Para despliegues multiworker, usar un almacén transaccional o serializar escrituras externamente.

## Instalación

```bash
python -m pip install -e '.[test]'
pytest -q
python -m pip install -e '.[transformers]'
```

Instala únicamente el extra requerido. AudioCraft, PyTorch, Diffusers y los modelos pueden tener requisitos de sistema, GPU, licencia y versiones que cambian con el tiempo.

## CLI

```bash
tamv-sonic backends
tamv-sonic generate 'cinematic orchestral music with piano' --backend transformers --duration 8 --seed 42 --output-dir outputs
```

## API Python

```python
from tamv_sonic import SonicEngine, GenerationRequest

engine = SonicEngine('outputs')
request = GenerationRequest(
    prompt='warm cinematic piano with soft strings',
    backend='transformers', duration=8, seed=42,
)
result = engine.generate(request, 'demo.wav')
print(result.audio_path, result.sha256)
```

## Composición de segmentos

```python
import numpy as np
from tamv_sonic import SonicEngine, GenerationRequest

engine = SonicEngine('outputs')
segments = [
    (np.zeros(32000, dtype=np.float32), 32000),
    (np.zeros(32000, dtype=np.float32), 32000),
]
result = engine.compose(
    segments,
    GenerationRequest(prompt='two-section composition', duration=2),
    filename='composition.wav', crossfade=0.25, fade_in=0.05, fade_out=0.1,
)
```

Los segmentos deben compartir frecuencia de muestreo y número de canales. No se realiza resampling implícito para evitar cambios silenciosos en el audio.

## Estructura

- `tamv_sonic/models.py`: solicitudes, resultados y contrato común.
- `tamv_sonic/backends/`: adaptadores opcionales con importación diferida.
- `tamv_sonic/audio/processing.py`: normalización, fundidos y composición.
- `tamv_sonic/governance/ledger.py`: hash SHA-256 y ledger enlazado.
- `tamv_sonic/core.py`: orquestación, exportación atómica y metadatos.
- `tests/`: pruebas unitarias sin descargar modelos.

## Límites conocidos

1. Las pruebas unitarias no demuestran que las inferencias externas funcionen en este equipo; los pesos no se descargan durante los tests.
2. Magenta RealTime requiere un adaptador de sesión/streaming específico y queda pendiente.
3. MIDI, separación de stems, edición no destructiva y masterización no se implementan en esta biblioteca.
4. El ledger local no es un registro distribuido, no está firmado y necesita protección de acceso y backup.
5. Revisa licencias y restricciones de cada modelo antes de uso comercial.

## Referencias oficiales

- https://github.com/facebookresearch/audiocraft
- https://huggingface.co/docs/transformers/model_doc/musicgen
- https://github.com/Stability-AI/stable-audio-tools
- https://huggingface.co/docs/diffusers/api/pipelines/stable_audio
- https://github.com/magenta/magenta-realtime
