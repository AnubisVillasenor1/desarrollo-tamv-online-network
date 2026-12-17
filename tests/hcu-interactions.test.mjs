import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const root = process.cwd();
const graph = readFileSync(resolve(root, "components/hcu/hcu-graph.tsx"), "utf8");
const canvas = readFileSync(resolve(root, "components/hcu/hcu-3d-canvas.tsx"), "utf8");
const styles = readFileSync(resolve(root, "app/pearl.css"), "utf8");
const experience = readFileSync(resolve(root, "components/hcu/hcu-experience.tsx"), "utf8");

test("HCU search indexes source URLs, IDs, status and declared model values", () => {
  assert.match(graph, /edge\.sourceUrl \?\? ""/);
  assert.match(graph, /atom\.id, atom\.nameEs, atom\.nameEn/);
  assert.match(graph, /String\(atom\.influenceX\)/);
  assert.match(graph, /String\(atom\.riskY\)/);
  assert.match(graph, /String\(atom\.evidenceZ\)/);
});

test("HCU domain filters synchronize the selected domain with the inspector and camera", () => {
  assert.match(graph, /setDomainFilter\(domain\.id\); setSelection\(\{ kind: "domain", id: domain\.id \}\); setView\("3d"\)/);
  assert.match(graph, /onSelectDomain=\{\(id\) => \{ setDomainFilter\(id\); setSelection\(\{ kind: "domain", id \}\); setView\("3d"\) \}\}/);
});

test("HCU immersive control invokes browser fullscreen and keeps an expanded fallback", () => {
  assert.match(canvas, /async function toggleImmersive\(\)/);
  assert.match(canvas, /shell\.requestFullscreen\(\)/);
  assert.match(canvas, /document\.exitFullscreen\(\)/);
  assert.match(canvas, /onClick=\{toggleImmersive\}/);
  assert.match(canvas, /fullscreenchange/);
  assert.match(styles, /\.hcu-3d-shell:fullscreen/);
  assert.match(styles, /\.hcu-3d-shell\.is-immersive \.hcu-3d-stage/);
});

test("HCU motion respects reduced-motion preferences and provides user-triggered narration", () => {
  assert.match(canvas, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(canvas, /motionAfterPreferenceChange\(playingRef\.current, preference\.matches\)/);
  assert.doesNotMatch(canvas, /initialPlaying/);
  assert.match(canvas, /SpeechSynthesisUtterance/);
  assert.match(canvas, /aria-pressed=\{speaking\}/);
  assert.match(canvas, /disabled=\{!speechAvailable\}/);
  assert.match(canvas, /window\.speechSynthesis\.cancel\(\)/);
});

test("HCU scenario actions route selected public and federation atoms into the simulator", () => {
  // The unified field namespaces IDs (public:/federation:); routing strips the prefix.
  assert.match(experience, /onUseAtom=\{\(atomId\) => atomId\.startsWith\("federation:"\) \? useAtomInScenario\(atomId\.slice\("federation:"\.length\), "federations-v1"\) : useAtomInScenario\(atomId\.slice\("public:"\.length\), "public-graph-v1"\)\}/);
  assert.match(experience, /onUseAtom=\{\(atomId\) => atomId\.startsWith\("federation:"\)/);
  assert.match(experience, /useAtomInScenario\(atomId\.slice\("federation:"\.length\), "federations-v1"\)/);
  assert.match(experience, /useAtomInScenario\(atomId\.slice\("public:"\.length\), "public-graph-v1"\)/);
  assert.match(experience, /onShockAtomChange=\{setShockAtomId\}/);
  assert.match(experience, /id="simulador"/);
});

test("encyclopedia is linked from the HCU technical reference and global footer", () => {
  const hcuPage = readFileSync(resolve(root, "app/hcu/page.tsx"), "utf8");
  const shell = readFileSync(resolve(root, "components/tamv-app-shell.tsx"), "utf8");
  assert.match(hcuPage, /\/enciclopedia\/04-modulos-tecnicos/);
  assert.match(shell, /localizedPath\("\/enciclopedia", locale\)/);
});
