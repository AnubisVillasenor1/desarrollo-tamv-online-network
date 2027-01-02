import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const webDockerfile = await read("Dockerfile");
const webIgnore = await read(".dockerignore");
const compose = await read("docker-compose.yml");
const latidoDockerfile = await read("services/latido-g/Dockerfile");
const latidoIgnore = await read("services/latido-g/.dockerignore");
const packageJson = JSON.parse(await read("package.json"));
const nodeMajor = String(packageJson.engines?.node ?? "").match(/^(\d+)/)?.[1];

test("web image runs as a non-root user, matches the declared Node runtime and never bakes secrets", () => {
  assert.ok(nodeMajor, "package.json must declare a Node major version");
  assert.match(webDockerfile, new RegExp(`^FROM node:${nodeMajor}-`, "m"));
  assert.match(webDockerfile, /^USER tamv$/m);
  assert.match(webDockerfile, /--frozen-lockfile/);
  assert.doesNotMatch(webDockerfile, /^(ARG|ENV)\s+.*(TOKEN|SECRET|PASSWORD|DATABASE_URL|API_KEY)/im);
  assert.match(webDockerfile, /^HEALTHCHECK /m);
  const runtimeStage = webDockerfile.slice(webDockerfile.indexOf("FROM base AS runtime"));
  assert.doesNotMatch(runtimeStage, /COPY\s+\.\s+\.\s*$/m, "runtime stage must not copy the whole context");
});

test("web build context excludes env files, git, tests and the vendored Isabella copy", () => {
  for (const pattern of [".env", ".env.*", ".git", "services", "node_modules", "tests"]) {
    assert.ok(webIgnore.split("\n").includes(pattern), `dockerignore missing ${pattern}`);
  }
  assert.ok(webIgnore.split("\n").includes("!.env.example"));
});

test("LATIDO-G image is multi-stage, non-root, read-only friendly and self-checking", () => {
  assert.match(latidoDockerfile, /^FROM python:3\.12-slim AS base$/m);
  assert.match(latidoDockerfile, /^FROM base AS test$/m);
  assert.match(latidoDockerfile, /^FROM base AS runtime$/m);
  assert.match(latidoDockerfile, /^USER latido$/m);
  assert.match(latidoDockerfile, /^HEALTHCHECK /m);
  assert.match(latidoDockerfile, /--system --uid 10001/);
  assert.match(latidoDockerfile, /CMD \["python", "-m", "latido_g\.http_api"\]/);
  assert.doesNotMatch(latidoDockerfile, /ENV\s+.*LATIDO_G_TOKEN/);
  assert.ok(latidoIgnore.split("\n").includes(".env"));
});

test("compose keeps LATIDO-G internal and requires secrets from the environment", () => {
  const latidoBlock = compose.slice(compose.indexOf("  latido-g:"), compose.indexOf("  web:"));
  assert.doesNotMatch(latidoBlock, /ports:/, "LATIDO-G must not publish host ports");
  assert.match(latidoBlock, /expose:\s*\n\s*- "8080"/);
  assert.match(latidoBlock, /LATIDO_G_TOKEN: \$\{LATIDO_G_TOKEN:\?/);
  assert.match(compose, /POSTGRES_PASSWORD: \$\{POSTGRES_PASSWORD:\?/);
  assert.match(compose, /LATIDO_G_URL: http:\/\/latido-g:8080/);
  assert.match(latidoBlock, /networks: \[sidecar\]/, "LATIDO-G only on the internal sidecar network");
  assert.match(compose, /sidecar:\s*\n\s*internal: true/, "sidecar network must be internal");
  const webBlock = compose.slice(compose.indexOf("  web:"), compose.indexOf("\nnetworks:"));
  assert.match(webBlock, /networks:\s*\[[^\]]*\bsidecar\b[^\]]*\]/, "web must join the sidecar network");
  assert.match(webBlock, /LATIDO_G_TOKEN: \$\{LATIDO_G_TOKEN:\?/, "web must require LATIDO_G_TOKEN");
  const tokenAssignments = compose.match(/^\s*LATIDO_G_TOKEN:.*$/gm) ?? [];
  assert.ok(tokenAssignments.length >= 2, "expected token in both services");
  for (const line of tokenAssignments) {
    assert.match(line, /^\s*LATIDO_G_TOKEN:\s*\$\{LATIDO_G_TOKEN:\?[^}]+\}\s*$/, `token must be required interpolation: ${line}`);
  }
  assert.match(compose, /env_file:[\s\S]*required: false/);
});

test("compose hardens containers and publishes only loopback ports", () => {
  const published = [...compose.matchAll(/^\s+- "([^"]+)"$/gm)].map((m) => m[1]).filter((v) => v.includes(":"));
  for (const port of published) assert.match(port, /^127\.0\.0\.1:/, `port must bind loopback: ${port}`);
  const latidoBlock = compose.slice(compose.indexOf("  latido-g:"), compose.indexOf("  web:"));
  const webBlock = compose.slice(compose.indexOf("  web:"), compose.indexOf("\nnetworks:"));
  for (const [name, block] of [["latido-g", latidoBlock], ["web", webBlock]]) {
    assert.match(block, /cap_drop: \[ALL\]/, `${name} must drop all capabilities`);
    assert.match(block, /no-new-privileges:true/, `${name} must set no-new-privileges`);
  }
});

test("runtime image ships the docs that the app reads from disk and starts Next without pnpm", () => {
  assert.match(webDockerfile, /COPY --from=build \/app\/docs\/encyclopedia \.\/docs\/encyclopedia/);
  assert.match(webDockerfile, /COPY --from=build \/app\/docs\/evidence \.\/docs\/evidence/);
  assert.match(webIgnore, /^docs\/\*$/m);
  assert.match(webIgnore, /^!docs\/encyclopedia$/m);
  assert.match(webIgnore, /^!docs\/evidence$/m);
  assert.match(webIgnore, /^!docs\/governance$/m);
  const governanceDir = webIgnore.split("\n").indexOf("!docs/governance");
  const governanceExclude = webIgnore.split("\n").indexOf("docs/governance/*");
  const governanceFile = webIgnore.split("\n").indexOf("!docs/governance/evolution-registry.json");
  assert.ok(governanceDir >= 0 && governanceDir < governanceExclude && governanceExclude < governanceFile, "governance ignore rules must order parent exception, exclusion, file exception");
  assert.doesNotMatch(webDockerfile, /^CMD \["pnpm"/m, "runtime must not invoke pnpm via corepack");
  assert.match(webDockerfile, /^CMD \["node_modules\/\.bin\/next", "start"/m);
});

test("compose documents that the Postgres password must be URL-safe", () => {
  assert.match(compose, /openssl rand -hex/);
  assert.match(compose, /sin \/ # \? @ : % ni espacios/);
});

test("LATIDO-G provisions the runtime user as a system account without creating a home", () => {
  const runtimeStage = latidoDockerfile.slice(latidoDockerfile.indexOf("FROM base AS runtime\n"));
  const useradd = runtimeStage.match(/\buseradd ([^\r\n\\]+)\blatido\s*\\/);
  assert.ok(useradd, "the runtime stage must provision the latido account");
  const options = useradd[1].trim().split(/\s+/);
  assert.ok(options.includes("--system"));
  assert.ok(options.includes("--no-create-home"));
  for (const [flag, value] of [["--uid", "10001"], ["--gid", "latido"]]) {
    const index = options.indexOf(flag);
    assert.ok(index >= 0, "missing " + flag);
    assert.equal(options[index + 1], value);
  }
});
