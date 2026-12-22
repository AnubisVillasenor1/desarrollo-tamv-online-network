import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("header groups links and actions; secondary tools live inside the Explore mega menu", () => {
  const header = read("components/tamv-site-header.tsx")
  assert.match(header, /<div className="nav-links">/)
  assert.match(header, /<div className="nav-actions">/)
  assert.match(header, /<div className="nav-secondary">/)
  const links = header.indexOf('className="nav-links"')
  const discovery = header.indexOf('className="nav-discovery"')
  const secondary = header.indexOf('className="nav-secondary"')
  const actions = header.indexOf('className="nav-actions"')
  assert.ok(links < discovery && discovery < secondary && secondary < actions, "secondary tools live inside the Explore panel nested in nav-links")
  assert.match(header, /nav-portal nav-portal-primary/)
  assert.ok(!/\{english \? "Create account" : "Crear cuenta"\} <ArrowUpRight/.test(header.slice(actions, secondary)), "the sign-up CTA is not duplicated in the desktop actions")
})

test("desktop header is a compact single-row grid with an on-demand search drawer", () => {
  const css = read("app/navigation.css")
  assert.match(css, /\.site-header \.header-inner \{[\s\S]*?grid-template-columns: auto minmax\(0, 1fr\) auto;/)
  assert.match(css, /\.site-header \.header-inner \{[\s\S]*?min-height: 62px;/)
  assert.match(css, /\.site-header \.primary-navigation \{ display: contents; \}/)
  assert.match(css, /\.header-search-drawer \{/)
  const header = read("components/tamv-site-header.tsx")
  assert.match(header, /className="nav-search-toggle"/)
  assert.match(header, /className="header-search-drawer"/)
  assert.match(header, /aria-controls="tamv-search-drawer"/)
})

test("side rails are slim edge handles that avoid covering content", () => {
  const css = read("app/navigation.css")
  assert.match(css, /\.navigation-rail-toggle \{[\s\S]*?width: 40px;[\s\S]*?height: 112px;/)
  assert.match(css, /\.navigation-rail-toggle-left \{[^}]*rotate\(180deg\)/)
  assert.match(css, /\.navigation-rail-toggle \{[^}]*top: 50%;/)
  assert.match(css, /\.navigation-rail-toggle:hover,[\s\S]*?\{[\s\S]*?width: 48px;/)
})

test("mobile opens a full-height menu sheet and keeps the panel inline", () => {
  const css = read("app/navigation.css")
  assert.match(css, /@media \(max-width: 1180px\)[\s\S]*?\.site-header \.primary-navigation \{[\s\S]*?position: fixed;[\s\S]*?display: none;/)
  assert.match(css, /\.site-header \.primary-navigation\.is-open \{ display: flex;/)
  assert.match(css, /\.site-header \.nav-discovery-panel \{[\s\S]*?position: static;/)
})
