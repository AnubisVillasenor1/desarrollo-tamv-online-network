# Runbook — red MSR BFT de 4 validadores en 4 máquinas

**Estado:** el protocolo y el transporte HTTP están probados con 4 procesos en una sola máquina,
con latencia simulada y con pérdida de nodos. **Nunca se han ejecutado en 4 máquinas distintas.**
Este runbook es el procedimiento para hacerlo y registrar la evidencia. Hasta tener esa evidencia,
no se afirma que la red sea de producción.

## Qué obtienes (y qué no)

Con n = 4 validadores la red tolera **1** fallo bizantino (n = 3f+1) y confirma con ≥ 3 firmas
híbridas (Ed25519 + ML-DSA-65). No cambia el conjunto de validadores: eso exige una red nueva.
No hay auditoría externa. El transporte no cifra: usa TLS en un proxy inverso.

## 1. Preparar (una vez, en una máquina de confianza)

```bash
cd tamv-msr && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export MSR_PASSPHRASE='<frase larga>'          # cifra las claves en disco
python -m msr init --data net --validators 4
python -m msr ... # (ver README para roles de gobierno)
```

Anota el hash `chain`. Es la raíz de confianza: **todos los verificadores lo reciben por un
canal aparte**, nunca del nodo que verifican.

Reparte así (la clave privada de cada validador viaja solo a su máquina):

| Máquina | Recibe |
|---|---|
| V1…V4 | `net/genesis.json` y su propio `net/keys/validator-i.key` |
| Custodia de gobierno | el resto de `keys/` (consejo, guardianes…). **No** en los validadores |

Borra de la máquina de preparación las claves que no te correspondan.

## 2. Configurar cada validador

`peers.json` en la máquina i: DID de cada OTRO validador → su URL pública HTTPS.

```json
{"did:tamv:nvida:…": "https://v2.ejemplo.org", "did:tamv:nvida:…": "https://v3.ejemplo.org",
 "did:tamv:nvida:…": "https://v4.ejemplo.org"}
```

Los DIDs salen de `genesis.json` (`validators`) con `python -c "import json;from msr.crypto import did_of;print([did_of(p) for p in json.load(open('net/genesis.json'))['validators']])"`.

```bash
MSR_PASSPHRASE=… python -m msr validator --data net --key net/keys/validator-i.key \
  --peers @peers.json --host 127.0.0.1 --port 8787
```

Pon un proxy inverso con TLS delante (nginx, Caddy) y estas reglas:

- `POST /bft/msg`, `GET /bft/status`, `GET /bft/entries`: solo desde las IP de los otros 3 validadores.
- `POST /v3/tx`: público o restringido según tu política; es una transacción firmada por el cliente.
- Cuerpo máximo 512 KB. Relojes sincronizados por NTP (una desviación > 60 s rechaza propuestas).

Unidad systemd de ejemplo en `tamv-msr/deploy/msr.service` (adáptala a `msr validator`).

## 3. Verificar que funciona

1. `curl https://v1…/bft/status` en las 4 máquinas: mismo `chain`, `validators: 4`, `quorum: 3`.
2. Envía 3 transacciones firmadas a validadores distintos. En 1–3 s los 4 muestran el mismo
   `height` y `head`.
3. Verifica **sin confiar en el nodo**, con el cliente ligero (Node ≥ 24.7, necesita ML-DSA):
   ```bash
   node scripts/msr-bft-verify.mjs --url https://v3… --genesis net/genesis.json --chain <hash de confianza>
   ```
   Debe imprimir `"ok": true` con `height` y `quorum: 3`. Con otro `--chain` debe dar `WRONG_CHAIN`.

## 4. Pruebas de fallo (registra el resultado de cada una)

| Prueba | Cómo | Esperado |
|---|---|---|
| Caída de 1 validador | `systemctl stop` en V4, envía una transacción | Se confirma con 3; V4 al volver se pone al día solo |
| Proponente mudo | Detén el proponente de la altura actual (`/bft/status` → `round`) | Cambio de ronda y confirmación |
| Caída de 2 | Detén V3 y V4 | **No** avanza y **no** hay bifurcación; al volver, avanza |
| Partición | Corta V1-V2 de V3-V4 con firewall 60 s | Sin avance en ambos lados; al unir, converge |
| Latencia | `tc qdisc add dev eth0 root netem delay 150ms 50ms` en un nodo | Sigue confirmando; mide el tiempo por entrada |
| Reinicio completo | Reinicia los 4 | Re-verifica todo el ledger al arrancar y retoma la altura |

Guarda salidas de `/bft/status`, tiempos y logs como evidencia en el registro de deuda técnica.

## 5. Operación

- Métricas: `GET /bft/status` (`round`, `step`, `mempool`, `evidence`, `peers_failing`).
- `evidence > 0` indica que un validador firmó dos cosas incompatibles: investiga antes de
  confiar en esa clave. Hoy la evidencia no se registra en el ledger.
- Copia de seguridad: `python -m msr backup --data net --out backup/` (re-verifica la copia).
- Rotación de la clave de un validador: **no implementada**.
