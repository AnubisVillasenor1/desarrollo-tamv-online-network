import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Edwin's rule (17 Dec 2026): unconnected code is not dead code; it gets
// connected. These five restored components must stay wired into app/.
const read = (path) => readFileSync(path, "utf8");

test("restored components are imported and rendered from app routes", () => {
  const guia = read("app/guia/page.tsx");
  assert.match(guia, /import \{ TamvSiteGuide \} from "@\/components\/tamv-site-guide"/);
  assert.match(guia, /<TamvSiteGuide locale=\{locale\} \/>/);

  const unete = read("app/unete/page.tsx");
  assert.match(unete, /import \{ TamvIntentionDiscovery \} from "@\/components\/tamv-intention-discovery"/);
  assert.match(unete, /<TamvIntentionDiscovery locale=\{locale\} \/>/);

  const catalog = read("app/investigacion/topic-catalog.tsx");
  assert.match(catalog, /import \{ TamvResearchTopics, type TamvResearchTopic \} from "@\/components\/tamv-research-topics"/);
  assert.match(catalog, /<TamvResearchTopics topics=\{topics\} locale=\{locale\} \/>/);
  assert.match(read("app/investigacion/page.tsx"), /<ResearchTopicCatalog locale=\{locale\} \/>/);

  const proyectos = read("app/proyectos/page.tsx");
  assert.match(proyectos, /import \{ TamvProjectExplorer \} from "@\/components\/tamv-project-explorer"/);
  assert.match(proyectos, /<TamvProjectExplorer projects=\{projects\} locale=\{locale\} \/>/);
  assert.doesNotMatch(proyectos, /project-directory-grid/);

  const ecosistema = read("app/ecosistema/page.tsx");
  assert.match(ecosistema, /import \{ HomeVisualBand \} from "@\/components\/visuals\/home-visual-band"/);
  assert.match(ecosistema, /<HomeVisualBand locale=\{locale\} \/>/);
});

test("visual band and site guide stay off the home console composition", () => {
  const home = read("components/tamv-institutional-site.tsx");
  assert.doesNotMatch(home, /<HomeVisualBand/);
  assert.doesNotMatch(home, /<TamvSiteGuide/);
  // /atlas already renders every band asset in its full grids.
  assert.doesNotMatch(read("app/atlas/page.tsx"), /<HomeVisualBand/);
});

test("project explorer keeps record provenance visible", () => {
  const explorer = read("components/tamv-project-explorer.tsx");
  assert.match(explorer, /project\.verificationStatus\.replaceAll\("_", " "\)/);
  assert.match(explorer, /Estado del registro/);
});
