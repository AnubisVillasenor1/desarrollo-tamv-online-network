/**
 * Registro canónico versionado de federaciones TAMV (perfil operativo v2) y
 * catálogo explícito de taxonomías divergentes.
 *
 * Este módulo es puro (sin alias `@/` ni acceso a base de datos) para que lo
 * usen el runtime, los scripts de CI y las pruebas. No declara equivalencias
 * entre taxonomías: los adaptadores sólo resuelven una correspondencia cuando
 * existe una decisión registrada en `config/federations/taxonomy-adapters.v1.json`.
 */
import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts";

export const FEDERATION_REGISTRY_SCHEMA = "tamv-federation-registry/v2" as const;
export const FEDERATION_ADAPTERS_SCHEMA = "tamv-federation-taxonomy-adapters/v1" as const;
export const CANONICAL_FEDERATION_PROFILE_ID = "tamv-hepta-operational-v2" as const;
export const CANONICAL_FEDERATION_PROFILE_VERSION = "2.0.0" as const;
export const CANONICAL_FEDERATION_CODES = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const;
export type CanonicalFederationCode = (typeof CANONICAL_FEDERATION_CODES)[number];
export const CANONICAL_FEDERATION_TASKS = [
  "runtime.health",
  "federation.echo",
  "knowledge.lookup",
  "isabella.inference",
] as const;
export type CanonicalFederationTask = (typeof CANONICAL_FEDERATION_TASKS)[number];
export const REQUIRED_FEDERATION_NODE_TASKS = ["runtime.health", "federation.echo"] as const;
export const FEDERATION_REGISTRY_DIGEST_DOMAIN = "TAMV-FEDERATION-REGISTRY-V2" as const;
export const FEDERATION_HEARTBEAT_FRESHNESS_SECONDS = 90 as const;
export const FEDERATION_MAX_JOB_PAYLOAD_BYTES = 32_768 as const;

const ROUTE_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type RouteMethod = (typeof ROUTE_METHODS)[number];

export class FederationRegistryError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "FederationRegistryError";
    this.code = code;
  }
}

function fail(code: string, message: string): never {
  throw new FederationRegistryError(code, message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail("REGISTRY_SHAPE_INVALID", `${path}: se esperaba un objeto.`);
  return value;
}

function rejectUnknownKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    fail("REGISTRY_UNKNOWN_FIELD", `${path}: campos no permitidos: ${unknown.join(", ")}.`);
  }
}

function requireString(value: unknown, path: string, code = "REGISTRY_FIELD_INVALID"): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(code, `${path}: se requiere texto no vacío.`);
  }
  return value;
}

function requireStringArray(
  value: unknown,
  path: string,
  options: { minLength?: number; unique?: boolean } = {},
): string[] {
  if (!Array.isArray(value)) fail("REGISTRY_FIELD_INVALID", `${path}: se esperaba un arreglo.`);
  const result: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    if (typeof item !== "string" || item.trim().length === 0) {
      fail("REGISTRY_FIELD_INVALID", `${path}[${index}]: se requiere texto no vacío.`);
    }
    result.push(item);
  }
  const minLength = options.minLength ?? 0;
  if (result.length < minLength) {
    fail("REGISTRY_FIELD_INVALID", `${path}: se requieren al menos ${minLength} elementos.`);
  }
  if (options.unique !== false && new Set(result).size !== result.length) {
    fail("REGISTRY_DUPLICATE_VALUE", `${path}: contiene elementos duplicados.`);
  }
  return result;
}

function requirePositiveInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    fail("REGISTRY_FIELD_INVALID", `${path}: se requiere un entero positivo.`);
  }
  return value;
}

function requireDate(value: unknown, path: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    fail("REGISTRY_DATE_INVALID", `${path}: se requiere una fecha YYYY-MM-DD.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fail("REGISTRY_DATE_INVALID", `${path}: fecha inválida.`);
  }
  return value;
}

function requireRepoPath(value: unknown, path: string, allowAnchor = false): string {
  const text = requireString(value, path, "REGISTRY_PATH_INVALID");
  if (text.includes("\\")) fail("REGISTRY_PATH_INVALID", `${path}: usa separadores '/'.`);
  const [filePath, ...anchorParts] = text.split("#");
  if (!allowAnchor && anchorParts.length > 0) {
    fail("REGISTRY_PATH_INVALID", `${path}: no se permite fragmento # en una ruta de archivo.`);
  }
  if (!filePath || filePath.startsWith("/")) {
    fail("REGISTRY_PATH_INVALID", `${path}: se requiere una ruta relativa al repositorio.`);
  }
  const segments = filePath.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    fail("REGISTRY_PATH_INVALID", `${path}: ruta con segmentos inválidos.`);
  }
  return text;
}

function requireCode(value: unknown, path: string): CanonicalFederationCode {
  if (typeof value !== "string" || !(CANONICAL_FEDERATION_CODES as readonly string[]).includes(value)) {
    fail("REGISTRY_FEDERATION_CODE_INVALID", `${path}: código de federación fuera del perfil v2.`);
  }
  return value as CanonicalFederationCode;
}

function requireTask(value: unknown, path: string): CanonicalFederationTask {
  if (typeof value !== "string" || !(CANONICAL_FEDERATION_TASKS as readonly string[]).includes(value)) {
    fail("REGISTRY_TASK_INVALID", `${path}: tipo de tarea desconocido.`);
  }
  return value as CanonicalFederationTask;
}

export interface FederationRegistryRoute {
  readonly method: RouteMethod;
  readonly path: string;
  readonly auth: string;
  readonly appliesTo: readonly CanonicalFederationCode[];
  readonly note?: string;
}

export interface FederationSharedContracts {
  readonly jobInput: string;
  readonly jobOutput: string;
  readonly requiredNodeTasks: readonly CanonicalFederationTask[];
  readonly knownTaskTypes: readonly CanonicalFederationTask[];
  readonly heartbeatFreshnessSeconds: number;
  readonly maxJobPayloadBytes: number;
  readonly routes: readonly FederationRegistryRoute[];
}

export interface FederationFunctionalOwner {
  readonly status: "ASSIGNED" | "UNASSIGNED";
  readonly requiredRole: string;
  readonly note: string;
  readonly ownerRef?: string;
}

export interface FederationContracts {
  readonly input: readonly string[];
  readonly output: readonly string[];
  readonly dedicatedRoutes: readonly string[];
}

export interface FederationPermissions {
  readonly adminRole: "admin";
  readonly nodeAuthentication: "ed25519-signed-request";
  readonly sessionSurface: readonly string[];
}

export interface FederationAvailability {
  readonly minLiveNodes: number;
  readonly heartbeatFreshnessSeconds: number;
  readonly requiredForAllFederationsLive: boolean;
}

export type FederationOperationalStateStatus =
  | "UNVERIFIED"
  | "VERIFIED_IN_TEST_ENVIRONMENT"
  | "VERIFIED_PRODUCTION";

export interface FederationOperationalState {
  readonly status: FederationOperationalStateStatus;
  readonly inRepoImplementation: readonly string[];
  readonly gaps: readonly string[];
  readonly evidenceRef?: string;
}

export interface CanonicalFederationDefinition {
  readonly code: CanonicalFederationCode;
  readonly id: string;
  readonly name: string;
  readonly responsibility: string;
  readonly functionalOwner: FederationFunctionalOwner;
  readonly allowedTasks: readonly CanonicalFederationTask[];
  readonly contracts: FederationContracts;
  readonly allowedDependencies: readonly CanonicalFederationCode[];
  readonly dependencyNote: string;
  readonly permissions: FederationPermissions;
  readonly availability: FederationAvailability;
  readonly operationalState: FederationOperationalState;
  readonly migrations: readonly string[];
  readonly evidence: readonly string[];
}

export interface CanonicalFederationRegistry {
  readonly schema: typeof FEDERATION_REGISTRY_SCHEMA;
  readonly registryRevision: number;
  readonly profileId: typeof CANONICAL_FEDERATION_PROFILE_ID;
  readonly profileVersion: typeof CANONICAL_FEDERATION_PROFILE_VERSION;
  readonly effectiveFrom: string;
  readonly taxonomyScope: "canonical-operational-profile-only";
  readonly statement: string;
  readonly sharedContracts: FederationSharedContracts;
  readonly federations: readonly CanonicalFederationDefinition[];
}

function parseRoute(value: unknown, path: string, seen: Set<string>): FederationRegistryRoute {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["method", "path", "auth", "appliesTo", "note"], path);
  const method = requireString(obj.method, `${path}.method`, "REGISTRY_ROUTE_INVALID");
  if (!(ROUTE_METHODS as readonly string[]).includes(method)) {
    fail("REGISTRY_ROUTE_INVALID", `${path}.method: método HTTP no permitido.`);
  }
  const routePath = requireString(obj.path, `${path}.path`, "REGISTRY_ROUTE_INVALID");
  if (!/^\/api\/v1\/federation\/(?:[a-z0-9-]+|\{[a-zA-Z][a-zA-Z0-9]*\})(?:\/(?:[a-z0-9-]+|\{[a-zA-Z][a-zA-Z0-9]*\}))*$/u.test(routePath)) {
    fail("REGISTRY_ROUTE_INVALID", `${path}.path: ruta fuera de /api/v1/federation.`);
  }
  const key = `${method} ${routePath}`;
  if (seen.has(key)) fail("REGISTRY_ROUTE_DUPLICATE", `${path}: ruta duplicada ${key}.`);
  seen.add(key);
  const auth = requireString(obj.auth, `${path}.auth`, "REGISTRY_ROUTE_INVALID");
  if (!Array.isArray(obj.appliesTo) || obj.appliesTo.length === 0) {
    fail("REGISTRY_ROUTE_INVALID", `${path}.appliesTo: se requiere al menos una federación.`);
  }
  const appliesTo = obj.appliesTo.map((code, index) => requireCode(code, `${path}.appliesTo[${index}]`));
  if (new Set(appliesTo).size !== appliesTo.length) {
    fail("REGISTRY_ROUTE_INVALID", `${path}.appliesTo: contiene códigos duplicados.`);
  }
  const route: FederationRegistryRoute = {
    method: method as RouteMethod,
    path: routePath,
    auth,
    appliesTo,
    ...(obj.note === undefined ? {} : { note: requireString(obj.note, `${path}.note`, "REGISTRY_ROUTE_INVALID") }),
  };
  return route;
}

function parseSharedContracts(value: unknown, path: string): FederationSharedContracts {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(
    obj,
    [
      "jobInput",
      "jobOutput",
      "requiredNodeTasks",
      "knownTaskTypes",
      "heartbeatFreshnessSeconds",
      "maxJobPayloadBytes",
      "routes",
    ],
    path,
  );
  const requiredNodeTasks = requireStringArray(obj.requiredNodeTasks, `${path}.requiredNodeTasks`, {
    minLength: 1,
  }).map((task, index) => requireTask(task, `${path}.requiredNodeTasks[${index}]`));
  if (
    requiredNodeTasks.length !== REQUIRED_FEDERATION_NODE_TASKS.length ||
    requiredNodeTasks.some((task, index) => task !== REQUIRED_FEDERATION_NODE_TASKS[index])
  ) {
    fail("REGISTRY_TASK_POLICY_INVALID", `${path}.requiredNodeTasks debe ser exactamente ${REQUIRED_FEDERATION_NODE_TASKS.join(", ")}.`);
  }
  const knownTaskTypes = requireStringArray(obj.knownTaskTypes, `${path}.knownTaskTypes`, {
    minLength: 1,
  }).map((task, index) => requireTask(task, `${path}.knownTaskTypes[${index}]`));
  if (
    knownTaskTypes.length !== CANONICAL_FEDERATION_TASKS.length ||
    knownTaskTypes.some((task, index) => task !== CANONICAL_FEDERATION_TASKS[index])
  ) {
    fail("REGISTRY_TASK_POLICY_INVALID", `${path}.knownTaskTypes no coincide con las tareas conocidas del perfil v2.`);
  }
  const heartbeatFreshnessSeconds = requirePositiveInteger(
    obj.heartbeatFreshnessSeconds,
    `${path}.heartbeatFreshnessSeconds`,
  );
  if (heartbeatFreshnessSeconds !== FEDERATION_HEARTBEAT_FRESHNESS_SECONDS) {
    fail("REGISTRY_AVAILABILITY_INVALID", `${path}.heartbeatFreshnessSeconds debe ser ${FEDERATION_HEARTBEAT_FRESHNESS_SECONDS}.`);
  }
  const maxJobPayloadBytes = requirePositiveInteger(obj.maxJobPayloadBytes, `${path}.maxJobPayloadBytes`);
  if (maxJobPayloadBytes !== FEDERATION_MAX_JOB_PAYLOAD_BYTES) {
    fail("REGISTRY_FIELD_INVALID", `${path}.maxJobPayloadBytes debe ser ${FEDERATION_MAX_JOB_PAYLOAD_BYTES}.`);
  }
  if (!Array.isArray(obj.routes) || obj.routes.length === 0) {
    fail("REGISTRY_ROUTE_INVALID", `${path}.routes: se requiere al menos una ruta.`);
  }
  const seen = new Set<string>();
  const routes = obj.routes.map((route, index) => parseRoute(route, `${path}.routes[${index}]`, seen));
  return {
    jobInput: requireString(obj.jobInput, `${path}.jobInput`),
    jobOutput: requireString(obj.jobOutput, `${path}.jobOutput`),
    requiredNodeTasks,
    knownTaskTypes,
    heartbeatFreshnessSeconds,
    maxJobPayloadBytes,
    routes,
  };
}

function parseFunctionalOwner(value: unknown, path: string): FederationFunctionalOwner {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["status", "requiredRole", "note", "ownerRef"], path);
  const status = requireString(obj.status, `${path}.status`, "REGISTRY_OWNER_INVALID");
  if (status !== "ASSIGNED" && status !== "UNASSIGNED") {
    fail("REGISTRY_OWNER_INVALID", `${path}.status debe ser ASSIGNED o UNASSIGNED.`);
  }
  const requiredRole = requireString(obj.requiredRole, `${path}.requiredRole`, "REGISTRY_OWNER_INVALID");
  const note = requireString(obj.note, `${path}.note`, "REGISTRY_OWNER_INVALID");
  if (status === "ASSIGNED") {
    const ownerRef = requireString(obj.ownerRef, `${path}.ownerRef`, "REGISTRY_OWNER_INVALID");
    return { status, requiredRole, note, ownerRef };
  }
  if (obj.ownerRef !== undefined) {
    fail("REGISTRY_OWNER_INVALID", `${path}.ownerRef no debe existir cuando el propietario está UNASSIGNED.`);
  }
  return { status, requiredRole, note };
}

function parseContracts(
  value: unknown,
  path: string,
  code: CanonicalFederationCode,
  shared: FederationSharedContracts,
): FederationContracts {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["input", "output", "dedicatedRoutes"], path);
  const input = requireStringArray(obj.input, `${path}.input`, { minLength: 1 });
  const output = requireStringArray(obj.output, `${path}.output`, { minLength: 1 });
  const dedicatedRoutes = requireStringArray(obj.dedicatedRoutes, `${path}.dedicatedRoutes`);
  const routeByKey = new Map(shared.routes.map((route) => [`${route.method} ${route.path}`, route]));
  for (const routeKey of dedicatedRoutes) {
    const route = routeByKey.get(routeKey);
    if (!route) {
      fail("REGISTRY_CONTRACT_ROUTE_INVALID", `${path}.dedicatedRoutes: ${routeKey} no existe en sharedContracts.routes.`);
    }
    if (!route.appliesTo.includes(code)) {
      fail("REGISTRY_CONTRACT_ROUTE_INVALID", `${path}.dedicatedRoutes: ${routeKey} no aplica a ${code}.`);
    }
  }
  for (const route of shared.routes) {
    const key = `${route.method} ${route.path}`;
    const profileWide = route.appliesTo.length === CANONICAL_FEDERATION_CODES.length;
    if (!profileWide && route.appliesTo.includes(code) && !dedicatedRoutes.includes(key)) {
      fail("REGISTRY_CONTRACT_ROUTE_MISSING", `${path}.dedicatedRoutes: falta declarar ${key} para ${code}.`);
    }
    if (profileWide && dedicatedRoutes.includes(key)) {
      fail("REGISTRY_CONTRACT_ROUTE_INVALID", `${path}.dedicatedRoutes: ${key} es una ruta compartida del perfil, no dedicada.`);
    }
  }
  return { input, output, dedicatedRoutes };
}

function parsePermissions(
  value: unknown,
  path: string,
  code: CanonicalFederationCode,
  contracts: FederationContracts,
  shared: FederationSharedContracts,
): FederationPermissions {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["adminRole", "nodeAuthentication", "sessionSurface"], path);
  const adminRole = requireString(obj.adminRole, `${path}.adminRole`, "REGISTRY_PERMISSION_INVALID");
  if (adminRole !== "admin") {
    fail("REGISTRY_PERMISSION_INVALID", `${path}.adminRole debe ser admin.`);
  }
  const nodeAuthentication = requireString(
    obj.nodeAuthentication,
    `${path}.nodeAuthentication`,
    "REGISTRY_PERMISSION_INVALID",
  );
  if (nodeAuthentication !== "ed25519-signed-request") {
    fail("REGISTRY_PERMISSION_INVALID", `${path}.nodeAuthentication debe ser ed25519-signed-request.`);
  }
  const sessionSurface = requireStringArray(obj.sessionSurface, `${path}.sessionSurface`);
  const routeByKey = new Map(shared.routes.map((route) => [`${route.method} ${route.path}`, route]));
  for (const routeKey of sessionSurface) {
    const route = routeByKey.get(routeKey);
    if (!route || !route.appliesTo.includes(code) || !route.auth.includes("session")) {
      fail("REGISTRY_PERMISSION_INVALID", `${path}.sessionSurface: ${routeKey} no es una ruta de sesión aplicable a ${code}.`);
    }
  }
  for (const routeKey of contracts.dedicatedRoutes) {
    const route = routeByKey.get(routeKey);
    if (route?.auth.includes("session") && !sessionSurface.includes(routeKey)) {
      fail("REGISTRY_PERMISSION_INVALID", `${path}.sessionSurface: falta declarar la ruta de sesión ${routeKey}.`);
    }
  }
  return { adminRole, nodeAuthentication, sessionSurface };
}

function parseOperationalState(value: unknown, path: string): FederationOperationalState {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["status", "inRepoImplementation", "gaps", "evidenceRef"], path);
  const status = requireString(obj.status, `${path}.status`, "REGISTRY_OPERATIONAL_STATE_INVALID");
  if (status !== "UNVERIFIED" && status !== "VERIFIED_IN_TEST_ENVIRONMENT" && status !== "VERIFIED_PRODUCTION") {
    fail("REGISTRY_OPERATIONAL_STATE_INVALID", `${path}.status no es un estado operativo permitido.`);
  }
  const inRepoImplementation = requireStringArray(obj.inRepoImplementation, `${path}.inRepoImplementation`, {
    minLength: 1,
  });
  const gaps = requireStringArray(obj.gaps, `${path}.gaps`);
  if (status === "UNVERIFIED" && gaps.length === 0) {
    fail("REGISTRY_OPERATIONAL_STATE_INVALID", `${path}.gaps no puede estar vacío mientras el estado sea UNVERIFIED.`);
  }
  if (status !== "UNVERIFIED") {
    const evidenceRef = requireRepoPath(obj.evidenceRef, `${path}.evidenceRef`);
    return { status, inRepoImplementation, gaps, evidenceRef };
  }
  if (obj.evidenceRef !== undefined) {
    fail("REGISTRY_OPERATIONAL_STATE_INVALID", `${path}.evidenceRef sólo se permite con estado verificado.`);
  }
  return { status, inRepoImplementation, gaps };
}

function parseFederation(
  value: unknown,
  index: number,
  shared: FederationSharedContracts,
): CanonicalFederationDefinition {
  const path = `federations[${index}]`;
  const obj = requireRecord(value, path);
  rejectUnknownKeys(
    obj,
    [
      "code",
      "id",
      "name",
      "responsibility",
      "functionalOwner",
      "allowedTasks",
      "contracts",
      "allowedDependencies",
      "dependencyNote",
      "permissions",
      "availability",
      "operationalState",
      "migrations",
      "evidence",
    ],
    path,
  );
  const code = requireCode(obj.code, `${path}.code`);
  const id = requireString(obj.id, `${path}.id`, "REGISTRY_FIELD_INVALID");
  if (!/^fed\.[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id)) {
    fail("REGISTRY_FIELD_INVALID", `${path}.id debe tener forma fed.<slug>.`);
  }
  const name = requireString(obj.name, `${path}.name`);
  const responsibility = requireString(obj.responsibility, `${path}.responsibility`);
  const functionalOwner = parseFunctionalOwner(obj.functionalOwner, `${path}.functionalOwner`);

  const allowedTasks = requireStringArray(obj.allowedTasks, `${path}.allowedTasks`, { minLength: 1 }).map(
    (task, taskIndex) => requireTask(task, `${path}.allowedTasks[${taskIndex}]`),
  );
  for (const requiredTask of REQUIRED_FEDERATION_NODE_TASKS) {
    if (!allowedTasks.includes(requiredTask)) {
      fail("REGISTRY_TASK_POLICY_INVALID", `${path}.allowedTasks debe incluir ${requiredTask}.`);
    }
  }
  const extraTasks = allowedTasks.filter(
    (task) => !(REQUIRED_FEDERATION_NODE_TASKS as readonly string[]).includes(task),
  );
  const expectedExtra = code === "F4" ? ["knowledge.lookup"] : code === "F5" ? ["isabella.inference"] : [];
  if (
    extraTasks.length !== expectedExtra.length ||
    extraTasks.some((task) => !expectedExtra.includes(task))
  ) {
    fail(
      "REGISTRY_TASK_POLICY_INVALID",
      `${path}.allowedTasks: ${code} sólo puede declarar las tareas base${code === "F4" ? " y knowledge.lookup" : code === "F5" ? " e isabella.inference" : ""}.`,
    );
  }

  const contracts = parseContracts(obj.contracts, `${path}.contracts`, code, shared);
  if (!Array.isArray(obj.allowedDependencies)) {
    fail("REGISTRY_FIELD_INVALID", `${path}.allowedDependencies: se esperaba un arreglo.`);
  }
  const allowedDependencies = requireStringArray(
    obj.allowedDependencies,
    `${path}.allowedDependencies`,
  ).map((dependency, dependencyIndex) => requireCode(dependency, `${path}.allowedDependencies[${dependencyIndex}]`));
  if (allowedDependencies.includes(code)) {
    fail("REGISTRY_FIELD_INVALID", `${path}.allowedDependencies: una federación no puede depender de sí misma.`);
  }
  const dependencyNote = requireString(obj.dependencyNote, `${path}.dependencyNote`);
  const permissions = parsePermissions(obj.permissions, `${path}.permissions`, code, contracts, shared);

  const availabilityObj = requireRecord(obj.availability, `${path}.availability`);
  rejectUnknownKeys(
    availabilityObj,
    ["minLiveNodes", "heartbeatFreshnessSeconds", "requiredForAllFederationsLive"],
    `${path}.availability`,
  );
  const minLiveNodes = requirePositiveInteger(availabilityObj.minLiveNodes, `${path}.availability.minLiveNodes`);
  if (minLiveNodes !== 1) {
    fail("REGISTRY_AVAILABILITY_INVALID", `${path}.availability.minLiveNodes debe ser 1 para el perfil v2.`);
  }
  const heartbeatFreshnessSeconds = requirePositiveInteger(
    availabilityObj.heartbeatFreshnessSeconds,
    `${path}.availability.heartbeatFreshnessSeconds`,
  );
  if (heartbeatFreshnessSeconds !== shared.heartbeatFreshnessSeconds) {
    fail("REGISTRY_AVAILABILITY_INVALID", `${path}.availability.heartbeatFreshnessSeconds debe coincidir con sharedContracts.`);
  }
  if (availabilityObj.requiredForAllFederationsLive !== true) {
    fail("REGISTRY_AVAILABILITY_INVALID", `${path}.availability.requiredForAllFederationsLive debe ser true.`);
  }

  const operationalState = parseOperationalState(obj.operationalState, `${path}.operationalState`);
  const migrations = requireStringArray(obj.migrations, `${path}.migrations`, { minLength: 1 }).map(
    (migration, migrationIndex) => requireRepoPath(migration, `${path}.migrations[${migrationIndex}]`),
  );
  const evidence = requireStringArray(obj.evidence, `${path}.evidence`, { minLength: 1 }).map(
    (item, evidenceIndex) => requireRepoPath(item, `${path}.evidence[${evidenceIndex}]`),
  );

  return {
    code,
    id,
    name,
    responsibility,
    functionalOwner,
    allowedTasks,
    contracts,
    allowedDependencies,
    dependencyNote,
    permissions,
    availability: {
      minLiveNodes,
      heartbeatFreshnessSeconds,
      requiredForAllFederationsLive: true,
    },
    operationalState,
    migrations,
    evidence,
  };
}

/** Valida el registro canónico v2 y devuelve una copia normalizada. */
export function parseFederationRegistry(value: unknown): CanonicalFederationRegistry {
  const path = "registry";
  const obj = requireRecord(value, path);
  rejectUnknownKeys(
    obj,
    [
      "schema",
      "registryRevision",
      "profileId",
      "profileVersion",
      "effectiveFrom",
      "taxonomyScope",
      "statement",
      "sharedContracts",
      "federations",
    ],
    path,
  );
  if (obj.schema !== FEDERATION_REGISTRY_SCHEMA) {
    fail("REGISTRY_SCHEMA_INVALID", `${path}.schema debe ser ${FEDERATION_REGISTRY_SCHEMA}.`);
  }
  if (obj.profileId !== CANONICAL_FEDERATION_PROFILE_ID) {
    fail("REGISTRY_PROFILE_INVALID", `${path}.profileId debe ser ${CANONICAL_FEDERATION_PROFILE_ID}.`);
  }
  if (obj.profileVersion !== CANONICAL_FEDERATION_PROFILE_VERSION) {
    fail("REGISTRY_PROFILE_INVALID", `${path}.profileVersion debe ser ${CANONICAL_FEDERATION_PROFILE_VERSION}.`);
  }
  if (obj.taxonomyScope !== "canonical-operational-profile-only") {
    fail("REGISTRY_SCOPE_INVALID", `${path}.taxonomyScope debe ser canonical-operational-profile-only.`);
  }
  const statement = requireString(obj.statement, `${path}.statement`);
  const registryRevision = requirePositiveInteger(obj.registryRevision, `${path}.registryRevision`);
  const effectiveFrom = requireDate(obj.effectiveFrom, `${path}.effectiveFrom`);
  const sharedContracts = parseSharedContracts(obj.sharedContracts, `${path}.sharedContracts`);

  if (!Array.isArray(obj.federations) || obj.federations.length !== CANONICAL_FEDERATION_CODES.length) {
    fail("REGISTRY_COVERAGE_INVALID", `${path}.federations debe contener exactamente ${CANONICAL_FEDERATION_CODES.length} federaciones.`);
  }
  const federations = obj.federations.map((item, index) => parseFederation(item, index, sharedContracts));
  const codes = federations.map((item) => item.code);
  if (codes.some((code, index) => code !== CANONICAL_FEDERATION_CODES[index])) {
    fail("REGISTRY_COVERAGE_INVALID", `${path}.federations debe listar F1..F7 en orden, sin duplicados.`);
  }
  if (new Set(federations.map((item) => item.id)).size !== federations.length) {
    fail("REGISTRY_DUPLICATE_VALUE", `${path}.federations: ids estables duplicados.`);
  }
  if (new Set(federations.map((item) => item.name)).size !== federations.length) {
    fail("REGISTRY_DUPLICATE_VALUE", `${path}.federations: nombres duplicados.`);
  }

  return {
    schema: FEDERATION_REGISTRY_SCHEMA,
    registryRevision,
    profileId: CANONICAL_FEDERATION_PROFILE_ID,
    profileVersion: CANONICAL_FEDERATION_PROFILE_VERSION,
    effectiveFrom,
    taxonomyScope: "canonical-operational-profile-only",
    statement,
    sharedContracts,
    federations,
  };
}

export interface LegacyTaxonomyItem {
  readonly legacyId: string;
  readonly code?: string;
  readonly label: string;
}

export interface LegacyTaxonomy {
  readonly id: string;
  readonly profileLabel: string;
  readonly status: "legacy-divergent";
  readonly sourceRefs: readonly string[];
  readonly note: string;
  readonly items: readonly LegacyTaxonomyItem[];
}

export interface TaxonomyMappingPolicy {
  readonly defaultOutcome: "UNMAPPED";
  readonly rule: string;
  readonly decisionAuthority: string;
}

export interface TaxonomyMappingDecision {
  readonly id: string;
  readonly taxonomyId: string;
  readonly legacyId: string;
  readonly outcome: "MAPPED" | "NO_EQUIVALENCE";
  readonly canonicalCode?: CanonicalFederationCode;
  readonly decidedBy: string;
  readonly decidedAt: string;
  readonly rationale: string;
  readonly sourceRef: string;
}

export interface TaxonomyAdapterCatalog {
  readonly schema: typeof FEDERATION_ADAPTERS_SCHEMA;
  readonly revision: number;
  readonly targetProfileId: typeof CANONICAL_FEDERATION_PROFILE_ID;
  readonly targetProfileVersion: typeof CANONICAL_FEDERATION_PROFILE_VERSION;
  readonly mappingPolicy: TaxonomyMappingPolicy;
  readonly taxonomies: readonly LegacyTaxonomy[];
  readonly decisions: readonly TaxonomyMappingDecision[];
}

export type LegacyFederationResolution =
  | {
      readonly status: "MAPPED";
      readonly canonicalCode: CanonicalFederationCode;
      readonly taxonomyId: string;
      readonly legacyId: string;
      readonly decisionId: string;
    }
  | {
      readonly status: "NO_EQUIVALENCE";
      readonly canonicalCode: null;
      readonly taxonomyId: string;
      readonly legacyId: string;
      readonly decisionId: string;
    }
  | {
      readonly status: "UNMAPPED";
      readonly canonicalCode: null;
      readonly taxonomyId: string;
      readonly legacyId: string;
      readonly reason: "NO_RECORDED_DECISION";
    };

function parseTaxonomy(value: unknown, path: string): LegacyTaxonomy {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(obj, ["id", "profileLabel", "status", "sourceRefs", "note", "items"], path);
  const id = requireString(obj.id, `${path}.id`, "REGISTRY_ADAPTER_INVALID");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id)) {
    fail("REGISTRY_ADAPTER_INVALID", `${path}.id debe tener forma slug.`);
  }
  const profileLabel = requireString(obj.profileLabel, `${path}.profileLabel`, "REGISTRY_ADAPTER_INVALID");
  if (obj.status !== "legacy-divergent") {
    fail("REGISTRY_ADAPTER_INVALID", `${path}.status debe ser legacy-divergent.`);
  }
  const sourceRefs = requireStringArray(obj.sourceRefs, `${path}.sourceRefs`, { minLength: 1 }).map(
    (ref, index) => requireRepoPath(ref, `${path}.sourceRefs[${index}]`, true),
  );
  const note = requireString(obj.note, `${path}.note`, "REGISTRY_ADAPTER_INVALID");
  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    fail("REGISTRY_ADAPTER_INVALID", `${path}.items: se requiere al menos un elemento.`);
  }
  const legacyIds = new Set<string>();
  const codes = new Set<string>();
  const items: LegacyTaxonomyItem[] = obj.items.map((item, index) => {
    const itemPath = `${path}.items[${index}]`;
    const itemObj = requireRecord(item, itemPath);
    rejectUnknownKeys(itemObj, ["legacyId", "code", "label"], itemPath);
    const legacyId = requireString(itemObj.legacyId, `${itemPath}.legacyId`, "REGISTRY_ADAPTER_INVALID");
    if (legacyIds.has(legacyId)) {
      fail("REGISTRY_DUPLICATE_VALUE", `${itemPath}.legacyId duplicado dentro de la taxonomía.`);
    }
    legacyIds.add(legacyId);
    const label = requireString(itemObj.label, `${itemPath}.label`, "REGISTRY_ADAPTER_INVALID");
    if (itemObj.code !== undefined) {
      const code = requireString(itemObj.code, `${itemPath}.code`, "REGISTRY_ADAPTER_INVALID");
      if (codes.has(code)) {
        fail("REGISTRY_DUPLICATE_VALUE", `${itemPath}.code duplicado dentro de la taxonomía.`);
      }
      codes.add(code);
      return { legacyId, code, label };
    }
    return { legacyId, label };
  });
  return { id, profileLabel, status: "legacy-divergent", sourceRefs, note, items };
}

function parseDecision(
  value: unknown,
  path: string,
  taxonomies: ReadonlyMap<string, LegacyTaxonomy>,
  decisionIds: Set<string>,
  decisionPairs: Set<string>,
): TaxonomyMappingDecision {
  const obj = requireRecord(value, path);
  rejectUnknownKeys(
    obj,
    [
      "id",
      "taxonomyId",
      "legacyId",
      "outcome",
      "canonicalCode",
      "decidedBy",
      "decidedAt",
      "rationale",
      "sourceRef",
    ],
    path,
  );
  const id = requireString(obj.id, `${path}.id`, "REGISTRY_DECISION_INVALID");
  if (decisionIds.has(id)) fail("REGISTRY_DUPLICATE_VALUE", `${path}.id: decisión duplicada.`);
  decisionIds.add(id);
  const taxonomyId = requireString(obj.taxonomyId, `${path}.taxonomyId`, "REGISTRY_DECISION_INVALID");
  const taxonomy = taxonomies.get(taxonomyId);
  if (!taxonomy) {
    fail("REGISTRY_DECISION_INVALID", `${path}.taxonomyId: taxonomía desconocida ${taxonomyId}.`);
  }
  const legacyId = requireString(obj.legacyId, `${path}.legacyId`, "REGISTRY_DECISION_INVALID");
  if (!taxonomy.items.some((item) => item.legacyId === legacyId)) {
    fail("REGISTRY_DECISION_INVALID", `${path}.legacyId: ${legacyId} no existe en ${taxonomyId}.`);
  }
  const pairKey = `${taxonomyId}\u0000${legacyId}`;
  if (decisionPairs.has(pairKey)) {
    fail("REGISTRY_DECISION_INVALID", `${path}: ya existe una decisión para ${taxonomyId}/${legacyId}.`);
  }
  decisionPairs.add(pairKey);
  const outcome = requireString(obj.outcome, `${path}.outcome`, "REGISTRY_DECISION_INVALID");
  if (outcome !== "MAPPED" && outcome !== "NO_EQUIVALENCE") {
    fail("REGISTRY_DECISION_INVALID", `${path}.outcome debe ser MAPPED o NO_EQUIVALENCE.`);
  }
  const decidedBy = requireString(obj.decidedBy, `${path}.decidedBy`, "REGISTRY_DECISION_INVALID");
  const decidedAt = requireDate(obj.decidedAt, `${path}.decidedAt`);
  const rationale = requireString(obj.rationale, `${path}.rationale`, "REGISTRY_DECISION_INVALID");
  const sourceRef = requireRepoPath(obj.sourceRef, `${path}.sourceRef`, true);
  if (outcome === "MAPPED") {
    const canonicalCode = requireCode(obj.canonicalCode, `${path}.canonicalCode`);
    return {
      id,
      taxonomyId,
      legacyId,
      outcome,
      canonicalCode,
      decidedBy,
      decidedAt,
      rationale,
      sourceRef,
    };
  }
  if (obj.canonicalCode !== undefined) {
    fail("REGISTRY_DECISION_INVALID", `${path}.canonicalCode no debe existir con outcome NO_EQUIVALENCE.`);
  }
  return { id, taxonomyId, legacyId, outcome, decidedBy, decidedAt, rationale, sourceRef };
}

/** Valida el catálogo de adaptadores y sus decisiones de correspondencia. */
export function parseTaxonomyAdapters(
  value: unknown,
  registry?: CanonicalFederationRegistry,
): TaxonomyAdapterCatalog {
  const path = "adapters";
  const obj = requireRecord(value, path);
  rejectUnknownKeys(
    obj,
    [
      "schema",
      "revision",
      "targetProfileId",
      "targetProfileVersion",
      "mappingPolicy",
      "taxonomies",
      "decisions",
    ],
    path,
  );
  if (obj.schema !== FEDERATION_ADAPTERS_SCHEMA) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.schema debe ser ${FEDERATION_ADAPTERS_SCHEMA}.`);
  }
  if (obj.targetProfileId !== CANONICAL_FEDERATION_PROFILE_ID) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.targetProfileId no coincide con el perfil canónico.`);
  }
  if (obj.targetProfileVersion !== CANONICAL_FEDERATION_PROFILE_VERSION) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.targetProfileVersion no coincide con el perfil canónico.`);
  }
  if (
    registry &&
    (registry.profileId !== obj.targetProfileId || registry.profileVersion !== obj.targetProfileVersion)
  ) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}: el perfil objetivo no coincide con el registro.`);
  }
  const revision = requirePositiveInteger(obj.revision, `${path}.revision`);
  const policyObj = requireRecord(obj.mappingPolicy, `${path}.mappingPolicy`);
  rejectUnknownKeys(policyObj, ["defaultOutcome", "rule", "decisionAuthority"], `${path}.mappingPolicy`);
  if (policyObj.defaultOutcome !== "UNMAPPED") {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.mappingPolicy.defaultOutcome debe ser UNMAPPED.`);
  }
  const mappingPolicy: TaxonomyMappingPolicy = {
    defaultOutcome: "UNMAPPED",
    rule: requireString(policyObj.rule, `${path}.mappingPolicy.rule`, "REGISTRY_ADAPTER_SCHEMA_INVALID"),
    decisionAuthority: requireString(
      policyObj.decisionAuthority,
      `${path}.mappingPolicy.decisionAuthority`,
      "REGISTRY_ADAPTER_SCHEMA_INVALID",
    ),
  };
  if (!Array.isArray(obj.taxonomies) || obj.taxonomies.length === 0) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.taxonomies: se requiere al menos una taxonomía.`);
  }
  const taxonomies = obj.taxonomies.map((taxonomy, index) => parseTaxonomy(taxonomy, `${path}.taxonomies[${index}]`));
  if (new Set(taxonomies.map((taxonomy) => taxonomy.id)).size !== taxonomies.length) {
    fail("REGISTRY_DUPLICATE_VALUE", `${path}.taxonomies: ids duplicados.`);
  }
  const taxonomyIndex = new Map(taxonomies.map((taxonomy) => [taxonomy.id, taxonomy]));
  if (!Array.isArray(obj.decisions)) {
    fail("REGISTRY_ADAPTER_SCHEMA_INVALID", `${path}.decisions: se esperaba un arreglo.`);
  }
  const decisionIds = new Set<string>();
  const decisionPairs = new Set<string>();
  const decisions = obj.decisions.map((decision, index) =>
    parseDecision(decision, `${path}.decisions[${index}]`, taxonomyIndex, decisionIds, decisionPairs),
  );
  return {
    schema: FEDERATION_ADAPTERS_SCHEMA,
    revision,
    targetProfileId: CANONICAL_FEDERATION_PROFILE_ID,
    targetProfileVersion: CANONICAL_FEDERATION_PROFILE_VERSION,
    mappingPolicy,
    taxonomies,
    decisions,
  };
}

/** Digest determinista del registro canónico ya validado. */
export function federationRegistryDigest(registry: CanonicalFederationRegistry): string {
  return `sha256:${sha256Hex(
    canonicalJson({
      domain: FEDERATION_REGISTRY_DIGEST_DOMAIN,
      schema: registry.schema,
      value: registry,
    }),
  )}`;
}

/** Resuelve una entrada de taxonomía divergente sin inferir equivalencias. */
export function resolveLegacyFederation(
  catalog: TaxonomyAdapterCatalog,
  taxonomyId: string,
  legacyId: string,
): LegacyFederationResolution {
  const taxonomy = catalog.taxonomies.find((item) => item.id === taxonomyId);
  if (!taxonomy) {
    fail("UNKNOWN_LEGACY_TAXONOMY", `Taxonomía desconocida: ${taxonomyId}.`);
  }
  if (!taxonomy.items.some((item) => item.legacyId === legacyId)) {
    fail("UNKNOWN_LEGACY_ITEM", `Elemento ${legacyId} inexistente en la taxonomía ${taxonomyId}.`);
  }
  const decision = catalog.decisions.find(
    (item) => item.taxonomyId === taxonomyId && item.legacyId === legacyId,
  );
  if (!decision) {
    return {
      status: "UNMAPPED",
      canonicalCode: null,
      taxonomyId,
      legacyId,
      reason: "NO_RECORDED_DECISION",
    };
  }
  if (decision.outcome === "NO_EQUIVALENCE") {
    return {
      status: "NO_EQUIVALENCE",
      canonicalCode: null,
      taxonomyId,
      legacyId,
      decisionId: decision.id,
    };
  }
  if (!decision.canonicalCode) {
    fail("REGISTRY_DECISION_INVALID", `La decisión ${decision.id} no declara canonicalCode.`);
  }
  return {
    status: "MAPPED",
    canonicalCode: decision.canonicalCode,
    taxonomyId,
    legacyId,
    decisionId: decision.id,
  };
}

export function getCanonicalFederation(
  registry: CanonicalFederationRegistry,
  code: CanonicalFederationCode,
): CanonicalFederationDefinition | undefined {
  return registry.federations.find((federation) => federation.code === code);
}

export function allowedTasksForFederation(
  registry: CanonicalFederationRegistry,
  code: CanonicalFederationCode,
): readonly CanonicalFederationTask[] {
  return getCanonicalFederation(registry, code)?.allowedTasks ?? [];
}

export function isFederationTaskAllowed(
  registry: CanonicalFederationRegistry,
  code: CanonicalFederationCode,
  task: CanonicalFederationTask,
): boolean {
  return allowedTasksForFederation(registry, code).includes(task);
}

export function legacyTaxonomyItemCount(catalog: TaxonomyAdapterCatalog): number {
  return catalog.taxonomies.reduce((sum, taxonomy) => sum + taxonomy.items.length, 0);
}
