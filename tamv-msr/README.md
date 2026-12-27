# TAMV MSR · nodo 0.3.0 (registro de evidencia sin criptomonedas)

Registro append-only, firmado y re-ejecutable. Evoluciona `MSR-HYPER-DEF-1.0` con el Manifiesto
Oficial (evidencia antes que narrativa), la Enciclopedia TAMV (federaciones F1–F7, ID-NVIDA,
tramas BookPI de borde) y el motor de evolución (procedencia de cada cambio).

**No hay moneda, token, minería, gas ni anclaje a Ethereum u otra cadena pública.** El ledger no
crea, custodia ni transfiere valor: registra evidencia y gobernanza. Los pagos ocurren por canales
bancarios y aquí solo se registra cómo se reparten (partida doble en moneda fiat: MXN, USD, EUR).

**Alcance legal del reparto.** Las posiciones del ledger son una regla contable interna del piloto:
no es una regalía legal sobre código Apache-2.0, no es una promesa de pago y no se aplican a la
reutilización de documentación CC BY 4.0. El modelo aplicable a ventas reales está en
[`docs/legal/MONETIZATION-MODEL.md`](../docs/legal/MONETIZATION-MODEL.md) y solo cubre ventas del
marketplace procesadas por TAMV.

**Estado: piloto.** Por defecto, un solo secuenciador con réplicas verificadoras y testigos. Desde
0.3.0 existe además un **modo BFT** (`msr init --validators 4`): el protocolo de consenso está
implementado y probado, con **transporte HTTP entre validadores** (`msr validator`), probado con 4
procesos reales en una sola máquina. No se ha probado en máquinas distintas, con latencia real ni
bajo carga sostenida, y no ha tenido auditoría externa.

## Qué hace y qué no

| Capacidad | En 0.3.0 |
|---|---|
| Identidad ID-NVIDA con `kind` (person, agent, process, tool, dataset, org) | Sí: DID derivado de las claves públicas |
| Firma híbrida Ed25519 + ML-DSA-65 (FIPS 204), ambas obligatorias | Sí |
| 7 federaciones F1–F7 (restringidas: F1, F2 con quórum del Consejo, F7) | Sí |
| Células con reloj de Lamport, congelamiento por Guardianía | Sí |
| **Reparto de ingresos** (creador ≥ 75 %, Fénix 5 % redondeado hacia arriba, resto a infraestructura) | Sí: lo atestigua un emisor autorizado y el ledger comprueba la aritmética. Partida doble |
| Atestación de riesgo EOCT por evaluador autorizado | Sí (firma); **no** hay motor que calcule el riesgo |
| Reparación sin borrado (Consejo 2 de 3) | Sí |
| **Procedencia de artefactos y modelos** (código, build, modelo, datos, documento) con linaje | Sí. `limitations` es obligatorio; `verified` y `certified` solo por verificadores (y Consejo) |
| **Nodos de borde**: tramas BookPI de 168 bytes encadenadas y firmadas (Ed25519), sincronización de la cola offline | Sí. No incluye firmware ni DTLS/ML-KEM |
| **Testigos**: cofirma de la raíz maestra de cada época (sustituye al anclaje público) | Sí. Umbral 2 de 3 |
| **Réplicas verificadoras**: `msr follow` copia y re-ejecuta todo; el líder no puede colar entradas inválidas | Sí |
| Épocas Merkle por federación, pruebas de inclusión, auditoría independiente con punto de control | Sí |
| **Rotación de claves** (`rotate_key`): mismo DID y roles, clave nueva con prueba de posesión, la anterior deja de firmar | Sí |
| **Recuperación** (`council_rekey`, Consejo 2 de 3) y **revocación** (`revoke_identity`, propia o del Consejo), sin borrar historial | Sí |
| **Consenso BFT** (propuesta, prevoto, precommit, bloqueo, cambio de ronda): n = 3f+1, tolera f bizantinos; la entrada es final con certificado de >2/3 de validadores | **Sí, con transporte HTTP** (`netbft.py`): temporizadores reales, retransmisión, transferencia de estado verificada. **No** hay cambio de conjunto de validadores ni TLS propio |
| Evidencia de equivocación (doble voto o doble propuesta) verificable por cualquiera | Sí, se detecta y guarda en el validador; **no** se registra todavía en el ledger |
| Lotes (`submit_many`): un solo fsync por grupo, validación por transacción | Sí |
| Divulgación selectiva con compromisos salados (`msr/disclosure.py`) | Sí. **No es conocimiento cero**: lo abierto se ve completo |
| Declaración de ancla exportable (`msr anchor --epoch N`) para publicarla donde quieras | Sí. La publicación y el sello de tiempo externo los haces tú |
| ZK-STARK, PoST, AEGIS, WebSocket, OpenTelemetry | **No** |
| Cifrado en reposo, HSM, rotación de la clave del nodo y de los validadores | **No** (claves cifradas con AES-GCM si hay contraseña) |

### Rendimiento medido (`python bench.py 200`, una CPU, firma híbrida, SQLite `synchronous=FULL`)

| Operación | Resultado |
|---|---|
| Firmar transacciones (cliente) | ≈ 1 000 /s |
| Enviar una a una | ≈ 500 /s |
| Enviar en lote | ≈ 660 /s |
| Re-ejecutar y verificar el ledger al arrancar | ≈ 1 020 entradas /s |

El coste lo domina la verificación ML-DSA-65, no el disco: el lote mejora ≈ 30 %, no un orden de
magnitud. Cifras de una máquina de pruebas; mídelas en la tuya. El modo BFT verifica además los
certificados (3 de 4 firmas por entrada), así que su coste de reproducción es mayor.

### Modo BFT

```bash
python -m msr init --data data --validators 4 --insecure-plaintext-keys
pytest tests/test_bft.py     # caída, proponente mudo, equivocación, pérdida de mensajes, certificados falsos
pytest tests/test_netbft.py  # 4 nodos con servidores HTTP reales: caída, reinicio, proponente mudo, mensajes falsos
```

### Red BFT real (una máquina por validador)

```bash
# En una máquina: crea la red. Copia genesis.json a las demás y la clave de CADA validador solo a su máquina.
python -m msr init --data data --validators 4
# En cada máquina i (peers.json = {"<did de cada OTRO validador>": "https://host:puerto", ...}):
python -m msr validator --data data --key keys/validator-i.key --peers @peers.json --port 8787
# Clientes: POST /v3/tx (firmada) a cualquier validador. Estado: GET /bft/status
```

- Un validador acepta mensajes de cualquiera, pero solo cuentan los firmados por validadores del
  génesis; el resto se descarta. Cuerpo máximo 512 KB y límite de ritmo por IP.
- El transporte **no cifra**: pon cada validador detrás de TLS (proxy inverso) y limita por firewall
  quién puede escribir en `/bft/msg`. Las transacciones son públicas en el ledger de todos modos.
- Si un validador cae, el resto sigue con ≥ 2f+1; al volver se pone al día solo y cada entrada
  que recibe se re-verifica con su certificado.
- Un validador no puede salir de su propio génesis: cambiar el conjunto de validadores exige una
  red nueva (no implementado).

Las pruebas cubren: confirmación con todos honestos, un validador caído, proponente caído (cambio de
ronda), 2 de 4 caídos (no avanza **y no bifurca**), proponente que equivoca, doble voto, votos
corruptos, rezagado que se pone al día con transferencia de estado verificada, certificados
falsificados y 12 semillas aleatorias de pérdida de mensajes con la propiedad de seguridad
«nunca dos entradas distintas en la misma altura».

### Niveles de evidencia (principio «Lo que no afirmamos»)

`hypothesis` → `implemented` → `verified` → `certified`. Cualquiera registra hasta
`implemented`. `verified` exige un verificador autorizado y el hash de su informe;
`certified` además quórum del Consejo. Un nivel solo sube, nunca se reescribe, y cada
paso queda en el historial.

## Arranque rápido

Requiere Python 3.11 o superior.

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q                 # pruebas funcionales y de ataque
python -m msr.demo        # recorrido completo en un nodo temporal

export MSR_PASSPHRASE='una frase larga y secreta'
python -m msr init --data data       # imprime "chain": guárdalo
python -m msr serve --data data      # http://127.0.0.1:8787
```

## Desplegar con Docker

```bash
cp .env.example .env      # cambia la frase y el dominio
docker compose build
docker compose run --rm msr init --data /data
docker compose up -d                       # solo local, puerto 8787
docker compose --profile public up -d      # con HTTPS (DNS apuntando al servidor, 80 y 443 abiertos)
```

Alternativa sin Docker: `deploy/msr.service` (systemd).

### Obligatorio antes de abrirlo a terceros

1. **Saca las claves de gobierno del servidor.** El nodo solo necesita `keys/node.key`.
   ```bash
   docker compose cp msr:/data/keys ./claves-gobierno
   docker compose run --rm --entrypoint sh msr -c \
     'cd /data/keys && find . -type f ! -name node.key -delete'
   ```
   Reparte cada clave a una persona distinta y borra la copia conjunta. `init` genera todas en
   un solo equipo: para producción hace falta una ceremonia donde cada titular cree la suya.
2. Publica el `chain` (hash de génesis) por un canal distinto al servidor.
3. Pon al menos un **testigo**: otro equipo, de otra persona, que audite cada pocos minutos.
   ```bash
   python -m msr audit --url https://tu-dominio --chain <chain> --checkpoint testigo.json
   python -m msr witness --epoch <n> --key testigo.key   # solo después de que la auditoría pase
   ```
   Quien tenga la clave del nodo puede reescribir o truncar el historial. Esto solo se detecta
   contra puntos de control guardados fuera.
4. Respalda a diario: `python -m msr backup --data data backups/$(date +%F)`.

## Uso

Toda escritura va firmada en tu equipo. `MSR_CHAIN` fija la red para la que firmas.

```bash
export MSR_URL=http://127.0.0.1:8787 MSR_CHAIN=<chain> K=data/keys
python -m msr keygen ana.key  && python -m msr register --key ana.key --alias ana
python -m msr keygen beto.key && python -m msr register --key beto.key
python -m msr tx create_cell '{"cell_id":"cell-ana","federation":"F5-Operacional"}'  --key ana.key
python -m msr tx create_cell '{"cell_id":"cell-beto","federation":"F5-Operacional"}' --key beto.key

# Reparto: el evaluador atestigua el riesgo y el emisor de repartos lo registra.
# El pago ya ocurrió por banco; solo se envía el hash del comprobante.
echo "comprobante" > recibo.txt; echo "politica v1" > policy.txt
A="--id rep-001 --payer cell-ana --to cell-beto --currency MXN --amount 100000 --receipt-file recibo.txt"
python -m msr attest $A --evaluator-key $K/evaluator-1.key --risk 12 --policy policy.txt > att.json
python -m msr settle $A --attestation att.json --key $K/settler-1.key

# Procedencia de un modelo o de código (limitations es obligatorio)
python -m msr attest-artifact pesos.bin --id modelo-v1 --kind model --key ana.key \
  --limitations "sin auditoría externa" --uri https://example.org/modelo
python -m msr attest-artifact pesos.bin --id modelo-v1 --kind model --level verified \
  --basis-file informe.pdf --limitations "solo conjunto X" --key $K/verifier-1.key

# Nodo de borde: registrar su clave Ed25519 y volcar la cola offline (una trama hex por línea)
python -m msr edge-register --node esp32-rdm-01 --pubkey <ed25519-hex> --key $K/operator-1.key
python -m msr edge-sync --node esp32-rdm-01 cola.hex --key ana.key

# BookPI: registrar una obra, sellar la época y cofirmarla con testigos
python -m msr register-work README.md --id obra-001 --key ana.key
python -m msr seal --key $K/operator-1.key
python -m msr witness --epoch 1 --key $K/witness-1.key   # tras re-auditar con `msr audit`
python -m msr witness --epoch 1 --key $K/witness-2.key

# Reparación ética: Consejo 2 de 3
python -m msr tx reparation '{"settlement_id":"rep-001","offender_cell_id":"cell-beto","amount":85000,"reason":"caso"}' \
  --key $K/council-1.key --key $K/council-2.key

# Réplica verificadora (otro equipo, otra persona)
python -m msr follow --data replica --url https://tu-dominio --chain <chain> --interval 0
python -m msr serve --data replica --replica --port 8788   # sirve lectura, rechaza escrituras
```

Prueba de inclusión: `GET /v3/bookpi/verify/<entry_hash>`, guarda la respuesta y ejecuta
`python -m msr verify-proof prueba.json --entry-hash <hash> --master-root <raíz publicada>`.

## API

Las escrituras reciben `{"body":{chain,type,actor,nonce,expires,payload},"signatures":[...]}`
(ver `msr/client.py`).

- Escritura: `POST /v3/tx` (cualquier tipo), `/v3/identities`, `/v3/msr/{cells,settlements,reparation}`,
  `/v3/registry/artifacts`, `/v3/edge/{nodes,sync}`, `/v3/bookpi/{evidence,seal-epoch,witness}`,
  `/v3/guard/{freeze,unfreeze,simulate}` (`simulate` usa otro dominio de firma y no puede ejecutarse)
- Lectura: `/v3/info` (incluye `role`: leader o replica), `/v3/genesis`, `/v3/identities/{did}`,
  `/v3/msr/cells[/{id}[/history|/position]]`, `/v3/msr/settlements/{id}`,
  `/v3/registry/artifacts/{id}`, `/v3/edge/nodes/{id}`,
  `/v3/bookpi/{anchors,evidence/{id},events/{hash},verify/{hash}}`,
  `/v3/explorer/{ledger,stats,anchors}`, `/health`, `/version`, `/metrics`, `/` (explorador)

## Decisiones que tomé donde los documentos no cierran (revísalas)

- **Sin valor propio.** Se eliminaron `mint`, saldos, suministro y guard rules de gasto. Una
  «posición» es contabilidad de pagos externos; por moneda, todas suman cero. Las monedas
  permitidas están en el génesis (`params.currencies`); códigos como ETH o BTC se rechazan.
- **Quién atestigua un pago.** El ledger no puede ver el banco, así que solo un emisor autorizado
  de `settlements` puede registrar un reparto; antes lo hacía el pagador contra su saldo.
- **Reparto:** creador ≥ 75 % (por defecto 85 %), Fénix 5 % hacia arriba, resto a infraestructura.
  La Enciclopedia (§5.3) habla de otras tasas (75–88 % al creador) y de una regla 20/30/50 sobre
  beneficio neto: **no coinciden con 85/5/10 y hay que definir cuál rige.** Se pueden cambiar en
  `params` del génesis.
- **Trama de borde:** la Enciclopedia (§6.3) declara `payload[32]` pero también 168 bytes y firma
  sobre los bytes 0–103. Solo cuadra con `payload[48]` (4+4+8+8+32+48 = 104, más 64 de firma);
  eso se implementó. El firmware debe usar la misma estructura.
- **Anclaje:** en lugar de publicar en una cadena pública, la raíz la cofirman testigos
  independientes. Un testigo solo vale si de verdad re-audita antes de firmar y es otra persona.
- **El riesgo EOCT no lo declara el usuario.** Lo firma un evaluador autorizado.

## Puntos de los documentos a corregir

- MSR-HYPER-DEF §19.2 dice que 3 validadores toleran 1 fallo. En BFT hacen falta 3f+1: **mínimo 4**.
- Un hash de datos personales puede seguir siendo dato personal (LFPDPPP / GDPR).
- Registrar una huella prueba que existía al registrarse en este nodo, **no** quién es su autor.
- La Enciclopedia §6.5 propone anclaje con PoST/Chialisp y patrones de Azure Blockchain. Se
  descartó: esta versión no depende de ninguna cadena ni de criptoactivos.
- Los artículos de investigación adjuntos (LLM-JEPA, DeepSeek LLM, LLM-jp, μSmith, Nanolize,
  Platonic Reasoning) tratan de modelos de lenguaje, no de registros. Solo se aprovecha la idea de
  procedencia: `attest_artifact` con kind `model` y linaje de pesos.
- El documento «Sistema de Evolución Autónoma» (Supabase/Deno) no se implementa aquí. Para que
  sus decisiones y versiones queden auditables, cada release o PR puede registrarse con
  `attest-artifact --kind build --parent <commit>`.

## Límites operativos

Un secuenciador por red. Quien tenga `keys/node.key` puede reordenar o truncar el historial hacia
el futuro; réplicas, testigos y puntos de control externos lo detectan, no lo impiden. Un proceso
por directorio de datos. El arranque re-verifica todo el historial. Las identidades se registran
libremente (límite de peticiones por IP, no defensa Sybil). No hay recuperación ni revocación de
claves. Registrar `kind: person` no prueba que sea una persona.

Sin licencia asignada: la decide el titular del proyecto.
