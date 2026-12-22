import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8")

test("homepage exposes two distinct entry points above the institutional console", () => {
  const source = read("../components/tamv-institutional-site.tsx")
  assert.match(source, /tamv-vertical-selector/)
  assert.match(source, /href=\{english \? "\/estudio\?lang=en" : "\/estudio"\}/)
  assert.match(source, /href=\{english \? "\/comunidad\?lang=en" : "\/comunidad"\}/)
  assert.ok(source.indexOf("tamv-vertical-selector") < source.indexOf("<TamvSovereignConsole"))
})

test("study vertical links the evidence, governance, research and ecosystem areas", () => {
  const source = read("../app/estudio/page.tsx")
  for (const path of ["/atlas", "/hcu", "/enciclopedia", "/gobernanza", "/estandar", "/investigacion", "/fuentes", "/ecosistema"]) {
    assert.ok(source.includes(path), `missing study route: ${path}`)
  }
  assert.match(source, /no demuestra por sí sola/)
  assert.match(source, /Las siete federaciones/)
  assert.match(source, /getHcuFederationModel\(\)\.domains/)
  const seed = JSON.parse(read("../data/seed/hcu-federation-model.json"))
  assert.equal(seed.domains.length, 7)
  assert.deepEqual(seed.domains.map(({ nameEs }) => nameEs), [
    "Identidad y confianza",
    "Conocimiento e investigación",
    "Gobernanza y responsabilidad",
    "Inteligencia artificial",
    "Aprendizaje y academia",
    "Economía y participación",
    "Territorio y comunidad",
  ])
})

test("open-source community provides project discovery, contribution and submission paths", () => {
  const source = read("../app/comunidad/page.tsx")
  for (const path of ["/ecosistema", "/desarrolladores", "/comunidad/proponer", "/foro", "/estudio"]) {
    assert.ok(source.includes(path), `missing community route: ${path}`)
  }
  assert.match(source, /TAMV ONLINE NETWORK · COMMUNITY DEVS/)
  assert.match(source, /no afirma que exista un fondo automático/)
  assert.match(source, /no garantiza inclusión en el catálogo ni aceptación/)
})

test("primary navigation and footer identify both verticals explicitly", () => {
  const nav = read("../lib/navigation.ts")
  const shell = read("../components/tamv-app-shell.tsx")
  assert.match(nav, /Estudio e investigación/)
  assert.match(nav, /Community Devs/)
  assert.match(nav, /labelEs: "Community Devs", labelEn: "Community Devs"/)
  const footer = shell.slice(shell.indexOf("<footer"), shell.indexOf("</footer>"))
  assert.match(footer, /english \? "Community Devs" : "Community Devs"/)
  assert.match(footer, /localizedPath\("\/estudio"/)
  assert.match(footer, /localizedPath\("\/comunidad"/)
})


test("shared shell exposes both spaces and active-route semantics", () => {
  const shell = read("../components/tamv-app-shell.tsx")
  const study = read("../app/estudio/page.tsx")
  const community = read("../app/comunidad/page.tsx")
  const styles = read("../app/pearl.css")
  assert.match(shell, /verticalSwitch=\{<TamvVerticalSwitch/)
  const switchComponent = read("../components/shared/tamv-vertical-switch.tsx")
  assert.match(switchComponent, /usePathname\(\)/)
  assert.match(switchComponent, /studyPrefixes/)
  assert.match(switchComponent, /communityPrefixes/)
  assert.match(switchComponent, /aria-current=\{activeVertical === "study" \? "page" : undefined\}/)
  assert.match(switchComponent, /aria-current=\{activeVertical === "community" \? "page" : undefined\}/)
  assert.match(switchComponent, /"\/atlas"/)
  assert.match(switchComponent, /"\/gobernanza"/)
  assert.match(switchComponent, /"\/desarrolladores"/)
  assert.match(study, /vertical="study"/)
  assert.match(community, /vertical="community"/)
  const switchStylesStart = styles.lastIndexOf("/* --- Persistent TAMV vertical switch")
  assert.notEqual(switchStylesStart, -1, "missing persistent switch style section")
  const switchStyles = styles.slice(switchStylesStart)
  const mobileStart = switchStyles.lastIndexOf("@media (max-width: 680px)")
  const reducedMotionStart = switchStyles.lastIndexOf("@media (prefers-reduced-motion: reduce)")
  assert.ok(mobileStart >= 0 && reducedMotionStart > mobileStart, "missing switch-scoped responsive and reduced-motion rules")
  const mobileSwitchRules = switchStyles.slice(mobileStart, reducedMotionStart)
  const reducedMotionRules = switchStyles.slice(reducedMotionStart)
  assert.match(mobileSwitchRules, /\.tamv-vertical-switch-inner/)
  assert.match(mobileSwitchRules, /\.tamv-vertical-switch-link/)
  assert.match(reducedMotionRules, /\.tamv-vertical-switch-link/)
})


test("homepage selector preserves heading hierarchy and names Community Devs", () => {
  const source = read("../components/tamv-institutional-site.tsx")
  const styles = read("../app/pearl.css")
  assert.match(source, /<h2 id="tamv-vertical-title">/)
  assert.match(source, /02 \/ COMMUNITY DEVS/)
  assert.match(source, /Investigación, evidencia y arquitectura/)
  assert.doesNotMatch(source, /Instituto, evidencia y arquitectura/)
  assert.match(styles, /\.tamv-vertical-heading h2/)
})


test("community project submission uses a public structured intake distinct from research proposals", () => {
  const page = read("../app/comunidad/proponer/page.tsx")
  const template = read("../.github/ISSUE_TEMPLATE/community-project-submission.yml")
  const researchProposal = read("../app/portal/propuestas/nueva/page.tsx")
  assert.match(page, /issues\/new\?template=community-project-submission\.yml/)
  assert.match(page, /El envío no implica aval, financiación, asignación de DOI ni inclusión automática/)
  assert.match(template, /repository_url/)
  assert.match(template, /contribution_opportunities/)
  assert.match(template, /public GitHub issue/)
  assert.match(researchProposal, /requireUser\("\/portal\/propuestas\/nueva"\)/)
})
