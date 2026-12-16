import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"

const readme = readFileSync(resolve(process.cwd(), "README.md"), "utf8")

test("README carries the institutional identity header and references a repository-owned logo", () => {
  assert.match(readme, /TAMV ONLINE NETWORK/)
  assert.match(readme, /Tecnología Avanzada Mexicana Versátil/)
  assert.match(readme, /\.\/public\/tamv-official\.jpg/)
  assert.equal(existsSync(resolve(process.cwd(), "public/tamv-official.jpg")), true)
})

test("README keeps a concise identity registry and links to the maintained repository records", () => {
  assert.match(readme, /Identidad científica y persistencia/)
  assert.match(readme, /Repositorios e indexación abierta/)
  assert.match(readme, /Ecosistema, herramientas y licencias/)
  assert.match(readme, /0009--0008--5050--1539/)
  assert.match(readme, /0000000531699229/)
  assert.match(readme, /10\.5281%2Fzenodo\.19411506/)
  assert.match(readme, /10\.17605%2FOSF\.IO%2FT3WMY/)
  assert.match(readme, /10\.6084\/m9\.figshare\.32098846/)
  assert.match(readme, /Servidor MCP de investigación alphaXiv/)
})

test("README separates project references from certification, affiliation and production claims", () => {
  assert.match(readme, /no constituyen por sí solos revisión por pares, certificación, acreditación/)
  assert.match(readme, /no se interpretan como certificación de OpenAIRE/)
  assert.match(readme, /La integración no implica respaldo oficial/)
  assert.match(readme, /La disponibilidad del portal se debe verificar por separado/)
  assert.match(readme, /no implica respaldo oficial/)
})

test("README licensing section remains consistent with the hybrid license policy", () => {
  assert.match(readme, /Apache_2\.0_%7C_CC_BY_4\.0_%7C_scoped_data/)
  assert.match(readme, /LICENSES\.md/)
  assert.match(readme, /licenciamiento híbrido|Licencias, uso y contribución/)
})

test("README keeps core technical navigation and SVP audit references", () => {
  assert.match(readme, /## Navegación rápida/)
  assert.match(readme, /## Qué contiene el repositorio/)
  assert.match(readme, /## Estado técnico y límites/)
  assert.match(readme, /isabella-svp-static-audit\.md/)
  assert.match(readme, /pnpm isabella:static-audit|isabella:static-audit/)
  assert.match(readme, /ODbL-1\.0 solo aplica a datasets identificados expresamente/)
  assert.match(readme, /\[Licencias y atribución\]\(LICENSES\.md\)/)
})

test("README licensing guidance links to scoped terms and identifies dataset boundaries", () => {
  assert.match(readme, /Apache_2\.0_%7C_CC_BY_4\.0_%7C_scoped_data/)
  assert.match(readme, /ODbL-1\.0 solo aplica a datasets identificados expresamente/)
  assert.match(readme, /LICENSES\.md/)
  assert.match(readme, /\[Licencias y atribución\]\(LICENSES\.md\)/)
})

test("README provides current technical, setup and contributor navigation", () => {
  assert.match(readme, /## Estado técnico y límites/)
  assert.match(readme, /## Inicio rápido/)
  assert.match(readme, /## Documentación canónica/)
  assert.match(readme, /\[Comunidad y foro\]\(docs\/community\/foro-tamv\.md\)/)
  assert.match(readme, /\[Contribución\]\(CONTRIBUTING\.md\)/)
  assert.match(readme, /\[Política de seguridad\]\(SECURITY\.md\)/)
})
