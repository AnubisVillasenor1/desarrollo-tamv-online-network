# Manual de unificación · TAMV ONLINE NETWORK

Corte: 2026-12-26. Base revisada: `main` en `df6aaad`.

## 0. Qué está comprobado y qué no
| Estado | Qué |
| --- | --- |
| Comprobado | `tsc` sin errores; 24/24 pruebas (tras el parche que acompaña este manual); `next build` genera las páginas; 13 rutas responden 200 |
| Condición del build | Se compiló en una copia sin Google Fonts (entorno sin acceso). Falta compilar con las fuentes reales |
| No comprobado | El código de los demás repos, sus PR y cualquier despliegue en producción |
| Declarado | Las listas de repos y PR salen de `data/*.json`; no las verifiqué contra GitHub |

## 1. Regla de oro
**Este repo es el índice y el núcleo. No se copian aquí los otros repos enteros** (hay más de 150 entre los dos perfiles).
Cada pieza entra por un contrato pequeño, con pruebas, una a la vez.

## 2. Aplicar las correcciones
```bash
git clone https://github.com/AnubisVillasenor1/analisis-de-perfil-github.git
cd analisis-de-perfil-github
git switch -c unificacion
git am --keep-cr ../tamv-unificacion.patch
```
Corrige:
- 2 archivos cuyo SHA-256 no coincidía con el manifiesto (finales de línea).
- Una prueba que exigía que `gh` tuviera la sesión de una cuenta concreta.
- Dependencias de Python sin declarar en la raíz (`requirements.txt`).

## 3. Verificar en tu máquina
Requiere Node 22+, pnpm y Python 3 (el comando debe llamarse `python`).
```bash
pip install -r requirements.txt
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test && pnpm build
pnpm dev
```
Si algo falla, no sigas: arréglalo antes de sumar piezas.

## 4. Publicar (vista previa primero)
1. Sube la rama: `git push -u origin unificacion` y abre un PR.
2. Importa el repo en Vercel y revisa la vista previa de esa rama.
3. Antes de producción:
   - Define `TAMV_CLAVE_FIRMA` (secreto largo y aleatorio). Sin ella se firma con una clave de demostración que es pública en el código.
   - `POST /api/nucleo/*` no pide autenticación: cualquiera puede cambiar el estado en memoria y llamar a los adaptadores. Ciérralo o protégelo.
   - Revisa `data/local.json` e `data/inventario.json`: publican nombres de archivos locales y datos personales. Quita lo que no quieras público.

Protección mínima, al inicio de `POST` en `app/api/nucleo/[modulo]/route.ts`:
```ts
const token = process.env.TAMV_ADMIN_TOKEN
if (process.env.NODE_ENV === 'production' && (!token || req.headers.get('x-tamv-token') !== token)) {
  return error('No autorizado', 401)
}
```
Con esto la consola `/nucleo` deja de escribir en producción (sigue funcionando en local). No está aplicado ni probado.

## 5. Las piezas y el orden
| Orden | Pieza | Repo de origen (declarado) | Qué se trae | Listo cuando |
| --- | --- | --- | --- | --- |
| 1 | Hub y catálogo | este repo | ya está | pasos 2–4 en verde |
| 2 | Identidad y sesiones | `desarrollo-tamv-online-network` | autenticación y sesión por rol | registro, entrada y salida con prueba |
| 3 | Base de datos | el mismo + `lib/corpus-adaptado/sql` | migraciones sin colisiones | se aplican desde cero en una base vacía |
| 4 | Isabella | `desarrollo-tamv-online-network` (`lib/isabella`); referencias: `ISABELLA-VERSION-TERMINUS-V6`, `isabella-ai-tina`, `isabella-s-core-intelligence` | un solo punto de ejecución | una ruta, una prueba, sin claves en el código |
| 5 | Gobernanza | `tamv-creator-intelligence` | `createPermitGovernance` y tipos | un solo origen del SDK, no dos copias |
| 6 | BookPI / MSR | núcleo actual (`lib/nucleo/bookpi.mjs`) | persistencia en la base | la cadena sobrevive a un reinicio y detecta alteraciones |
| 7 | Territorio (RDM) | `rdm-digital-hub`, `nodo-cero`, `visitarealdelmonte` | un flujo real para un visitante o comercio | una persona externa lo completa |
| 8 | Academia, XR, creadores | `utamv-campus`, `metaverso-latino-tamv-online`, `play-and-go` | después | solo si 1–7 funcionan |

Los dos forks (`desarrollo-tamv-online-network`, `ISABELLA-VERSION-TERMINUS-V6`): decide cuál copia es la oficial antes de tocar nada.

## 6. Ficha para integrar cada pieza
1. Rama `pieza/<nombre>`.
2. Anota repo, commit exacto y licencia del código que traes.
3. Copia solo lo necesario a `lib/<nombre>/`.
4. Busca secretos antes de hacer commit.
5. Una prueba en `tests/` que falle sin la pieza y pase con ella.
6. `pnpm typecheck && pnpm test && pnpm build`.
7. PR pequeño. Actualiza el estado en `data/funciones.json` solo con evidencia.

## 7. Con pocos créditos
- Una pieza por sesión. Pide: «integra la pieza N del MANUAL.md; el repo de origen es X».
- Da el enlace del repo y el archivo concreto, no el perfil entero.
- Pega solo el error y las 20 líneas cercanas.
- Ejecuta las pruebas tú; no cuestan créditos.

## 8. Pendiente aparte
La rama `v0/tamv-enterprise-v1-0-como-evidencia-7ddfa45b` salió de un punto anterior de `main`. Revísala por separado; no la mezcles a ciegas.

## Primera meta
Una vista previa pública del hub, protegida, con las pruebas en verde. Después, la pieza 2.
