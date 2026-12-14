import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRouteReport,
  collectDocumentedPaths,
  collectRouteInventory,
  extractMethods,
  routePathFromFile,
} from "../scripts/route-inventory.mjs";
import { buildProgressReport, parseReadiness } from "../scripts/production-progress.mjs";

test("route paths drop groups and map dynamic segments", () => {
  assert.equal(routePathFromFile("app/route.ts"), "/");
  assert.equal(routePathFromFile("app/api/health/route.ts"), "/api/health");
  assert.equal(routePathFromFile("app/(marketing)/apoyar/route.ts"), "/apoyar");
  assert.equal(routePathFromFile("app/api/items/[id]/route.ts"), "/api/items/:id");
  assert.equal(routePathFromFile("app/api/files/[...path]/route.ts"), "/api/files/:path*");
  assert.equal(routePathFromFile("app/api/docs/[[...slug]]/route.ts"), "/api/docs/:slug*?");
});

test("only exported HTTP handlers are counted", () => {
  const source = [
    "export async function GET() {}",
    "export function POST() {}",
    "export const DELETE = () => {}",
    "function PUT() {}",
    "const PATCH = () => {}",
  ].join("\n");
  assert.deepEqual(extractMethods(source), ["DELETE", "GET", "POST"]);
  assert.deepEqual(extractMethods("export default function handler() {}"), []);
});

test("the repository exposes route handlers and documented paths", () => {
  const inventory = collectRouteInventory(process.cwd());
  assert.ok(inventory.routeFiles > 100, `route files: ${inventory.routeFiles}`);
  const auditRoute = inventory.routes.find((route) => route.path === "/api/isabella/svp/audit");
  assert.ok(auditRoute, "new SVP audit route is present");
  assert.deepEqual(auditRoute.methods, ["POST"]);
  assert.ok(collectDocumentedPaths(process.cwd()).length > 0);
  const report = buildRouteReport(process.cwd());
  assert.equal(report.routeFiles, inventory.routeFiles);
  assert.ok(Array.isArray(report.undocumentedRoutes));
});

test("readiness percentages are read from the checked-in scorecard", () => {
  const readiness = parseReadiness(process.cwd());
  assert.equal(readiness.verified.percent, 65);
  assert.equal(readiness.declared.percent, 15);
  assert.equal(readiness.unknown.percent, 20);
  assert.equal(readiness.absent.percent, 0);
});

test("progress report aggregates verifiable repository counts", () => {
  const report = buildProgressReport(process.cwd());
  assert.equal(report.capabilities.total, 20);
  assert.equal(report.capabilities.byStatus.implemented, 3);
  assert.ok(report.surfaces.routeHandlers > 100);
  assert.ok(report.surfaces.migrations.files >= 33);
  assert.ok(report.surfaces.testFiles > 100);
  assert.ok(report.surfaces.corpusDocuments > 0);
  assert.equal(report.readiness.verified.percent, 65);
});
