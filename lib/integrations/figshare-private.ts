import "server-only";

export const FIGSHARE_API_BASE_URL = "https://api.figshare.com/v2" as const;

export interface FigshareArticleSummary {
  readonly id: number;
  readonly title: string;
  readonly doi?: string;
  readonly url_public_html?: string;
  readonly published_date?: string | null;
  readonly modified_date?: string | null;
  readonly defined_type?: number;
  readonly tags?: readonly string[];
}

export interface FigshareDraftInput {
  readonly title: string;
  readonly description: string;
  readonly defined_type?: number;
  readonly tags?: readonly string[];
  readonly references?: readonly string[];
}

export interface FigshareClientOptions {
  readonly token?: string;
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

export class FigshareApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super("FIGSHARE_API_" + status + ":" + code);
    this.name = "FigshareApiError";
    this.status = status;
    this.code = code;
  }
}

function resolveBaseUrl(value?: string): string {
  const raw = (value ?? process.env.FIGSHARE_API_BASE_URL ?? FIGSHARE_API_BASE_URL).trim().replace(/\/+$/, "");
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("FIGSHARE_BASE_URL_INVALID"); }
  const allowedHost = url.hostname === "api.figshare.com" || url.hostname.endsWith(".figshare.com");
  if (url.protocol !== "https:" || !allowedHost || url.username || url.password || url.search || url.hash) {
    throw new Error("FIGSHARE_BASE_URL_UNSAFE");
  }
  return url.toString().replace(/\/$/, "");
}

function validateArticleId(id: number): number {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("FIGSHARE_ARTICLE_ID_INVALID");
  return id;
}

function validateDraft(input: FigshareDraftInput): FigshareDraftInput {
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 3 || title.length > 200) throw new Error("FIGSHARE_TITLE_INVALID");
  if (description.length < 10 || description.length > 100_000) throw new Error("FIGSHARE_DESCRIPTION_INVALID");
  const defined_type = input.defined_type ?? 3;
  if (!Number.isInteger(defined_type) || defined_type < 1 || defined_type > 100) throw new Error("FIGSHARE_DEFINED_TYPE_INVALID");
  const tags = input.tags ?? [];
  if (!Array.isArray(tags) || tags.length > 20 || tags.some((tag) => typeof tag !== "string" || tag.trim().length < 1 || tag.trim().length > 100)) {
    throw new Error("FIGSHARE_TAGS_INVALID");
  }
  const references = input.references ?? [];
  if (!Array.isArray(references) || references.length > 100 || references.some((ref) => typeof ref !== "string" || ref.trim().length < 1 || ref.trim().length > 2_000)) {
    throw new Error("FIGSHARE_REFERENCES_INVALID");
  }
  return { title, description, defined_type, tags: tags.map((tag) => tag.trim()), references: references.map((ref) => ref.trim()) };
}

/** Server-only Figshare client. No user-controlled URL and no secret-bearing errors. */
export function createFigshareClient(options: FigshareClientOptions = {}) {
  const token = (options.token ?? process.env.FIGSHARE_API_TOKEN ?? "").trim();
  const baseUrl = resolveBaseUrl(options.baseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = Math.max(1_000, Math.min(20_000, options.timeoutMs ?? 10_000));
  const isConfigured = () => token.length >= 16;

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!isConfigured()) throw new Error("FIGSHARE_TOKEN_NOT_CONFIGURED");
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("..")) throw new Error("FIGSHARE_PATH_INVALID");
    const response = await fetchImpl(baseUrl + path, {
      ...init,
      headers: {
        accept: "application/json",
        authorization: "token " + token,
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...init.headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new FigshareApiError(response.status, response.status === 401 || response.status === 403
        ? "AUTHORIZATION_FAILED" : response.status === 429 ? "RATE_LIMITED" : "REQUEST_FAILED");
    }
    return await response.json() as T;
  }

  return {
    isConfigured,
    async listMyArticles(page = 1, pageSize = 20): Promise<readonly FigshareArticleSummary[]> {
      if (!Number.isInteger(page) || page < 1 || page > 10_000) throw new Error("FIGSHARE_PAGE_INVALID");
      if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new Error("FIGSHARE_PAGE_SIZE_INVALID");
      return request<FigshareArticleSummary[]>("/account/articles?page=" + page + "&page_size=" + pageSize);
    },
    async getMyArticle(id: number): Promise<FigshareArticleSummary> {
      return request<FigshareArticleSummary>("/account/articles/" + validateArticleId(id));
    },
    /** Creates a private draft only; does not upload files or publish. */
    async createDraft(input: FigshareDraftInput): Promise<FigshareArticleSummary> {
      return request<FigshareArticleSummary>("/account/articles", { method: "POST", body: JSON.stringify(validateDraft(input)) });
    },
  };
}
