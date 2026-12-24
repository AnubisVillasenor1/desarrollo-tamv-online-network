# 02 · Especificación del protocolo (v0.2)

Las palabras DEBE, NO DEBE y DEBERÍA se usan con el sentido habitual de las especificaciones técnicas.

## 1. Definiciones
- **Documento:** secuencia de bytes con un tipo de medio. Los textos se codifican en UTF-8.
- **Registro:** objeto JSON con `payload` y `signature`.
- **Emisor:** identidad (nombre) asociada a una clave pública Ed25519 registrada.
- **PRIMARY:** documento que el emisor registra como fuente de origen.
- **DERIVED:** documento producido a partir de uno o más documentos registrados.
- **Log:** secuencia ordenada append-only de registros.
- **Punto de control:** tamaño del log y raíz de Merkle, firmados por el operador del log.

## 2. Requisitos normativos
| Id | Requisito |
| --- | --- |
| R-01 | Todo registro DEBE firmarse con Ed25519 sobre la serialización canónica del `payload`. |
| R-02 | La serialización canónica DEBE ordenar claves por unidades UTF-16, sin espacios, y NO DEBE contener números de coma flotante. |
| R-03 | Todo registro DOCUMENT DEBE incluir longitud, SHA-256 y SHA-512 del contenido. |
| R-04 | El hash del registro (`record_hash`) es SHA-256 de la serialización canónica del registro completo, firma incluida. |
| R-05 | Un registro PRIMARY NO DEBE declarar derivación y DEBE tener authority = SOURCE_OF_ORIGIN. |
| R-06 | Un registro DERIVED DEBE declarar al menos un antecedente con `record_id` y `record_hash` exactos, y DEBE tener authority = NONE (PNSAO). |
| R-07 | Un derivado NO DEBE tener fecha anterior a la de sus antecedentes. |
| R-08 | Un antecedente DEBE existir en el log antes de aceptar al derivado y su hash DEBE coincidir. |
| R-09 | La clave del emisor DEBE estar registrada; una clave NO DEBE asociarse a dos emisores distintos. |
| R-10 | El log DEBE ser append-only y encadenar cada entrada con la anterior. |
| R-11 | Las hojas del árbol de Merkle DEBEN usar prefijo 0x00 y los nodos 0x01 (RFC 6962/9162). |
| R-12 | El operador del log DEBE firmar puntos de control; DEBERÍA anclarlos en un sistema externo. |
| R-13 | Una verificación de contenido sin registro DEBE devolver PROVENANCE_UNACCREDITED y NO DEBE inferir linaje. |
| R-14 | Un contenido derivado presentado como primario DEBE devolver AUTHORITY_CLAIM_REJECTED. |
| R-15 | Dos emisores distintos con PRIMARY del mismo contenido DEBEN producir CONTESTED_ORIGIN. |
| R-16 | Toda evaluación semántica DEBE declarar evaluador, tipo epistémico y `certifies_truth=false`. |
| R-17 | Los resultados semánticos DEBEN usar confianza entera 0..1000 (permille). |
| R-18 | El evaluador de línea base NO DEBE concluir OMITTED ni CONTRADICTED. |
| R-19 | Las claves privadas NO DEBEN almacenarse en el log ni en el repositorio. |
| R-20 | Los algoritmos DEBEN identificarse en el registro para permitir migración (alg = Ed25519). |

## 3. Tipos de registro
- **DOCUMENT:** PRIMARY o DERIVED. Describe el contenido y su genealogía.
- **CLAIMSET:** afirmaciones esenciales de una fuente PRIMARY, cada una con su fragmento (inicio, fin, hash del fragmento) y el extractor (humano, regla o modelo).
- **EVALUATION:** comparación entre una fuente (vía su CLAIMSET) y un derivado. Estados por afirmación: PRESERVED, MODIFIED, OMITTED, ADDED, CONTRADICTED, UNDETERMINED.
- **CHECKPOINT:** punto de control firmado del log (no entra al log).

Tipos de derivación: SUMMARY, EXPANSION, TRANSLATION, QUOTATION, AI_INTERPRETATION, EDIT, OTHER.

## 4. Algoritmos
**Registrar.** (1) El emisor construye el payload y lo firma. (2) El servicio comprueba clave registrada, nombre del emisor, firma, estructura y reglas PNSAO. (3) Si es derivado, comprueba antecedentes y fechas. (4) Si se aporta el contenido, comprueba longitud y hashes. (5) Agrega al log con `entry_hash = SHA256(entry_hash_previo || record_hash)`. (6) Emite recibo con secuencia y hashes.

**Verificar contenido.** (1) Calcula SHA-256. (2) Busca registros DOCUMENT con ese hash y comprueba los tres atributos del contenido. (3) Sin coincidencia: PROVENANCE_UNACCREDITED. (4) Con coincidencia, verifica el linaje completo: firmas, hashes de antecedentes y que cada rama termine en una fuente PRIMARY. (5) Devuelve el estado.

**Linaje.** Recorre los antecedentes transitivamente. LINEAGE_VALID exige firmas válidas, hashes de antecedentes iguales y, para un derivado, al menos una raíz PRIMARY.

**Prueba de inclusión.** Con la ruta de auditoría, el índice y el tamaño, cualquier tercero recalcula la raíz y la compara con el punto de control firmado.

## 5. Estados de verificación de contenido
| Estado | Condición |
| --- | --- |
| VERIFIED_PRIMARY | Registro PRIMARY válido, un solo emisor |
| VERIFIED_DERIVED | Registro DERIVED con linaje válido; sin autoridad de origen |
| CONTESTED_ORIGIN | Varios emisores registran el mismo contenido como PRIMARY |
| AUTHORITY_CLAIM_REJECTED | Se reclamó PRIMARY, pero solo existen registros DERIVED |
| PROVENANCE_UNACCREDITED | No hay registro del contenido |
| INVALID_RECORD | Hay registro, pero el linaje o las firmas no verifican |

## 6. Estados de emisor
SELF_REGISTERED (clave registrada sin acreditación), ACCREDITED (acreditado por el operador), LOG_OPERATOR. La acreditación es política del operador; el protocolo no define cómo se concede.

## 7. Evaluación semántica (SPE)
Línea base determinista: PRESERVED si el fragmento original aparece, tras normalización NFKC, minúsculas y espacios colapsados, dentro del derivado. En otro caso UNDETERMINED. Un modelo (a través de HAAL) puede emitir MODIFIED, OMITTED, ADDED o CONTRADICTED como juicio PROBABILISTIC con confianza; un humano como HUMAN. Ningún resultado se convierte en certificación de verdad.

## 8. Versionado
El campo `toip` identifica la versión. Una versión mayor puede cambiar la serialización o los algoritmos. Los registros antiguos siguen verificándose con su versión.

## 9. Interoperabilidad
- W3C PROV: DERIVED con antecedente equivale a una relación `prov:wasDerivedFrom`; el tipo de derivación corresponde a un `prov:type`. Es una correspondencia conceptual, aún sin exportador.
- C2PA: define manifiestos con aserciones, reclamación y firma para activos de medios. TOIP no lo reemplaza; un puente futuro podría referenciar manifiestos C2PA desde `metadata`.
