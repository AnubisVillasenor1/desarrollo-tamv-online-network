import { z } from "zod";
import { aesthetic, antifragile, meshPlan, resonance, timeUp } from "./kernel.ts";

const id = z.string().trim().min(1).max(128);
const ratio = z.number().min(0).max(1);
const milliseconds = z.number().min(0).max(86_400_000);
const node = z.object({ nodeId: id, online: z.boolean() });
const uniqueNodes = (nodes: { nodeId: string }[]) => new Set(nodes.map(n => n.nodeId)).size === nodes.length;
const snapshot = z.object({
  anchorId: id,
  capturedAt: z.iso.datetime({ offset: true }),
  state: z.record(id, z.union([z.string(), z.number(), z.boolean(), z.null()])),
}).strict();

const telemetry = z.object({
  latencyP95: milliseconds,
  cpuLoad: ratio,
  requestPerSecond: z.number().nonnegative(),
}).strict();

// MIT Isabella Guardian thresholds (see NOTICE). Recommendations never dispatch actions.
function guardian(errorRate: number, load: z.infer<typeof telemetry>) {
  if (errorRate > 0.1 || load.latencyP95 > 2000) {
    return { mode: "EMERGENCY", recommendations: ["limit_requests", "prioritize_text", "enable_cache_boost", "disable_animations"] };
  }
  if (load.cpuLoad > 0.8 || load.requestPerSecond > 1000) {
    return { mode: "SAFE", recommendations: ["reduce_images", "enable_cache_boost", "degrade_map_quality"] };
  }
  return { mode: "NORMAL", recommendations: [] };
}

export const kernelInputs = {
  resonance: z.object({
    nodes: z.array(node.extend({
      latencyMs: milliseconds, errorRate: ratio, attackEvents: z.number().int().nonnegative(),
      weight: z.number().nonnegative().optional(),
    }).strict()).max(256).refine(uniqueNodes),
  }).strict().transform(input => resonance(input.nodes)),
  timeup: z.object({ anchor: snapshot, current: snapshot }).strict()
    .transform(input => timeUp(input.anchor, input.current)),
  antifragile: z.object({
    events: z.array(z.object({
      id, severity: ratio, description: z.string().trim().min(1).max(2048),
      kind: z.enum(["block", "censure", "bias", "attack", "pressure"]),
    }).strict()).max(256),
  }).strict().transform(input => antifragile(input.events)),
  aesthetic: z.object({
    metrics: z.object({
      errorRate: ratio, latencyMs: milliseconds, adoption: ratio.optional(), load: telemetry.optional(),
    }).strict(),
  }).strict().transform(({ metrics }) => ({
    ...aesthetic(metrics),
    ...(metrics.load ? { guardian: { ...guardian(metrics.errorRate, metrics.load), grantsAuthority: false } } : {}),
  })),
  mesh: z.object({
    nodes: z.array(node.extend({ capacity: z.number().min(0).max(Number.MAX_SAFE_INTEGER) }).strict())
      .max(256).refine(uniqueNodes),
    replicas: z.number().int().min(1).max(256).optional(),
  }).strict().transform(input => meshPlan(input.nodes, input.replicas)),
};

export const workflowInput = z.object({
  nodes: z.array(z.object({
    id, agent: id, capability: id, dependsOn: z.array(id).max(128).default([]),
    risk: z.enum(["low", "medium", "high", "critical"]),
  }).strict()).min(1).max(128).refine(nodes => new Set(nodes.map(n => n.id)).size === nodes.length),
}).strict();
