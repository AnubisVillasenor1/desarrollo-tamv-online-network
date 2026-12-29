import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const read = (path) => readFile(join(process.cwd(), path), "utf8");

test("Kustomize referencia manifiestos existentes y sin recursos duplicados", async () => {
  const kustomization = await read("deploy/kubernetes/kustomization.yaml");
  const resources = [...kustomization.matchAll(/^\s*-\s+(\S+\.yaml)\s*$/gm)].map((m) => m[1]);
  assert.ok(resources.length >= 4);
  let namespaces = 0;
  for (const file of resources) {
    const content = await read(join("deploy/kubernetes", file));
    assert.match(content, /^apiVersion: /m, `${file} debe declarar apiVersion`);
    namespaces += (content.match(/^kind: Namespace$/gm) ?? []).length;
  }
  assert.equal(namespaces, 2, "solo namespace.yaml declara namespaces");
});

test("StatefulSet federativo exige 7 nodos, quórum 4/7, seguridad restringida y sondas reales", async () => {
  const mesh = await read("deploy/kubernetes/federation-mesh.yaml");
  assert.match(mesh, /kind: StatefulSet/);
  assert.match(mesh, /replicas: 7/);
  assert.match(mesh, /TAMV_FEDERATION_QUORUM: "4"/);
  assert.match(mesh, /runAsNonRoot: true/);
  assert.match(mesh, /readOnlyRootFilesystem: true/);
  assert.match(mesh, /allowPrivilegeEscalation: false/);
  assert.match(mesh, /drop: \["ALL"\]/);
  assert.match(mesh, /path: \/health\/live/);
  assert.match(mesh, /path: \/health\/ready/);
  assert.match(mesh, /minAvailable: 4/);
  assert.match(mesh, /kind: NetworkPolicy/);
  assert.doesNotMatch(mesh, /node-server\.mjs[\s\S]*node-server\.mjs/);
  assert.equal((mesh.match(/volumeMounts:/g) ?? []).length, 1, "un solo volumeMounts por contenedor");
});

test("Kafka declara 3 réplicas, ISR mínima, topics de eventos y DLQ", async () => {
  const kafka = await read("deploy/kubernetes/kafka-events.yaml");
  assert.match(kafka, /kind: KafkaNodePool/);
  assert.match(kafka, /replicas: 3/);
  assert.match(kafka, /min.insync.replicas: 2/);
  assert.match(kafka, /name: tamv\.federation\.events/);
  assert.match(kafka, /name: tamv\.federation\.dlq/);
  assert.match(kafka, /type: scram-sha-512/);
  assert.match(kafka, /operations: \["Write", "Describe"\]/);
});

test("el nodo federativo responde salud real según manifiesto y clave", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-node-"));
  const manifest = join(dir, "manifest.json");
  const key = join(dir, "node.pem");
  await writeFile(manifest, JSON.stringify({
    schema: "TAMV-FEDERATION-MESH-MANIFEST-V1", version: "1.0.0", quorum: 4, federationCount: 7,
    nodes: Array.from({ length: 7 }, (_, i) => ({ nodeId: `n${i + 1}` })),
  }));
  await writeFile(key, "placeholder");
  const port = 39000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, ["services/federation-node/src/node-server.mjs"], {
    env: { ...process.env, PORT: String(port), TAMV_MESH_MANIFEST_PATH: manifest, TAMV_NODE_PRIVATE_KEY_FILE: key, TAMV_NODE_ID: "n1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    let live;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      try { live = await fetch(`http://127.0.0.1:${port}/health/live`); if (live.ok) break; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(live?.status, 200);
    const ready = await fetch(`http://127.0.0.1:${port}/health/ready`);
    assert.equal(ready.status, 200);
    const state = await ready.json();
    assert.equal(state.ready, true);
    assert.equal(state.quorum, 4);
    assert.equal((await fetch(`http://127.0.0.1:${port}/nope`)).status, 404);
  } finally {
    child.kill("SIGTERM");
  }
});
