import { existsSync } from "node:fs";
import path from "node:path";
import { ATTRIBUTION } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ROOT = process.cwd();
const OBS = path.join(ROOT, "infra", "tamv-obs-core");

function has(rel: string): boolean {
  return existsSync(path.join(OBS, rel));
}

export function GET() {
  const components = {
    dockerCompose: has("docker-compose.yml"),
    otelCollector: has("config/otel-collector.yaml"),
    prometheus: has("config/prometheus.yaml"),
    alerts: has("config/alerts.yaml"),
    loki: has("config/loki.yaml"),
    tempo: has("config/tempo.yaml"),
    grafanaDatasources: has("grafana/provisioning/datasources/datasources.yaml"),
    schema: has("contracts/tamv-obs-schema.json"),
    sreSlo: has("contracts/tamv-sre-slos.yaml"),
    sdkTs: has("sdk/ts/tamv-obs.ts"),
    sdkPython: has("sdk/python/tamv_obs.py"),
    tests: has("tests/test_obs.py"),
  };
  const present = Object.values(components).filter(Boolean).length;
  const total = Object.values(components).length;

  return Response.json({
    ok: true,
    service: "tamv-obs-core",
    version: "2.0.0",
    contractVersion: "2.0.0",
    attribution: ATTRIBUTION,
    status: present === total ? "integrated" : "partial",
    operationalVerification: "UNVERIFIED",
    components,
    summary: { present, total },
    limits: [
      "Integración nativa en repositorio: archivos/config/SDK presentes. No prueba contenedores corriendo.",
      "LGTM/Alertmanager/OTel requieren docker compose up y entorno configurado; no verificado aquí.",
      "SLOs son objetivos propuestos; no métricas de producción medidas.",
      "CROWN externo y ledger persistente BookPI no conectados por esta ruta.",
    ],
  }, { status: 200, headers: { "cache-control": "no-store" } });
}
