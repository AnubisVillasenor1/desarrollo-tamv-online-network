import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHELL_RINGS, SHELL_SATELLITES, ringSatellites, satellitePosition, distance3, routeForDomain, pointOnRoute } from "../lib/hcu/user-shell.ts";

const origin = { x: 0, y: 0, z: 0 };

test("both rings orbit the user at their declared radius and Isabella is the inner ring", () => {
  assert.ok(SHELL_RINGS.isabella.radius < SHELL_RINGS.governance.radius);
  for (const tick of [0, 137, 9000]) {
    for (const sat of SHELL_SATELLITES) {
      const d = distance3(satellitePosition(sat, tick), origin);
      assert.ok(Math.abs(d - SHELL_RINGS[sat.ring].radius) < 1e-6, `${sat.id} @${tick}: ${d}`);
    }
  }
  assert.equal(ringSatellites("governance").length, 4);
  assert.equal(ringSatellites("isabella").length, 3);
});

test("satellites really revolve, in opposite senses", () => {
  const gov = ringSatellites("governance")[0], isa = ringSatellites("isabella")[0];
  assert.ok(distance3(satellitePosition(gov, 0), satellitePosition(gov, 100)) > 1);
  assert.ok(SHELL_RINGS.governance.speed * SHELL_RINGS.isabella.speed < 0);
  assert.ok(distance3(satellitePosition(isa, 0), satellitePosition(isa, 100)) > 1);
});

test("every route goes federation → governance → Isabella → user and ends at the user", () => {
  const domain = { x: 200, y: -40, z: 90 };
  const route = routeForDomain(domain, 50);
  assert.equal(route.governance.ring, "governance");
  assert.equal(route.isabella.ring, "isabella");
  assert.deepEqual(route.hops.map((h) => h.stage), ["federation-governance", "governance-isabella", "isabella-user"]);
  assert.deepEqual(route.hops[0].from, domain);
  assert.deepEqual(route.hops[2].to, origin);
  for (let i = 1; i < route.hops.length; i++) assert.deepEqual(route.hops[i].from, route.hops[i - 1].to);
  assert.deepEqual(pointOnRoute(route.hops, 0).point, domain);
  assert.ok(distance3(pointOnRoute(route.hops, 0.9999999).point, origin) < 1);
  assert.equal(pointOnRoute(route.hops, 0.5).hop, 1);
});

test("the 3D canvas draws the avatar, both rings and the routes, with toggles", () => {
  const src = readFileSync("components/hcu/hcu-3d-canvas.tsx", "utf8");
  for (const token of ["drawUserAvatar", "drawShellRings", "drawShellRoutes", 'toggleLayer("shell")', 'toggleLayer("routes")', "routeForDomain", "satellitePosition", "Modelo conceptual"]) {
    assert.ok(src.includes(token), "missing: " + token);
  }
});
