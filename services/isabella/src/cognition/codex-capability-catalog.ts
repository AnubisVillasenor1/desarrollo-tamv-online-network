/**
 * Machine-readable reconciliation of the TAMV Codex v4.2 vision with this
 * repository's observable source surfaces. A status describes source evidence,
 * never production readiness, certification, or successful operation.
 */
import type { MasterFederation } from './heptafederated-meta-orchestrator';

export type CodexCapabilityStatus =
  | 'code-present'
  | 'partial'
  | 'provider-dependent'
  | 'design-only';

export interface CodexCapability {
  readonly id: string;
  readonly name: string;
  readonly masterFederation: MasterFederation;
  readonly status: CodexCapabilityStatus;
  readonly sourcePaths: readonly string[];
  /** Existing HTTP routes that support the family; never a claim of full coverage. */
  readonly apiSurfaces: readonly string[];
  readonly boundary: string;
}

/**
 * Crosswalk for the 20 capability families requested for Isabella and the
 * attached Codex. Source paths and API surfaces identify related code; they
 * do not prove that every capability is fully implemented or healthy in a deployment.
 */
export const TAMV_CODEX_CAPABILITY_CATALOG: readonly CodexCapability[] =
  Object.freeze([
    {
      id: 'meta-orchestration',
      name: 'Meta-orquestación heptafederada',
      masterFederation: 'COGNITIVE',
      status: 'code-present',
      sourcePaths: ['src/cognition/heptafederated-meta-orchestrator.ts', 'src/cognition/orchestrator.ts'],
      apiSurfaces: ['POST /api/v1/governance/heptafederated/preflight'],
      boundary: 'La evaluación de quorum es una preevaluación pura; no coordina agentes remotos ni ejecuta acciones.',
    },
    {
      id: 'constitutional-governance',
      name: 'Gobernanza constitucional',
      masterFederation: 'GOVERNANCE',
      status: 'code-present',
      sourcePaths: ['src/governance/constitutional-governance-fabric.ts', 'src/governance/index.ts'],
      apiSurfaces: [
        'POST /api/v1/governance/evaluate',
        'POST /api/v1/infinity/constitution/evaluate',
      ],
      boundary: 'El código presente no constituye certificación de cumplimiento ni prueba de que todo flujo pase por el control.',
    },
    {
      id: 'universal-identity',
      name: 'Identidad universal, DID y credenciales',
      masterFederation: 'GOVERNANCE',
      status: 'partial',
      sourcePaths: ['src/identity/principal.ts', 'src/identity/pdp.ts', 'src/identity/consent.ts'],
      apiSurfaces: ['POST /api/v1/security/authenticate'],
      boundary: 'Hay principales, permisos y consentimiento; el repositorio no demuestra un wallet DID/SSI ni emisión/verificación VC interoperable.',
    },
    {
      id: 'zero-trust',
      name: 'Controles Zero Trust',
      masterFederation: 'SECURITY',
      status: 'partial',
      sourcePaths: ['src/identity/pdp.ts', 'src/security/api-token.ts', 'src/security/isabella-api-keys.ts'],
      apiSurfaces: ['POST /api/v1/security/authenticate', 'GET /api/v1/ops/preflight'],
      boundary: 'Hay controles de autorización y credenciales; no se observa una arquitectura completa de verificación contextual continua de extremo a extremo.',
    },
    {
      id: 'post-quantum-cryptography',
      name: 'Criptografía poscuántica y ciclo de claves',
      masterFederation: 'SECURITY',
      status: 'provider-dependent',
      sourcePaths: ['src/security/post-quantum.ts', 'src/security/isa-x/'],
      apiSurfaces: [],
      boundary: 'Ed25519 es clásico; los algoritmos poscuánticos requieren proveedor externo. Rotación automática y bóveda PQC no quedan acreditadas por estas interfaces.',
    },
    {
      id: 'observability',
      name: 'Observabilidad técnica y cognitiva',
      masterFederation: 'OPERATIONAL',
      status: 'partial',
      sourcePaths: ['src/observability/telemetry.ts', 'src/observability/metrics.ts'],
      apiSurfaces: [
        'GET /api/v1/ops/snapshot',
        'GET /api/v1/ops/latency',
        'GET /api/v1/federation/telemetry',
      ],
      boundary: 'Existen contratos y telemetría local; no se demuestra una plataforma duradera y distribuida de cognitive telemetry.',
    },
    {
      id: 'cognitive-audit',
      name: 'Auditoría y reconstrucción cognitiva',
      masterFederation: 'GOVERNANCE',
      status: 'partial',
      sourcePaths: ['src/bookpi/', 'src/cognition/explainability.ts', 'src/gameover/explainability-engine.ts'],
      apiSurfaces: ['GET /api/v1/bookpi/events', 'GET /api/v1/governance/audit'],
      boundary: 'Trazas y explicaciones de componentes no demuestran causalidad completa ni reconstrucción determinista de toda sesión.',
    },
    {
      id: 'multidimensional-memory',
      name: 'Memoria multidimensional',
      masterFederation: 'MEMORY',
      status: 'partial',
      sourcePaths: ['src/memory/', 'src/lib/native-ml/memory-hierarchical.ts'],
      apiSurfaces: [
        'GET /api/v1/memory',
        'GET /api/v1/memory/recall',
        'POST /api/v3/omega/memory/query',
      ],
      boundary: 'Hay memoria de sesión, recuperación y capas jerárquicas; los seis estratos del Codex no forman un ciclo integrado demostrado.',
    },
    {
      id: 'antifragile-resilience',
      name: 'Resiliencia y aprendizaje de fallos',
      masterFederation: 'STRATEGIC',
      status: 'partial',
      sourcePaths: ['src/resilience/', 'src/lib/native-ml/federation-robust.ts'],
      apiSurfaces: [],
      boundary: 'Módulos de robustez no prueban mejora automática bajo estrés, endurecimiento continuo ni seguridad antifrágil.',
    },
    {
      id: 'continuous-self-evaluation',
      name: 'Autoevaluación continua y reparación',
      masterFederation: 'STRATEGIC',
      status: 'partial',
      sourcePaths: ['src/evaluation/', 'src/lib/native-ml/evaluation.ts', 'src/lib/native-ml/drift.ts'],
      apiSurfaces: ['GET /api/v1/isabella/eval', 'GET /api/v1/readyz'],
      boundary: 'Hay evaluación y detección de drift; no se observa un bucle permanente y autorizado de self-healing.',
    },
    {
      id: 'digital-state-reasoning',
      name: 'Razón de estado digital',
      masterFederation: 'STRATEGIC',
      status: 'partial',
      sourcePaths: ['src/cognition/heptafederated-meta-orchestrator.ts', 'src/governance/constitutional-governance-fabric.ts'],
      apiSurfaces: ['POST /api/v1/governance/heptafederated/preflight'],
      boundary: 'La preevaluación modela riesgo, impacto y presupuesto aportados por quien llama; no descubre por sí sola el estado real de infraestructura o energía.',
    },
    {
      id: 'operational-security',
      name: 'Seguridad operacional y contención',
      masterFederation: 'SECURITY',
      status: 'partial',
      sourcePaths: ['src/security/aegis.ts', 'src/security/vigia.ts', 'src/sanitization/'],
      apiSurfaces: [
        'POST /api/v1/security/prompt-guard',
        'GET /api/v1/security/audit',
        'GET /api/v1/governance/blackout/status',
      ],
      boundary: 'Detectores y sanitización parciales no acreditan EDR, sandbox universal, detección de intrusión ni hardening autónomo.',
    },
    {
      id: 'autonomous-federation',
      name: 'Federaciones de nube, edge y territorio',
      masterFederation: 'INFRASTRUCTURAL',
      status: 'partial',
      sourcePaths: ['src/federation/registry.ts', 'src/lib/native-ml/federated.ts', 'src/federation/'],
      apiSurfaces: [
        'GET /api/v1/federation/status',
        'GET /api/v1/federation/connectors',
        'GET /api/v1/federation/telemetry',
      ],
      boundary: 'Hay catálogo federativo y agregación FedAvg; no demuestra operación autónoma concurrente sobre cloud, edge y centros soberanos.',
    },
    {
      id: 'operational-continuity',
      name: 'Failover, recuperación y respaldo cognitivo',
      masterFederation: 'INFRASTRUCTURAL',
      status: 'design-only',
      sourcePaths: ['src/resilience/'],
      apiSurfaces: ['GET /api/v1/readyz', 'GET /api/v1/ops/snapshot'],
      boundary: 'Los objetivos de cero punto único de fallo, RPO/RTO y replicación deben probarse con despliegues y simulacros fechados.',
    },
    {
      id: 'capability-management',
      name: 'Catálogo gobernado de capacidades y herramientas',
      masterFederation: 'OPERATIONAL',
      status: 'partial',
      sourcePaths: ['src/capabilities/', 'src/tools/', 'src/plugins/', 'src/skills/'],
      apiSurfaces: [
        'GET /api/v1/codex/capabilities',
        'GET /api/v1/hsf/status',
        'GET /api/skills/catalog',
      ],
      boundary: 'Existen catálogos por subsistema; no se afirma un inventario único y sincronizado de permisos y ciclo de vida.',
    },
    {
      id: 'computational-economy',
      name: 'Economía y presupuesto computacional',
      masterFederation: 'OPERATIONAL',
      status: 'partial',
      sourcePaths: ['src/economy/', 'src/inference/cost-budget.ts', 'src/inference/context-budget.ts'],
      apiSurfaces: [
        'POST /api/v3/economy/calculate',
        'POST /api/v3/economy/quote',
        'POST /api/v3/economy/settle',
      ],
      boundary: 'Contabilidad o límites configurables no demuestran optimización en tiempo real de CPU, RAM, GPU, energía y tokens.',
    },
    {
      id: 'strategic-planning',
      name: 'Planificación táctica, operacional y estratégica',
      masterFederation: 'STRATEGIC',
      status: 'partial',
      sourcePaths: ['src/cognition/experts.ts', 'src/memory/executive-tactical-memory.ts'],
      apiSurfaces: ['POST /api/v1/intelligence/turbo-plan'],
      boundary: 'Hay selección de expertos y memoria ejecutiva/táctica; generación y seguimiento autónomo de campañas requiere una integración explícita.',
    },
    {
      id: 'meta-learning',
      name: 'Metaaprendizaje y evolución de procesos',
      masterFederation: 'COGNITIVE',
      status: 'partial',
      sourcePaths: ['src/lib/native-ml/online.ts', 'src/lib/native-ml/skill-fusion.ts'],
      apiSurfaces: [],
      boundary: 'Aprendizaje en línea o fusión de skills no equivale a metaaprendizaje validado ni a modificación autónoma segura de modelos.',
    },
    {
      id: 'universal-interoperability',
      name: 'Interoperabilidad de APIs y mensajería',
      masterFederation: 'OPERATIONAL',
      status: 'partial',
      sourcePaths: ['src/protocols/', 'src/messaging/', 'src/federation/'],
      apiSurfaces: ['POST /api/v1/hypercore/run', 'POST /api/v1/federation/cross'],
      boundary: 'Los protocolos disponibles son heterogéneos; REST, GraphQL, gRPC, WebSocket, MQTT, AMQP y MCP no se consideran interoperables por nombrarlos.',
    },
    {
      id: 'operational-sovereignty',
      name: 'Soberanía tecnológica, cognitiva y de proveedores',
      masterFederation: 'STRATEGIC',
      status: 'partial',
      sourcePaths: ['src/lib/native-ml/', 'src/inference/', 'src/deployment/'],
      apiSurfaces: [
        'GET /api/v1/isabella/providers',
        'GET /api/v1/hsf/status',
        'GET /api/v1/federation/models',
      ],
      boundary: 'Existe código nativo y enrutamiento de modelos; la independencia completa exige sustituibilidad probada, portabilidad de datos y continuidad sin proveedor.',
    },
  ] satisfies readonly CodexCapability[]);

export function listCodexCapabilities(): readonly CodexCapability[] {
  return TAMV_CODEX_CAPABILITY_CATALOG;
}

export function codexCapabilityById(id: string): CodexCapability | undefined {
  return TAMV_CODEX_CAPABILITY_CATALOG.find((capability) => capability.id === id);
}
