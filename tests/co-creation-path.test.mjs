import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { userNavigation } from "../lib/navigation.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFile(path.join(root, relative), "utf8");

test("la ruta /co-creacion existe y enlaza superficies reales, sin formulario fingido", async () => {
  assert.ok(existsSync(path.join(root, "app/co-creacion/page.tsx")));
  const component = await read("components/co-creation-paths.tsx");
  assert.doesNotMatch(component, /<form|onSubmit|fetch\(/);
  const hrefs = [...component.matchAll(/href: "(\/[^"]+)"/g)].map((match) => match[1]);
  assert.ok(hrefs.length >= 12, `enlaces de co-creación: ${hrefs.length}`);
  for (const href of new Set(hrefs)) {
    assert.ok(existsSync(path.join(root, `app${href}/page.tsx`)), `enlace roto: ${href}`);
  }
  for (const required of ["/comunidad/proponer", "/portal/propuestas/nueva", "/portal/colaboracion", "/marketplace/creator", "/sign-up"]) {
    assert.ok(hrefs.includes(required), required);
  }
  // Crédito, recibo y límites honestos explícitos.
  assert.match(component, /crédito/i);
  assert.match(component, /recibo/i);
  assert.match(component, /fail-closed/);
  assert.match(component, /75 %/);
  assert.match(component, /precio por definir por Edwin/i);
});

test("co-creación está conectada en home, navegación, footer, brújula y sitemap", async () => {
  const home = await read("components/tamv-institutional-site.tsx");
  assert.match(home, /CoCreationPaths[^>]*variant="compact"/);
  assert.match(home, /\/co-creacion/);
  assert.ok(userNavigation.flatMap((group) => group.links).some((link) => link.href === "/co-creacion"));
  assert.match(await read("components/tamv-app-shell.tsx"), /\/co-creacion/);
  assert.match(await read("components/tamv-route-compass.tsx"), /prefix: "\/co-creacion"/);
  assert.match(await read("components/tamv-site-header.tsx"), /\/co-creacion/);
  const sitemap = await read("app/sitemap.ts");
  assert.match(sitemap, /"\/co-creacion"/);
  assert.match(sitemap, /"\/marketplace"/);
  for (const page of ["app/comunidad/page.tsx", "app/proyectos/page.tsx", "app/desarrolladores/page.tsx", "app/unete/page.tsx", "app/marketplace/page.tsx"]) {
    assert.match(await read(page), /\/co-creacion/, page);
  }
});

test("paleta institucional 3S y accesibilidad en la banda de co-creación", async () => {
  const css = await read("components/co-creation-paths.module.css");
  for (const color of ["#0B0D11", "#38B7A6", "#D6A54A"]) assert.ok(css.includes(color), color);
  assert.match(css, /focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@media \(max-width: 620px\)/);
});
