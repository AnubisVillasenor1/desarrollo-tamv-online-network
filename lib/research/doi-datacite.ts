import { randomBytes } from "node:crypto";
import { buildDoiDepositPackage, type DoiMetadataInput } from "./doi-anchor.ts";

/**
 * Emisión real de DOI contra la API REST de DataCite.
 *
 * - Requiere credenciales del repositorio TAMV (`DATACITE_REPOSITORY_ID`,
 *   `DATACITE_PASSWORD`) y un prefijo asignado (`TAMV_DOI_PREFIX`). Sin
 *   cualquiera de ellos el módulo falla cerrado y no fabrica identificadores.
 * - Envía el payload JSON:API (schema kernel-4) con `event: "publish"` para
 *   que el DOI quede en estado `findable`.
 * - `DATACITE_API_URL` permite apuntar al sistema de pruebas de DataCite
 *   (https://api.test.datacite.org).
 */

export const DATACITE_DEFAULT_API_URL = "https://api.datacite.org";
export const DATACITE_REQUIRED_CONFIG = [
  "DATACITE_REPOSITORY_ID",
  "DATACITE_PASSWORD",
  "TAMV_DOI_PREFIX",
] as const;

const DOI_PREFIX_PATTERN = /^10\.\d{4,9}$/;
const DATACITE_RESOURCE_TYPES = new Set([
  "Text",
  "Dataset",
  "Software",
  "Preprint",
  "JournalArticle",
  "Book",
  "BookChapter",
  "ConferencePaper",
  "Report",
  "Thesis",
  "Collection",
  "Audiovisual",
  "Image",
  "Sound",
  "Workflow",
  "Other",
]);

export type DoiErrorCode =
  | "DOI_CONFIG_INVALID"
  | "DOI_METADATA_INVALID"
  | "DOI_AUTH_FAILED"
  | "DOI_METADATA_REJECTED"
  | "DOI_RATE_LIMITED"
  | "DOI_UNREACHABLE"
  | "DOI_RESPONSE_INVALID";

export class DoiError extends Error {
  readonly code: DoiErrorCode;
  readonly status: number | null;
  constructor(code: DoiErrorCode, message: string, status: number | null = null) {
    super(`${code}: ${message}`);
    this.name = "DoiError";
    this.code = code;
    this.status = status;
  }
}

export interface DataCiteConfig {
  apiUrl: string;
  repositoryId: string;
  password: string;
}

export type DataCiteConfigResult =
  | { configured: true; config: DataCiteConfig }
  | { configured: false; blockedBy: string[] };

export function dataCiteConfig(env: Record<string, string | undefined> = process.env): DataCiteConfigResult {
  const blockedBy: string[] = [];
  const repositoryId = env.DATACITE_REPOSITORY_ID?.trim() ?? "";
  const password = env.DATACITE_PASSWORD ?? "";
  const prefix = env.TAMV_DOI_PREFIX?.trim() ?? "";
  const rawApiUrl = env.DATACITE_API_URL?.trim() || DATACITE_DEFAULT_API_URL;

  if (!repositoryId) blockedBy.push("DATACITE_REPOSITORY_ID requerido (credencial del repositorio DataCite)");
  if (!password) blockedBy.push("DATACITE_PASSWORD requerido");
  if (!prefix) blockedBy.push("TAMV_DOI_PREFIX requerido (prefijo DOI 10.xxxx asignado por DataCite)");
  else if (!DOI_PREFIX_PATTERN.test(prefix)) blockedBy.push("TAMV_DOI_PREFIX debe tener formato 10.xxxx");

  let apiUrl: URL | null = null;
  try {
    apiUrl = new URL(rawApiUrl);
  } catch {
    blockedBy.push("DATACITE_API_URL no es una URL válida");
  }
  if (apiUrl && (apiUrl.protocol !== "https:" || apiUrl.username || apiUrl.password)) {
    blockedBy.push("DATACITE_API_URL debe ser https:// sin credenciales");
  }

  if (blockedBy.length > 0 || !apiUrl) return { configured: false, blockedBy };
  return { configured: true, config: { apiUrl: apiUrl.origin, repositoryId, password } };
}

export interface MintDoiInput extends DoiMetadataInput {
  description?: string;
  suffix?: string;
  resourceTypeGeneral?: string;
}

export interface MintedDoi {
  doi: string;
  state: string | null;
  resolverUrl: string;
  apiUrl: string;
  repositoryId: string;
  createdAt: string | null;
}

function buildSuffix(input: MintDoiInput, digest: string): string {
  const candidate = input.suffix?.trim();
  if (candidate) {
    if (!/^[A-Za-z0-9._-]{2,120}$/.test(candidate)) {
      throw new DoiError("DOI_METADATA_INVALID", "suffix debe usar letras, dígitos, punto, guion o guion bajo");
    }
    return candidate;
  }
  return `tamv.${digest.slice(0, 10)}.${randomBytes(4).toString("hex")}`;
}

export function buildDataCitePayload(input: MintDoiInput, prefix: string) {
  const pkg = buildDoiDepositPackage(input);
  if (!pkg.valid) throw new DoiError("DOI_METADATA_INVALID", pkg.errors.join("; "));
  const resourceTypeGeneral = input.resourceTypeGeneral ?? input.resourceType ?? "Text";
  if (!DATACITE_RESOURCE_TYPES.has(resourceTypeGeneral)) {
    throw new DoiError(
      "DOI_METADATA_INVALID",
      `resourceTypeGeneral no permitido: ${resourceTypeGeneral} (usa uno de DataCite)`,
    );
  }
  const suffix = buildSuffix(input, pkg.digest);
  const doi = `${prefix}/${suffix}`;
  const attributes: Record<string, unknown> = {
    doi,
    event: "publish",
    titles: [{ title: input.title.trim() }],
    creators: input.creators.map((name) => ({ name: name.trim() })),
    publisher: input.publisher.trim(),
    publicationYear: input.publicationYear,
    types: { resourceTypeGeneral },
    language: input.language ?? "es",
    url: input.url,
    schemaVersion: "http://datacite.org/schema/kernel-4",
  };
  if (input.description?.trim()) {
    attributes.descriptions = [{ description: input.description.trim(), descriptionType: "Abstract" }];
  }
  if (!attributes.url) delete attributes.url;
  return {
    doi,
    payload: { data: { type: "dois", attributes } },
    metadataDigest: pkg.digest,
  };
}

export interface MintDoiOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function mintDoi(input: MintDoiInput, options: MintDoiOptions = {}): Promise<MintedDoi> {
  const env = options.env ?? process.env;
  const configResult = dataCiteConfig(env);
  if (!configResult.configured) {
    throw new DoiError("DOI_CONFIG_INVALID", configResult.blockedBy.join("; "));
  }
  const { config } = configResult;
  const prefix = env.TAMV_DOI_PREFIX!.trim();
  const { doi, payload } = buildDataCitePayload(input, prefix);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 20_000;

  let response: Response;
  try {
    response = await fetchImpl(`${config.apiUrl}/dois`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${config.repositoryId}:${config.password}`, "utf8").toString("base64")}`,
        "content-type": "application/vnd.api+json",
        accept: "application/vnd.api+json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new DoiError("DOI_UNREACHABLE", error instanceof Error ? error.message : "fallo de red");
  }

  const text = await response.text();
  let parsedBody: Record<string, unknown> | null = null;
  try {
    parsedBody = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    parsedBody = null;
  }

  if (response.status === 401 || response.status === 403) {
    throw new DoiError("DOI_AUTH_FAILED", "DataCite rechazó las credenciales del repositorio", response.status);
  }
  if (response.status === 429) {
    throw new DoiError("DOI_RATE_LIMITED", "DataCite limitó las solicitudes; reintenta más tarde", response.status);
  }
  if (response.status === 422 || response.status === 400) {
    const errors = (parsedBody as { errors?: { title?: string; detail?: string }[] } | null)?.errors ?? [];
    const detail = errors.map((item) => item.title ?? item.detail ?? "metadato inválido").join("; ");
    throw new DoiError("DOI_METADATA_REJECTED", detail || `HTTP ${response.status}`, response.status);
  }
  if (!response.ok) {
    throw new DoiError("DOI_RESPONSE_INVALID", `DataCite respondió HTTP ${response.status}`, response.status);
  }

  const data = (parsedBody as {
    data?: { id?: string; attributes?: { state?: string; created?: string } };
  } | null)?.data;
  if (!data?.id || data.id !== doi) {
    throw new DoiError("DOI_RESPONSE_INVALID", "la respuesta de DataCite no confirma el DOI emitido", response.status);
  }
  return {
    doi: data.id,
    state: data.attributes?.state ?? null,
    resolverUrl: `https://doi.org/${data.id}`,
    apiUrl: `${config.apiUrl}/dois/${encodeURIComponent(data.id)}`,
    repositoryId: config.repositoryId,
    createdAt: data.attributes?.created ?? null,
  };
}

export function dataCiteStatus(env: Record<string, string | undefined> = process.env) {
  const result = dataCiteConfig(env);
  return result.configured
    ? {
        feature: "doi-datacite",
        ready: true,
        apiUrl: result.config.apiUrl,
        repositoryId: result.config.repositoryId,
        prefix: env.TAMV_DOI_PREFIX?.trim() ?? null,
      }
    : { feature: "doi-datacite", ready: false, blockedBy: result.blockedBy };
}
