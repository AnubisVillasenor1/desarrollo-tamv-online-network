# 23. KORIMA CODEX y corpus institucional UTAMV (fuentes externas)

## Estado

- **Clasificación:** mapa de integración documental (referencia)
- **Evidencia:** observada en repos públicos de OsoPanda1 (2026-12-30)
- **Verificación operativa:** UNVERIFIED (material de referencia; no despliegue)

## Hallazgo

Se identificaron dos fuentes públicas con el tipo de material solicitado (manifiestos, reglamentos, ética, lineamientos y estructura enciclopédica):

1. **`OsoPanda1/metaverso-tamv-md-x4`** — contiene `docs/000_INDICE_MAESTRO_KORIMA_CODEX.md` (KORIMA CODEX, v1.0.0, índice maestro) y documentos base existentes.
2. **`OsoPanda1/utamv-elite-masterclass`** — contiene corpus institucional/legal/gobernanza/metodológico (ética, reglamento, estatuto, manifiesto, principios, auditoría/calidad).

## KORIMA CODEX (estructura observada)

El índice maestro declara 7 dominios (modelo de enciclopedia/codex civilizatorio):

| Dominio | Enfoque | Ejemplos de secciones declaradas |
|---|---|---|
| I. El Alma | Fundación, filosofía, identidad | Preámbulo Kórima, manifiesto de soberanía digital, tesis civilizatoria, identidad multisensorial |
| II. La Conciencia | ISABELLA AI / capa sentiente | Códice Isabella, arquitectura sentiente, memoria episódica, framework ético, validación ética |
| III. La Máquina | Ingeniería, servicios, seguridad | Arquitectura maestra, C4, seguridad, Anubis Sentinel, blueprints de servicios, frontend |
| IV. La Experiencia | Metaverso 4D multisensorial | Motores de inmersión, audio espacial, Dream Spaces, co-creación, interacción social |
| V. El Valor | Economía digital y finanzas | Protocolo Kórima de justicia, moneda dual, valoración, DAO, contratos inteligentes |
| VI. La Ley y la Resiliencia | GRC / SRE | Marco constitucional, contratos marco, resiliencia SRE, observabilidad, IaC/despliegue |
| VII. El Mapa | Recursos, comunidad y guías | Guías API/SDK, biblioteca científica, tutoriales, changelog/hitos |

**Observado en origen:** 8 archivos de docs existentes (índice + preámbulo + glosario + códice/identidad Isabella + blueprint Anubis Sentinel + análisis de progreso). Muchas secciones del índice están marcadas como no iniciadas en el origen; el valor inmediato es la **estructura taxonómica** y el marco de codex.

## Corpus institucional UTAMV (importado como referencia)

Copiado selectivamente a `docs/reference/utamv-institutional/`:

- **Legal:** `codigo-etica.md`, `reglamento-academico-general.md`, `estatuto-organico.md`, `aviso-legal-pre-rvoe.md`, `terminos-campus-online.md`.
- **Framework/metodológico:** `manifiesto-utamv.md`, `etica-y-soberania-tecnologica.md`, `principios-ejecucion.md`.
- **Gobernanza:** `consejo-academico.md`, `sistema-calidad.md`, `matriz-auditoria.md`.

## Cómo extiende la enciclopedia TAMV

- Aporta una **plantilla de codex** (dominios I–VII) para organizar manifiestos, reglamentos, ética, lineamientos, arquitectura y operación.
- Separa “índice maestro” (mapa de intención) de “capítulo con evidencia” (contenido verificado).
- Permite convertir manifiestos en artefactos auditables: cada principio/regla puede vincularse a control técnico, test, política o endpoint.

## Regla de adopción (TAMV)

1. No declarar “completo” un capítulo solo porque exista en el índice KORIMA.
2. Marcar cada documento importado como `referencia` hasta revisión de vigencia, autoría y PII.
3. Traducir lineamientos éticos a controles verificables (código/política/test) cuando aplique.
4. Mantener procedencia: repo fuente, ruta, fecha de importación.

## Siguiente paso seguro

Usar KORIMA como **esqueleto de expansión** y crear capítulos TAMV nativos solo cuando haya evidencia o definición validada: empezando por ética/lineamientos (dominio VI/I), luego arquitectura/seguridad (III), luego gobernanza económica (V).