// Servidor HTTP mínimo del nodo federativo para Kubernetes.
// Expone salud real (vivo/listo) y estado sin fingir quórum: listo solo si
// existe el manifiesto de malla y la clave de identidad del nodo es legible.
import { createServer } from "node:http";
import { access, readFile } from "node:fs/promises";

const port = Number(process.env.PORT || 8080);
const manifestPath = process.env.TAMV_MESH_MANIFEST_PATH || "/etc/tamv/mesh/manifest.json";
const keyPath = process.env.TAMV_NODE_PRIVATE_KEY_FILE || "/var/run/tamv/keys/node.ed25519.pem";

async function readiness() {
  try {
    await access(keyPath);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const nodes = Array.isArray(manifest.nodes) ? manifest.nodes.length : 0;
    const quorum = Number(manifest.quorum || 0);
    if (manifest.schema !== "TAMV-FEDERATION-MESH-MANIFEST-V1" || nodes < 1 || quorum < 1 || quorum > nodes) {
      return { ready: false, code: "MANIFEST_INVALID" };
    }
    return { ready: true, nodes, quorum, federationCount: Number(manifest.federationCount || nodes) };
  } catch {
    return { ready: false, code: "NODE_CONFIGURATION_MISSING" };
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    response.end(JSON.stringify(body));
  };
  if (request.method === "GET" && url.pathname === "/health/live") {
    return send(200, { ok: true, node: process.env.TAMV_NODE_ID ?? "unassigned", index: process.env.TAMV_FEDERATION_INDEX ?? null });
  }
  if (request.method === "GET" && url.pathname === "/health/ready") {
    const state = await readiness();
    return send(state.ready ? 200 : 503, state);
  }
  if (request.method === "GET" && url.pathname === "/v1/status") {
    const state = await readiness();
    return send(200, { ...state, federationCount: state.federationCount ?? null });
  }
  return send(404, { ok: false, code: "NOT_FOUND" });
});

server.listen(port, "0.0.0.0", () => {
  console.log(JSON.stringify({ event: "federation_node_listening", port }));
});
