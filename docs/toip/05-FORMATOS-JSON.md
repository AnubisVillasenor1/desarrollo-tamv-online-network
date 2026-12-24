# 05 · Formatos JSON

Todos los ejemplos fueron generados por el código del prototipo. Las fechas y los identificadores de los ejemplos son ilustrativos.

## Reglas generales
- UTF-8, claves ordenadas al firmar (serialización canónica).
- Sin números de coma flotante. Longitudes y confianzas son enteros.
- `signature.value` y las claves públicas van en base64; los hashes en hexadecimal minúscula.
- `record_hash` = SHA-256 de la serialización canónica del registro completo.

## Registro PRIMARY
```json
{
  "payload": {
    "toip": "0.2",
    "type": "DOCUMENT",
    "record_id": "11111111-1111-4111-8111-111111111111",
    "issuer": {
      "id": "TAMV Online Network",
      "key_id": "2230f48820b1c83565f82b4974e15dfb"
    },
    "classification": "PRIMARY",
    "authority": "SOURCE_OF_ORIGIN",
    "derivation": null,
    "created_at": "2026-12-24T10:00:00+00:00",
    "content": {
      "media_type": "text/plain; charset=utf-8",
      "length": 78,
      "sha256": "c55a99ea328cb2c016868acd2fb12d580a053c158d1e83eb4f387f89f13248da",
      "sha512": "8ab9a959e9df250cdf4226e75ae8aecc8599829d830bd4bc1bfc5684a0d1f708118a85a8d3855a161af9c0a36b727ae6538e42766af37832ac1b3789310a5a5c"
    },
    "metadata": {}
  },
  "signature": {
    "alg": "Ed25519",
    "key_id": "2230f48820b1c83565f82b4974e15dfb",
    "value": "bJ8GEeQUx3SQhL+M16gNABjDvl3QozEjZKZlZzkfavrAtyGpKXydAx6bty5WcHekyOkW7wgB22yjaMoKDIhVBg=="
  }
}
```

## Registro DERIVED
```json
{
  "payload": {
    "toip": "0.2",
    "type": "DOCUMENT",
    "record_id": "22222222-2222-4222-8222-222222222222",
    "issuer": {
      "id": "TAMV Online Network",
      "key_id": "2230f48820b1c83565f82b4974e15dfb"
    },
    "classification": "DERIVED",
    "authority": "NONE",
    "derivation": {
      "type": "EXPANSION",
      "parents": [
        {
          "record_id": "11111111-1111-4111-8111-111111111111",
          "record_hash": "bb41592cff826ec7ef083665d96910e03c7d80e20ad3f04d5ca6138973c833b2"
        }
      ],
      "tool": {
        "name": "modelo-ejemplo",
        "version": "1"
      }
    },
    "created_at": "2026-12-24T10:05:00+00:00",
    "content": {
      "media_type": "text/plain; charset=utf-8",
      "length": 68,
      "sha256": "349f841674d8628cc69e3a431b54f36efa6da75bef5ac62ac1fba5031b552f7a",
      "sha512": "03bfc5e9756b40912b24ac2c9219f310f1b8fb456ba98f2ccc0bb0ea5c612f536a2748f41346796768cc3f8e4f5c4f50aa33a0279dc48dd06ebbc7c191f7a600"
    },
    "metadata": {}
  },
  "signature": {
    "alg": "Ed25519",
    "key_id": "2230f48820b1c83565f82b4974e15dfb",
    "value": "0Smhghy5PaRFfe7CStK8uA6DLuFNR2dAoU4N7YNlUzuzsRz5eYAnA4u6sK4c4WcXrF79q3x984fvWqKmmQRJDg=="
  }
}
```

## Conjunto de afirmaciones (CLAIMSET)
```json
{
  "payload": {
    "toip": "0.2",
    "type": "CLAIMSET",
    "record_id": "33333333-3333-4333-8333-333333333333",
    "issuer": {
      "id": "TAMV Online Network",
      "key_id": "2230f48820b1c83565f82b4974e15dfb"
    },
    "created_at": "2026-12-24T10:06:00+00:00",
    "subject": {
      "record_id": "11111111-1111-4111-8111-111111111111",
      "record_hash": "bb41592cff826ec7ef083665d96910e03c7d80e20ad3f04d5ca6138973c833b2"
    },
    "extractor": {
      "kind": "human",
      "id": "revisor",
      "version": "1"
    },
    "claims": [
      {
        "claim_id": "c1",
        "text": "TAMV es una iniciativa independiente",
        "span": {
          "start": 0,
          "end": 36
        },
        "span_sha256": "145bbe3b0a183c5a9e93556413c7e77f23ed81972a15825328ed0aee8cf103bb"
      },
      {
        "claim_id": "c2",
        "text": "TAMV desarrolla infraestructura digital",
        "span": {
          "start": 38,
          "end": 77
        },
        "span_sha256": "90b98097d9bf6df9985dfc95e918f0a467603dc4763e57a9c5d8a01380460286"
      }
    ]
  },
  "signature": {
    "alg": "Ed25519",
    "key_id": "2230f48820b1c83565f82b4974e15dfb",
    "value": "YdlPXCRKZNeBGn0LcRi0dFP3I6kYY/0U4KUJHYr/j5BLd65fBUWZyVCT4tYzb5AkOxCohgbVPcSSzVVRN27FBA=="
  }
}
```

## Evaluación (EVALUATION)
Las evaluaciones declaran `certifies_truth: false`; un registro que diga lo contrario es rechazado.
```json
{
  "payload": {
    "toip": "0.2",
    "type": "EVALUATION",
    "record_id": "e61d7049-7c9a-4fa2-b2bc-f0e8874ca960",
    "issuer": {
      "id": "TAMV Online Network",
      "key_id": "2230f48820b1c83565f82b4974e15dfb"
    },
    "created_at": "2026-12-24T13:56:36+00:00",
    "subject": {
      "record_id": "22222222-2222-4222-8222-222222222222",
      "record_hash": "ff6dcbeb2d777a623fd808a3ccda3019ee313d482440bf5c357428bc909c57b1"
    },
    "claimset": {
      "record_id": "33333333-3333-4333-8333-333333333333",
      "record_hash": "46f8158d2e715bc2007ab7f52136a9d9b20ddfeb83ee3c05b34077e1b3f156fc"
    },
    "evaluator": {
      "kind": "rule",
      "id": "toip-baseline-exact",
      "version": "0.2"
    },
    "epistemic": "DETERMINISTIC",
    "certifies_truth": false,
    "results": [
      {
        "claim_id": "c1",
        "status": "PRESERVED",
        "confidence_permille": 1000
      },
      {
        "claim_id": "c2",
        "status": "UNDETERMINED",
        "confidence_permille": 0
      }
    ],
    "added_claims_evaluated": false
  },
  "signature": {
    "alg": "Ed25519",
    "key_id": "2230f48820b1c83565f82b4974e15dfb",
    "value": "3jZO2CT8OZsH26ouBNtd0d8VAN4Sjj9o7CVKJIPCqf1qLSd4I+Go94iCgFRz6la8Kzaj2P+h9JQC5Q+Hw4V3Ag=="
  }
}
```

## Respuesta de verificación de contenido
```json
{
  "status": "VERIFIED_DERIVED",
  "explanation": "Contenido registrado como derivado; no tiene autoridad de origen.",
  "content_sha256": "349f841674d8628cc69e3a431b54f36efa6da75bef5ac62ac1fba5031b552f7a",
  "record_id": "22222222-2222-4222-8222-222222222222",
  "lineage": {
    "status": "LINEAGE_VALID",
    "record_id": "22222222-2222-4222-8222-222222222222",
    "roots": [
      "11111111-1111-4111-8111-111111111111"
    ],
    "chain": [
      {
        "record_id": "22222222-2222-4222-8222-222222222222",
        "depth": 0,
        "classification": "DERIVED",
        "authority": "NONE",
        "issuer": "TAMV Online Network",
        "signature_valid": true
      },
      {
        "record_id": "11111111-1111-4111-8111-111111111111",
        "depth": 1,
        "classification": "PRIMARY",
        "authority": "SOURCE_OF_ORIGIN",
        "issuer": "TAMV Online Network",
        "signature_valid": true
      }
    ]
  }
}
```

Contenido sin registro:
```json
{
  "status": "PROVENANCE_UNACCREDITED",
  "explanation": "No existe registro del contenido; su procedencia no está acreditada.",
  "content_sha256": "9dedeca4239f0949864342ca0f7e99d39109ec9e30d4d40d8d3ae2f6d401daeb",
  "record_id": null
}
```

## Linaje
```json
{
  "status": "LINEAGE_VALID",
  "record_id": "22222222-2222-4222-8222-222222222222",
  "roots": [
    "11111111-1111-4111-8111-111111111111"
  ],
  "chain": [
    {
      "record_id": "22222222-2222-4222-8222-222222222222",
      "depth": 0,
      "classification": "DERIVED",
      "authority": "NONE",
      "issuer": "TAMV Online Network",
      "signature_valid": true
    },
    {
      "record_id": "11111111-1111-4111-8111-111111111111",
      "depth": 1,
      "classification": "PRIMARY",
      "authority": "SOURCE_OF_ORIGIN",
      "issuer": "TAMV Online Network",
      "signature_valid": true
    }
  ]
}
```

## Prueba de inclusión
```json
{
  "record_id": "22222222-2222-4222-8222-222222222222",
  "leaf_index": 1,
  "tree_size": 4,
  "record_hash": "ff6dcbeb2d777a623fd808a3ccda3019ee313d482440bf5c357428bc909c57b1",
  "audit_path": [
    "f3db8d9b5db112dcb1149876b54c4c7133167197f70bfdc2c9d6803c9f01deb8",
    "cf7331bb35b64b69140ff371443cb347d0a3f92b98281200604427f456308a35"
  ],
  "root_hash": "12906a6d1f7de69537be9718ff0b128fa741fbc95c73133b798d4566a2357c2d"
}
```

## Punto de control firmado
```json
{
  "payload": {
    "toip": "0.2",
    "type": "CHECKPOINT",
    "tree_size": 4,
    "root_hash": "12906a6d1f7de69537be9718ff0b128fa741fbc95c73133b798d4566a2357c2d",
    "timestamp": "2026-12-24T13:56:36+00:00",
    "issuer": {
      "id": "toip-log-operator",
      "key_id": "5220c0c987a63a2021d11bc5a3334389"
    }
  },
  "signature": {
    "alg": "Ed25519",
    "key_id": "5220c0c987a63a2021d11bc5a3334389",
    "value": "16vaJTkAB4oECOWWXhipahgnpdZDBBnYG3V744E7hv03GlezzTBapl2uMQeTeXJ7FeCXLSc7sMagP2QsjPWuBQ=="
  },
  "anchor_receipt": {
    "anchored": true,
    "simulated": true,
    "checkpoint_sha256": "2e387c9572023b33b788dc79c71568628af4c0a733588743e24c82b3af7f83ad",
    "ref": "sim-1"
  }
}
```

## Integridad del log
```json
{
  "ok": true,
  "entries": 4,
  "problems": []
}
```

## Vectores de prueba
`testvectors/toip-vectors-0.2.json` contiene una semilla pública, dos registros y su serialización canónica. Sirve para que una implementación en otro lenguaje (por ejemplo TypeScript, el lenguaje del monorepo) demuestre compatibilidad bit a bit.
