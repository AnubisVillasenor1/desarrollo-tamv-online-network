import { createHash, randomBytes, webcrypto } from "node:crypto";
import * as asn1js from "asn1js";
import * as pkijs from "pkijs";

/**
 * Anclaje externo de evidencia con sellos de tiempo RFC 3161.
 *
 * - Construye un TimeStampReq real (SHA-256, nonce y certReq) y lo envía a una
 *   TSA por HTTP (application/timestamp-query).
 * - Verifica el TimeStampResp: firma CMS del TSTInfo con la cadena del sello,
 *   huella del mensaje, nonce, hora de generación, política y número de serie.
 * - La raíz de confianza puede fijarse con `TAMV_TSA_ROOT_PEM` (o DER base64);
 *   sin pin se confía en los certificados incluidos por la TSA y el resultado
 *   lo declara (`trustAnchor: "embedded"`), nunca se presenta como cadena
 *   validada contra una raíz propia.
 */

const ENGINE_NAME = "tamv-node-webcrypto";
let engineReady = false;
function ensureEngine(): void {
  if (engineReady) return;
  pkijs.setEngine(
    ENGINE_NAME,
    new pkijs.CryptoEngine({ name: ENGINE_NAME, crypto: webcrypto as unknown as Crypto }),
  );
  engineReady = true;
}

export const RFC3161_DEFAULT_TSA_URL = "https://freetsa.org/tsr";
const TST_INFO_OID = "1.2.840.113549.1.9.16.1.4";
const SHA256_OID = "2.16.840.1.101.3.4.2.1";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 64 * 1024;

export type TimestampErrorCode =
  | "TSA_CONFIG_INVALID"
  | "TSA_UNREACHABLE"
  | "TSA_HTTP_ERROR"
  | "TSA_RESPONSE_INVALID"
  | "TSA_REJECTED"
  | "TSA_TOKEN_INVALID"
  | "TSA_IMPRINT_MISMATCH"
  | "TSA_NONCE_MISMATCH"
  | "TSA_SIGNATURE_INVALID";

export class TimestampError extends Error {
  readonly code: TimestampErrorCode;
  constructor(code: TimestampErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = "TimestampError";
    this.code = code;
  }
}

export interface Rfc3161Config {
  tsaUrl: string;
  timeoutMs: number;
  /** Certificado raíz de la TSA en DER base64 (opcional, para fijar confianza). */
  rootCertificateDerBase64?: string;
}

export type Rfc3161ConfigResult =
  | { configured: true; config: Rfc3161Config }
  | { configured: false; blockedBy: string[] };

export function rfc3161Config(env: Record<string, string | undefined> = process.env): Rfc3161ConfigResult {
  const rawUrl = env.TAMV_TSA_URL?.trim() || RFC3161_DEFAULT_TSA_URL;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { configured: false, blockedBy: ["TAMV_TSA_URL no es una URL válida"] };
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    return { configured: false, blockedBy: ["TAMV_TSA_URL debe ser https:// sin credenciales"] };
  }
  const timeoutCandidate = Number(env.TAMV_TSA_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutCandidate) && timeoutCandidate >= 1_000 && timeoutCandidate <= 60_000
      ? Math.trunc(timeoutCandidate)
      : DEFAULT_TIMEOUT_MS;
  const rawRoot = env.TAMV_TSA_ROOT_PEM?.trim();
  let rootCertificateDerBase64: string | undefined;
  if (rawRoot) {
    if (rawRoot.includes("BEGIN CERTIFICATE")) {
      const body = rawRoot
        .replace(/-----(BEGIN|END) CERTIFICATE-----/g, "")
        .replace(/\s+/g, "");
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
        return { configured: false, blockedBy: ["TAMV_TSA_ROOT_PEM no contiene un certificado PEM válido"] };
      }
      rootCertificateDerBase64 = body;
    } else if (/^[A-Za-z0-9+/]+={0,2}$/.test(rawRoot.replace(/\s+/g, ""))) {
      rootCertificateDerBase64 = rawRoot.replace(/\s+/g, "");
    } else {
      return { configured: false, blockedBy: ["TAMV_TSA_ROOT_PEM debe ser PEM o DER base64"] };
    }
  }
  return { configured: true, config: { tsaUrl: url.toString(), timeoutMs, rootCertificateDerBase64 } };
}

function toBytes(data: string | Uint8Array): Uint8Array {
  return typeof data === "string" ? Buffer.from(data, "utf8") : data;
}

function createNonce(): number {
  const nonce = randomBytes(4).readUInt32BE(0);
  return nonce === 0 ? 1 : nonce;
}

function buildTimeStampRequest(digest: Uint8Array, nonce: number): Uint8Array {
  const request = new pkijs.TimeStampReq({
    version: 1,
    messageImprint: new pkijs.MessageImprint({
      hashAlgorithm: new pkijs.AlgorithmIdentifier({
        algorithmId: SHA256_OID,
        algorithmParams: new asn1js.Null(),
      }),
      hashedMessage: new asn1js.OctetString({ valueHex: digest }),
    }),
    nonce: new asn1js.Integer({ value: nonce }),
    certReq: true,
  });
  return new Uint8Array(request.toSchema().toBER(false));
}

interface ParsedToken {
  signatureValid: boolean;
  imprintValid: boolean;
  genTime: string;
  serialNumber: string;
  policy: string;
  nonce: number | null;
  digestHex: string;
  signerCommonName: string | null;
  trustAnchor: "pinned" | "embedded";
}

function tokenToSchema(tokenBase64: string): pkijs.ContentInfo {
  let schema: pkijs.ContentInfo;
  try {
    schema = pkijs.ContentInfo.fromBER(Buffer.from(tokenBase64, "base64"));
  } catch {
    throw new TimestampError("TSA_TOKEN_INVALID", "el sello no es un ContentInfo DER válido");
  }
  if (schema.contentType !== "1.2.840.113549.1.7.2") {
    throw new TimestampError("TSA_TOKEN_INVALID", "el sello no es un SignedData CMS");
  }
  return schema;
}

async function verifyToken(params: {
  tokenBase64: string;
  data: Uint8Array;
  expectedNonce?: number | null;
  rootCertificateDerBase64?: string;
}): Promise<ParsedToken> {
  ensureEngine();
  const contentInfo = tokenToSchema(params.tokenBase64);
  let signedData: pkijs.SignedData;
  try {
    signedData = new pkijs.SignedData({ schema: contentInfo.content });
  } catch {
    throw new TimestampError("TSA_TOKEN_INVALID", "el SignedData del sello no se pudo interpretar");
  }
  if (signedData.encapContentInfo.eContentType !== TST_INFO_OID) {
    throw new TimestampError("TSA_TOKEN_INVALID", "el contenido sellado no es un TSTInfo");
  }
  const eContent = signedData.encapContentInfo.eContent?.getValue();
  if (!eContent) throw new TimestampError("TSA_TOKEN_INVALID", "TSTInfo vacío");
  let tstInfo: pkijs.TSTInfo;
  try {
    tstInfo = pkijs.TSTInfo.fromBER(eContent);
  } catch {
    throw new TimestampError("TSA_TOKEN_INVALID", "TSTInfo con esquema ASN.1 inválido");
  }

  const imprint = Buffer.from(tstInfo.messageImprint.hashedMessage.valueBlock.valueHexView);
  const omg = tstInfo.messageImprint.hashAlgorithm.algorithmId;
  if (omg !== SHA256_OID) {
    throw new TimestampError("TSA_TOKEN_INVALID", `algoritmo de huella no soportado: ${omg}`);
  }
  const dataBytes = new Uint8Array(params.data);
  const expectedDigest = createHash("sha256").update(dataBytes).digest();
  const imprintValid = imprint.length === expectedDigest.length && imprint.equals(expectedDigest);
  if (!imprintValid) {
    throw new TimestampError("TSA_IMPRINT_MISMATCH", "la huella del sello no coincide con los datos");
  }

  const tokenNonce = tstInfo.nonce
    ? (() => {
        const hex = Buffer.from(tstInfo.nonce.valueBlock.valueHexView).toString("hex");
        return hex ? Number.parseInt(hex, 16) : null;
      })()
    : null;
  if (params.expectedNonce !== undefined && params.expectedNonce !== null) {
    if (tokenNonce === null || tokenNonce !== params.expectedNonce) {
      throw new TimestampError("TSA_NONCE_MISMATCH", "el nonce del sello no coincide con el solicitado");
    }
  }

  let trustAnchor: "pinned" | "embedded" = "embedded";
  let trustedCerts: pkijs.Certificate[];
  if (params.rootCertificateDerBase64) {
    try {
      trustedCerts = [pkijs.Certificate.fromBER(Buffer.from(params.rootCertificateDerBase64, "base64"))];
    } catch {
      throw new TimestampError("TSA_TOKEN_INVALID", "la raíz fijada TAMV_TSA_ROOT_PEM no es un certificado válido");
    }
    trustAnchor = "pinned";
  } else {
    trustedCerts = (signedData.certificates ?? []) as unknown as pkijs.Certificate[];
    if (!trustedCerts.length) {
      throw new TimestampError("TSA_SIGNATURE_INVALID", "el sello no incluye certificados para verificar");
    }
  }

  let signatureValid = false;
  try {
    const dataBuffer = dataBytes.buffer.slice(dataBytes.byteOffset, dataBytes.byteOffset + dataBytes.byteLength) as ArrayBuffer;
    signatureValid = await signedData.verify({
      signer: 0,
      data: dataBuffer,
      checkChain: true,
      trustedCerts,
    });
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    throw new TimestampError("TSA_SIGNATURE_INVALID", "la firma CMS del sello no es válida");
  }

  const signerInfo = signedData.signerInfos[0];
  let signerCommonName: string | null = null;
  const sid = signerInfo?.sid;
  if (sid && "issuer" in sid && "serialNumber" in sid) {
    const serial = Buffer.from(sid.serialNumber.valueBlock.valueHexView).toString("hex");
    const certificates = (signedData.certificates ?? []) as unknown as pkijs.Certificate[];
    const cert = certificates.find(
      (candidate) => Buffer.from(candidate.serialNumber.valueBlock.valueHexView).toString("hex") === serial,
    );
    const subjectEntries = (
      cert?.subject as unknown as { typesAndValues?: { type: string; value?: { valueBlock?: { value?: unknown } } }[] }
    )?.typesAndValues;
    const commonName = subjectEntries?.find((entry) => entry.type === "2.5.4.3")?.value?.valueBlock?.value;
    signerCommonName = typeof commonName === "string" ? commonName : null;
  }

  return {
    signatureValid,
    imprintValid,
    genTime: tstInfo.genTime.toISOString(),
    serialNumber: Buffer.from(tstInfo.serialNumber.valueBlock.valueHexView).toString("hex"),
    policy: tstInfo.policy,
    nonce: tokenNonce,
    digestHex: expectedDigest.toString("hex"),
    signerCommonName,
    trustAnchor,
  };
}

export interface TimestampAnchor {
  standard: "RFC 3161";
  tsaUrl: string;
  digestAlgorithm: "sha256";
  digestHex: string;
  nonce: number;
  genTime: string;
  serialNumber: string;
  policy: string;
  signerCommonName: string | null;
  trustAnchor: "pinned" | "embedded";
  token: string;
  tokenSha256: string;
}

export interface RequestTimestampOptions {
  data: string | Uint8Array;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nonce?: number;
}

export async function requestTimestamp(options: RequestTimestampOptions): Promise<TimestampAnchor> {
  const configResult = rfc3161Config(options.env);
  if (!configResult.configured) {
    throw new TimestampError("TSA_CONFIG_INVALID", configResult.blockedBy.join("; "));
  }
  const { config } = configResult;
  const dataBytes = toBytes(options.data);
  if (dataBytes.byteLength === 0) {
    throw new TimestampError("TSA_CONFIG_INVALID", "no se sella un mensaje vacío");
  }
  const nonce = options.nonce ?? createNonce();
  const digest = createHash("sha256").update(dataBytes).digest();
  const requestDer = buildTimeStampRequest(digest, nonce);
  const fetchImpl = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchImpl(config.tsaUrl, {
      method: "POST",
      headers: { "content-type": "application/timestamp-query", accept: "application/timestamp-reply" },
      body: requestDer as unknown as BodyInit,
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    throw new TimestampError("TSA_UNREACHABLE", error instanceof Error ? error.message : "fallo de red");
  }
  if (!response.ok) {
    throw new TimestampError("TSA_HTTP_ERROR", `HTTP ${response.status}`);
  }
  const bodyBytes = new Uint8Array(await response.arrayBuffer());
  if (bodyBytes.byteLength === 0 || bodyBytes.byteLength > MAX_RESPONSE_BYTES) {
    throw new TimestampError("TSA_RESPONSE_INVALID", "respuesta vacía o demasiado grande");
  }

  ensureEngine();
  let timeStampResp: pkijs.TimeStampResp;
  try {
    timeStampResp = pkijs.TimeStampResp.fromBER(bodyBytes);
  } catch {
    throw new TimestampError("TSA_RESPONSE_INVALID", "TimeStampResp con DER inválido");
  }
  const status = timeStampResp.status.status;
  if (status !== 0 && status !== 1) {
    const failInfo = timeStampResp.status.failInfo?.valueBlock?.valueHexView
      ? Buffer.from(timeStampResp.status.failInfo.valueBlock.valueHexView).toString("hex")
      : null;
    throw new TimestampError(
      "TSA_REJECTED",
      `la TSA rechazó la solicitud (status=${status}${failInfo ? `, failInfo=${failInfo}` : ""})`,
    );
  }
  if (!timeStampResp.timeStampToken) {
    throw new TimestampError("TSA_RESPONSE_INVALID", "la respuesta no incluye TimeStampToken");
  }

  const tokenDer = timeStampResp.timeStampToken.toSchema().toBER(false);
  const tokenBase64 = Buffer.from(tokenDer).toString("base64");
  const verified = await verifyToken({
    tokenBase64,
    data: dataBytes,
    expectedNonce: nonce,
    rootCertificateDerBase64: config.rootCertificateDerBase64,
  });

  return {
    standard: "RFC 3161",
    tsaUrl: config.tsaUrl,
    digestAlgorithm: "sha256",
    digestHex: verified.digestHex,
    nonce,
    genTime: verified.genTime,
    serialNumber: verified.serialNumber,
    policy: verified.policy,
    signerCommonName: verified.signerCommonName,
    trustAnchor: verified.trustAnchor,
    token: tokenBase64,
    tokenSha256: createHash("sha256").update(Buffer.from(tokenDer)).digest("hex"),
  };
}

export interface VerifyTimestampOptions {
  token: string;
  data: string | Uint8Array;
  nonce?: number | null;
  env?: Record<string, string | undefined>;
}

export async function verifyTimestampToken(options: VerifyTimestampOptions): Promise<ParsedToken> {
  if (!options.token.trim()) throw new TimestampError("TSA_TOKEN_INVALID", "sello vacío");
  const dataBytes = toBytes(options.data);
  if (dataBytes.byteLength === 0) throw new TimestampError("TSA_TOKEN_INVALID", "datos vacíos");
  const env = options.env ?? process.env;
  const configResult = rfc3161Config(env);
  return verifyToken({
    tokenBase64: options.token,
    data: dataBytes,
    expectedNonce: options.nonce,
    rootCertificateDerBase64: configResult.configured ? configResult.config.rootCertificateDerBase64 : undefined,
  });
}

export function rfc3161Status(env: Record<string, string | undefined> = process.env) {
  const result = rfc3161Config(env);
  return result.configured
    ? {
        feature: "rfc3161-timestamp",
        ready: true,
        tsaUrl: result.config.tsaUrl,
        trustAnchor: result.config.rootCertificateDerBase64 ? ("pinned" as const) : ("embedded" as const),
        standard: "RFC 3161",
        digestAlgorithm: "sha256",
      }
    : {
        feature: "rfc3161-timestamp",
        ready: false,
        blockedBy: result.blockedBy,
        standard: "RFC 3161",
      };
}
