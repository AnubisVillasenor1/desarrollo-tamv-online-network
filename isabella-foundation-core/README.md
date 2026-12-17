# Isabella Foundation Core — TAMV Online Network

## Alcance y estado

Este paquete implementa una base experimental y reproducible para Isabella Cero / Terminus Ω-Foundational: un Transformer MoE heptafederado en PyTorch, BPE Byte-Level entrenable, preentrenamiento causal desde cero, DPO y GRPO por separado, curación TPG/BookPI, firmas Ed25519, raíz Merkle, selección de fuentes DivFedQPL y API HTTP autenticada.

**No contiene pesos ya entrenados**, corpus privado, claves privadas, un clúster GPU ni una conexión ya desplegada a PostgreSQL/BookPI/vLLM. El código puede entrenar un modelo pequeño con hardware accesible; eso no hace que el modelo resultante tenga calidad competitiva ni que esté certificado.

Contrato de honestidad:
SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ INTEGRATED ≠ VERIFIED ≠ DEPLOYED ≠ PRODUCTION.

## Instalación

Requiere Python 3.11 o posterior.

    cd isabella-foundation-core
    python -m pip install -e ".[test,api]"
    python -m pytest tests -q

Para entrenar el modelo y el tokenizador:

    python -m pip install -e ".[train]"

El CI general puede instalar dependencias de tests/API sin arrastrar PyTorch. El workflow de entrenamiento instala PyTorch explícitamente y ejecuta las pruebas del modelo.

## Módulos

- canon/tpg_bookpi_ingestor.py: JSONL con derechos declarados, consentimiento, procedencia, tamaño acotado, detección conservadora de secretos, deduplicación SHA3-512, raíz Merkle y manifiesto encadenado firmado con Ed25519. Si falta cryptography o la clave privada, la ingesta firmada falla; no existe firma HMAC que finja ser Ed25519.
- model/architecture.py: RMSNorm, GQA, RoPE, SwiGLU, siete expertos especializados F1–F7 y un experto compartido siempre activo, enrutamiento top-k, sesgo de balanceo y calibración RHND. RHND solo ajusta logits; no reemplaza CROWN ni autoriza acciones.
- tokenizer/train_isabella_tok.py: entrena Byte-Level BPE auténtico con tokenizers; no tiene fallback de lista de palabras etiquetado falsamente como BPE.
- training/pretrain_causal_lm.py: siguiente-token learning, checkpoint atómico, hash SHA-256 y enlace al hash del tokenizador. El estado trained_checkpoint_requires_evaluation no significa calidad validada.
- training/align_crown_dpo.py: DPO pareado con modelo de referencia y máscaras de tokens de respuesta.
- training/align_crown_grpo.py: surrogate GRPO con ventajas por grupo, recorte de ratio y penalización KL. Los scores proceden de verificadores externos; el módulo no inventa recompensas.
- canon/: TPG y evidencia BookPI.
- federation/divfedqpl.py: selección de fuentes por divergencia de predicado, equivalencia declarada, estado de digest y coste; filtros con AST tipado y operadores join, union, left_join y filter. Las reescrituras potencialmente sensibles a multiplicidades se limitan a semántica SET.
- governance/primus.py: umbrales de PRIMUS, fencing de época y gate intent/evidence en memoria de proceso. No sustituye una política firmada ni un ledger distribuido.
- api/app.py: FastAPI autenticada, endpoint de capacidades, preview de curación no persistente y selección federada de fuentes (planificación, no consultas a endpoints).
- inference/local_runtime.py: inferencia greedy local desde checkpoint validado. No es adaptador de producción vLLM ni pasa por sí sola una acción por CROWN.

## Curación e ingesta

Cada línea JSONL debe contener doc_id, text, source_uri, license_spdx, federation_scope, consent_verified y provenance_chain. consent_verified=true es una afirmación del importador, no una comprobación legal independiente. El catálogo de licencias se restringe a valores del contrato.

Crear una clave Ed25519 en almacenamiento seguro, fuera del repositorio. No guardar clave, corpus privado, checkpoints ni datos personales dentro de Git.

    python -m canon.tpg_bookpi_ingestor \
      --input /ruta/privada/corpus.jsonl \
      --out /ruta/privada/tpg-out \
      --dataset-id isabella-seed-v1 \
      --private-key /ruta/segura/bookpi-ed25519.pem

La salida incluye JSONL aceptado, manifiesto firmado y JSONL de rechazos sin copiar el texto rechazado. SHA3-512 verifica bytes normalizados; no establece veracidad de la fuente, autorización legal, identidad del firmante, timestamp confiable ni anclaje externo. Un hash previo encadena registros localmente; la durabilidad de BookPI necesita un backend y append transaccional.

## Tokenizador y entrenamiento

Entrena primero con un corpus curado y legalmente autorizado:

    python -m tokenizer.train_isabella_tok \
      --inputs /ruta/privada/tpg-out/isabella-seed-v1.jsonl \
      --out /ruta/privada/tokenizer \
      --vocab-size 65536

El script produce tokenizer.json y tokenizer-manifest.json. Después crea un archivo de configuración de prueba cuyo vocab_size coincida con el vocabulario real del tokenizador, y entrena con un presupuesto explícito:

    python -m training.pretrain_causal_lm \
      --config /ruta/privada/isabella-config.json \
      --tokenizer /ruta/privada/tokenizer/tokenizer.json \
      --inputs /ruta/privada/tpg-out/isabella-seed-v1.jsonl \
      --output /ruta/privada/checkpoints/isabella-step.pt \
      --epochs 1 --max-steps 25 --precision fp32

Comenzar con una configuración pequeña para probar la tubería. No arrancar automáticamente 1.5B o MoE 12B en Nodo Cero sin presupuesto de memoria, almacenamiento, cómputo y recuperación. BF16 solo se habilita con soporte; FP8 no se afirma como implementado aquí.

Para inferencia local, usar inference.local_runtime.IsabellaLocalRuntime. Los pesos inicializados al azar no constituyen un modelo útil: el resultado debe pasar evaluación de pérdida, generalización, toxicidad/PII, español/código y seguridad antes de su publicación.

## API

Variable del servicio:

- ISABELLA_FOUNDATION_API_TOKEN: token interno de al menos 32 caracteres.

Ejecutar:

    uvicorn api.app:app --host 127.0.0.1 --port 8095

GET /health es solo liveness y devuelve model_loaded=false. Los endpoints con datos requieren Authorization: Bearer. /v1/corpus/curation-preview no persiste texto y /v1/federation/source-selection devuelve planificación, no ejecuta consultas remotas. GET /v1/foundation/capabilities documenta elementos bloqueados. No exponer el servicio a Internet sin autenticación de usuario/tenant, rate limiting distribuido, TLS y política CROWN de la aplicación.

## Licencias y reutilización entre repositorios

El inventario y la matriz de integración están en docs/source-integration-register.json y docs/source-integration-matrix.md. Los repositorios Terminus, documentación, Creator Intelligence y Genesis Nexus tienen condiciones heterogéneas/no uniformes. Esta implementación conserva módulos nuevos y contratos; no afirma que archivos propietarios o sin licencia se hayan re-licenciado. Código, corpus, datos, documentos y pesos tienen condiciones jurídicas distintas.
