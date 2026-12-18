import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const config = JSON.parse(await read("vercel.json"));

test("Vercel Services declares only the four confirmed deployable services", () => {
  assert.deepEqual(Object.keys(config.services).sort(), [
    "app",
    "isabella",
    "latam-aegis-x",
    "latido-g",
  ]);
  assert.equal(config.services.app.root, ".");
  assert.equal(config.services.app.framework, "nextjs");
  assert.equal(config.services.isabella.root, "services/isabella");
  assert.equal(config.services.isabella.framework, "express");
  assert.equal(config.services["latam-aegis-x"].root, "services/isabella/latam-aegis-x");
  assert.equal(config.services["latam-aegis-x"].framework, "fastapi");
  assert.equal(config.services["latido-g"].root, "services/latido-g");
  assert.equal(config.services["latido-g"].runtime, "container");
});

test("only the Next.js app receives public traffic; catch-all rewrite is last and targets app", () => {
  assert.deepEqual(config.rewrites, [
    { source: "/(.*)", destination: { service: "app" } },
  ]);
  for (const name of ["isabella", "latam-aegis-x", "latido-g"]) {
    assert.ok(
      !config.rewrites.some((rewrite) => rewrite.destination?.service === name),
      `${name} must remain internal`,
    );
  }
});

test("only the confirmed app-to-LATIDO-G interconnection is bound", async () => {
  assert.deepEqual(config.services.app.bindings, [
    {
      type: "service",
      service: "latido-g",
      format: "url",
      env: "LATIDO_G_URL",
    },
  ]);
  for (const name of ["isabella", "latam-aegis-x", "latido-g"]) {
    assert.equal(
      Object.hasOwn(config.services[name], "bindings"),
      false,
      `${name} must not receive an unverified service binding`,
    );
  }

  const client = await read("lib/isabella/latido.ts");
  assert.match(client, /env\.LATIDO_G_URL\?\.trim\(\)/);
  assert.match(client, /new URL\(path, loaded\.config\.baseUrl\)/);
  assert.match(client, /Authorization: `Bearer \$\{loaded\.config\.token\}`/);
});

test("AEGIS-X stays unbound until a real authenticated HTTP adapter exists", async () => {
  const isabellaAegis = await read("services/isabella/src/lib/lib/latam-aegis-x.ts");
  assert.doesNotMatch(isabellaAegis, /\bfetch\s*\(/);
  assert.doesNotMatch(isabellaAegis, /\baxios\b/i);

  const aegisApi = await read("services/isabella/latam-aegis-x/src/latam_aegis/api.py");
  assert.match(aegisApi, /@app\.post\("\/analyze"/);
  assert.match(aegisApi, /identity_service\.validate_token\(credentials\.credentials\)/);
  assert.equal(Object.hasOwn(config.services.isabella, "bindings"), false);
});

test("build configuration belongs to the service that owns the build", () => {
  assert.equal(config.services.isabella.installCommand, "corepack pnpm install --frozen-lockfile");
  assert.equal(config.services.isabella.buildCommand, "corepack pnpm run build:dist");
  for (const key of ["framework", "runtime", "buildCommand", "installCommand", "functions", "outputDirectory"]) {
    assert.equal(Object.hasOwn(config, key), false, `top-level ${key} is invalid in Services mode`);
  }
});

test("LATAM AEGIS-X exposes a Vercel ASGI entrypoint and retains its src-layout import", async () => {
  assert.equal(config.services["latam-aegis-x"].entrypoint, "main:app");
  const entrypoint = await read("services/isabella/latam-aegis-x/main.py");
  assert.match(entrypoint, /sys\.path\.insert\(0, _src_string\)/);
  assert.match(entrypoint, /from latam_aegis\.api import create_app/);
  assert.match(entrypoint, /app = create_app\(\)/);
});

test("LATIDO-G container entrypoint matches its Dockerfile command", async () => {
  assert.equal(config.services["latido-g"].entrypoint, "Dockerfile");
  const dockerfile = await read("services/latido-g/Dockerfile");
  assert.match(dockerfile, /^CMD \["python", "-m", "latido_g\.http_api"\]$/m);
  assert.match(dockerfile, /^EXPOSE 8080$/m);
});

test("the evolution engine cron is actually scheduled as the docs claim", () => {
  assert.deepEqual(config.crons, [
    { path: "/api/cron/evolution-engine", schedule: "0 6 * * *" },
    { path: "/api/cron/notifications", schedule: "30 6 * * *" },
  ]);
});
