import { canonicalDigest, SHA256_HEX } from "../governance/canonical-json.ts";

/**
 * Registro de procedencia de los 16 adjuntos revisados el 2026-12-13.
 * Resúmenes propios breves. Los PDF de terceros y el CV NO se redistribuyen
 * desde este repositorio: se registran metadatos, hash y mecanismos derivados.
 * DOI solo cuando está impreso y verificado en el propio adjunto; en caso
 * contrario null (nunca se inventa un identificador).
 */
export type SourceKind =
  | "sql" | "c-source" | "c-header" | "c-test" | "transcript" | "pdf" | "html" | "markdown";
export type LicenseStatus = "own" | "personal" | "third_party_unknown" | "third_party_arxiv";
export type EvidenceLevel = "declared" | "specified" | "implemented" | "tested" | "external_reported";

export interface SourceRecord {
  name: string;
  kind: SourceKind;
  title: string;
  authors: string[];
  date: string | null;
  pages: number | null;
  arxivId: string | null;
  doi: string | null;
  sha256: string;
  bytes: number;
  licenseStatus: LicenseStatus;
  redistribute: boolean;
  summary: string;
  mechanisms: string[];
  targetRoutes: string[];
  evidenceLevel: EvidenceLevel;
  duplicateOf: string | null;
}

const R = "/investigacion/adjuntos";
const API = "/api/v1/attachments/evaluate";

export const SOURCE_REGISTRY: readonly SourceRecord[] = [
  {
    name: "0029_msr_v2_definitivo.sql", kind: "sql",
    title: "MSR-F v2 · esquema federado (borrador adjunto)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "39794e46a512d16a15ee53755b4807a0c7a5f50f17951f802674937ababe4daa", bytes: 9347,
    licenseStatus: "own", redistribute: true,
    summary: "Esquema PostgreSQL de federaciones, épocas, votos bloqueados, certificados de quórum, oráculo de tokens strong_k1/eventual_kn, nonce-log y marcas de agua. Ya incorporado endurecido en el remoto como migraciones 0032/0033; este adjunto no se reaplica.",
    mechanisms: ["voto bloqueado por clave primaria", "token strong_k1 único", "certificado de quórum", "append-only"],
    targetRoutes: [R], evidenceLevel: "implemented", duplicateOf: null,
  },
  {
    name: "ACFrOgAabBevExbCjWb9FjeTZa9T4HJH2ELMl5S7diXY-L-Z4BvccH-qwfYNKlZmQ7t1S8p7gM0KdppQHI-o4ASarHH1G4nAEWHGuYSrO0sVYApitJ1vuPW6yFC9hFBFiCmOUgw5RwIK3om1pVnR.pdf",
    kind: "pdf", title: "CV de Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)",
    authors: ["Edwin Oswaldo Castillo Trejo"], date: null, pages: 2, arxivId: null, doi: null,
    sha256: "689e3e728936f472f58e5936997c06fb079f27bedcff6caa74ac0a0857b5dfb3", bytes: 39636,
    licenseStatus: "personal", redistribute: false,
    summary: "Currículum personal de dos páginas. Se registra procedencia; su contenido no se publica desde el repo y sus afirmaciones no se elevan a evidencia verificada por estar en el CV.",
    mechanisms: ["procedencia de identidad declarada"],
    targetRoutes: [R], evidenceLevel: "declared", duplicateOf: null,
  },
  {
    name: "Documento_de_Introducci_n_Institucional_-_TAMV_Online_Network.pdf", kind: "pdf",
    title: "Documento de Introducción Institucional — TAMV Online Network v1.0",
    authors: ["TAMV Online Network"], date: "2026-12", pages: 2, arxivId: null, doi: null,
    sha256: "9511e48d203084b3f257b6800a25dd406c419efdf05ba1544da0d5966062118c", bytes: 164436,
    licenseStatus: "own", redistribute: true,
    summary: "Instrumento fundacional: soberanía cognitiva, anclaje territorial en Real del Monte y honestidad técnica (no afirmar certificaciones ni despliegues no verificados).",
    mechanisms: ["evidencia antes que claim", "límites operativos declarados"],
    targetRoutes: [R, "/quienes-somos"], evidenceLevel: "declared", duplicateOf: null,
  },
  {
    name: "Mapa_Transformativo_3D.html", kind: "html",
    title: "Mapa Transformativo 3D (hipergrafo dirigido 2026–2050)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "45a1cafeb48435ee075dc933d57030511cb37fba7db6cfffad9f9cb7d338f7b6", bytes: 88149,
    licenseStatus: "own", redistribute: true,
    summary: "Modelo exploratorio de hipergrafo con estados fluye/error/sobrecarga/cuarentena y propagación de fallas. Su mecanismo auditable se implementa como auditoría HCU A1–A7, sin copiar el HTML monolítico.",
    mechanisms: ["hipergrafo dirigido", "propagación de fallas", "cuarentena"],
    targetRoutes: ["/hcu", API], evidenceLevel: "specified", duplicateOf: null,
  },
  {
    name: "Mapa_Transformativo_3D.md", kind: "markdown",
    title: "Mapa Transformativo 3D · leyenda",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "ab87b5993f7541c0928add036132d2d8d506b5a588da34b9bc8d0ebe80a56e00", bytes: 1116,
    licenseStatus: "own", redistribute: true,
    summary: "Leyenda del mapa: altura=evidencia, tamaño=impacto, aura=riesgo; vínculos con signo.",
    mechanisms: ["codificación evidencia/impacto/riesgo"],
    targetRoutes: ["/hcu"], evidenceLevel: "declared", duplicateOf: null,
  },
  {
    name: "ProgramGen_Scalable_Environment_Construction_for_Long-Horizon_Coding_Agents.pdf", kind: "pdf",
    title: "ProgramGen: Scalable Environment Construction for Long-Horizon Coding Agents",
    authors: ["Conghao Xiong", "Chaofan Tao", "Jierun Chen", "Yuxin Jiang", "Ruoyu Wang", "Sidi Yang", "Xiao-Hui Li", "Lifeng Shang", "Hao Chen", "Joseph J. Y. Sung", "Haoli Bai", "Irwin King"],
    date: "2026-12-02", pages: 28, arxivId: "2612.03336", doi: null,
    sha256: "110cc7c183f0fcfa369091fde039eecc74a6b4ae28ea6b2c8a7d17cdc2234dc1", bytes: 1299435,
    licenseStatus: "third_party_arxiv", redistribute: false,
    summary: "Pipeline que convierte repositorios en entornos de entrenamiento forward (implementar desde especificación) y reverse (reimplementar sin ver la referencia), con validación y reparación selectiva. Se implementa el evaluador de manifiestos, no el entrenamiento.",
    mechanisms: ["entorno E=(W,C,V,O)", "forward/reverse", "puertas anti-trampa", "reparación solo de lo que falla"],
    targetRoutes: [API, R], evidenceLevel: "external_reported", duplicateOf: null,
  },
  {
    name: "Quantum_attacks_on_elliptic_curve_cryptography_within_the_block_times_of_most_cryptocurrencies.pdf", kind: "pdf",
    title: "Quantum attacks on elliptic curve cryptography within the block times of most cryptocurrencies",
    authors: ["Tanuj Khattar", "Adam Zalcman", "Martin Ekerå", "Ryan Babbush", "Craig Gidney"],
    date: "2026-12-08", pages: 21, arxivId: "2612.13694", doi: null,
    sha256: "670eb555e066d070c56ec9e320bd441a667edddbcf3b2446ae184ccb60ecfab0", bytes: 653021,
    licenseStatus: "third_party_arxiv", redistribute: false,
    summary: "Paralelización de Shor para ECDLP: fase pre-clave reutilizable y post-clave comprimida a una operación de grupo con ventana usando flotas clásica o cuánticamente en red; estima ~21 s para secp256k1 con 37/13 máquinas. Se implementa calculadora de riesgo etiquetada como modelo.",
    mechanisms: ["pre-key/post-key", "operación de grupo con ventana (WPA)", "ataque on-spend"],
    targetRoutes: ["/arquitectura/cuantica", API, R], evidenceLevel: "external_reported", duplicateOf: null,
  },
  {
    name: "Supersonic_Fracture_Proved_From_the_Interatomic_Potential.pdf", kind: "pdf",
    title: "Supersonic fracture proved from the interatomic potential",
    authors: ["Markus J. Buehler"], date: "2026-12-11", pages: 31, arxivId: null, doi: null,
    sha256: "6dec50e8854b86634d3277c4d4e02b926a5dcdc02a335a48e58cd955df71f161", bytes: 3330217,
    licenseStatus: "third_party_unknown", redistribute: false,
    summary: "Prueba en Lean 4 de fractura supersónica desde el potencial interatómico bilineal, sin criterio continuo impuesto ni amortiguamiento. Se implementa la puerta de evidencia formal y un evaluador didáctico del régimen; no se ejecuta Lean ni se afirma capacidad TAMV.",
    mechanisms: ["prueba formal sin sorry", "axiomas estándar", "régimen bilineal k1<k0"],
    targetRoutes: [API, R], evidenceLevel: "external_reported", duplicateOf: null,
  },
  {
    name: "cambios-operaciones.txt", kind: "transcript",
    title: "Transcripción Gemini ISABELLA CERO v3–v4.5 + diff operations-memory",
    authors: ["Gemini (transcripción aportada por Edwin)"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "8a1546243459b61ec27f042bff0cc78c9c30d9fb21d87491b7d9a44a0301e637", bytes: 222140,
    licenseStatus: "third_party_unknown", redistribute: false,
    summary: "Propuestas de motor ALLOW, scratchpad, auditoría AST, DIKW, model laddering, steep RL, sentinel, spatial y puerta Lean, más un diff de memoria operativa ya incorporado en el remoto. Se reimplementan los mecanismos deterministas con validación; no se copia el código de la transcripción.",
    mechanisms: ["ALLOW 6 factores", "scratchpad pre-emisión", "auditoría estática heurística", "DIKW", "model laddering", "frontier sentinel", "TIME UP"],
    targetRoutes: [API, R], evidenceLevel: "specified", duplicateOf: null,
  },
  {
    name: "msr_journal.h", kind: "c-header", title: "MSR-F v2 · diario WAL de borde (cabecera)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "e09adaaa66b532ffefdc8773cd12dcdfa22f5e21e702d34c4d296e6f9449ea72", bytes: 3668,
    licenseStatus: "own", redistribute: true,
    summary: "API del journal: reserva durable antes de firmar, watermark anti-rollback, formato fijo de 156 bytes.",
    mechanisms: ["reserve-antes-de-firmar", "watermark", "registro fijo LE"],
    targetRoutes: [R], evidenceLevel: "implemented", duplicateOf: null,
  },
  {
    name: "msr_journal_V2.c", kind: "c-source", title: "MSR-F v2 · diario WAL de borde (implementación)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "aca156588cf4d7c7f86395748136a190314eb1e02e1c9201a2c67386f0180f13", bytes: 8716,
    licenseStatus: "own", redistribute: true,
    summary: "Implementación portable con CRC32 y cadena SHA-256. Incorporada corregida en native/msr-journal con estado envenenado y validación reforzada.",
    mechanisms: ["CRC32+cadena SHA-256", "fork bloqueado", "replay idempotente"],
    targetRoutes: [R], evidenceLevel: "implemented", duplicateOf: null,
  },
  {
    name: "msr_journal_V2.h", kind: "c-header", title: "MSR-F v2 · cabecera (duplicado exacto)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "e09adaaa66b532ffefdc8773cd12dcdfa22f5e21e702d34c4d296e6f9449ea72", bytes: 3668,
    licenseStatus: "own", redistribute: true,
    summary: "Duplicado byte a byte de msr_journal.h; se conserva una sola copia.",
    mechanisms: [], targetRoutes: [], evidenceLevel: "declared", duplicateOf: "msr_journal.h",
  },
  {
    name: "msr_journal_V3.c", kind: "c-source", title: "MSR-F journal (duplicado exacto, no es V3)",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "aca156588cf4d7c7f86395748136a190314eb1e02e1c9201a2c67386f0180f13", bytes: 8716,
    licenseStatus: "own", redistribute: true,
    summary: "Duplicado byte a byte de msr_journal_V2.c; el formato en disco es v1. No existe journal V3 en los adjuntos.",
    mechanisms: [], targetRoutes: [], evidenceLevel: "declared", duplicateOf: "msr_journal_V2.c",
  },
  {
    name: "msr_journal_zephyr.c", kind: "c-source", title: "MSR-F journal · enlace Zephyr/LittleFS/PSA",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "0779b7700b6b2a579c229adc49a7f0603975f664655054d16434f206c590d975", bytes: 1940,
    licenseStatus: "own", redistribute: true,
    summary: "Enlace experimental a Zephyr. No compilado ni probado en placa; se incorpora fail-closed y etiquetado experimental.",
    mechanisms: ["LittleFS", "PSA SHA-256"],
    targetRoutes: [R], evidenceLevel: "specified", duplicateOf: null,
  },
  {
    name: "pasted-text.txt", kind: "transcript",
    title: "Transcripción Gemini ISABELLA CERO (contenida en cambios-operaciones)",
    authors: ["Gemini (transcripción aportada por Edwin)"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "351a9c96b866b3962828181c5bb83ed6c24956e8af19a8da4ef584b4caf12018", bytes: 138097,
    licenseStatus: "third_party_unknown", redistribute: false,
    summary: "Primera parte de la transcripción, contenida en cambios-operaciones.txt; no aporta mecanismos adicionales.",
    mechanisms: [], targetRoutes: [], evidenceLevel: "specified", duplicateOf: "cambios-operaciones.txt",
  },
  {
    name: "test_journal.c", kind: "c-test", title: "MSR-F journal · pruebas en host",
    authors: ["TAMV Online Network"], date: null, pages: null, arxivId: null, doi: null,
    sha256: "fb50a5a75bd751c9eed3fdfc07dfb79fd46ce5db2877606146aea3ab2463eb0d", bytes: 6976,
    licenseStatus: "own", redistribute: true,
    summary: "Pruebas host de fork, replay, escritura interrumpida, corrupción y rollback. Reescritas sin efectos secundarios dentro de assert.",
    mechanisms: ["inyección de fallos", "vectores SHA-256"],
    targetRoutes: [R], evidenceLevel: "tested", duplicateOf: null,
  },
];

export interface RegistryValidation { ok: boolean; problems: string[]; total: number }

export function validateSourceRegistry(
  registry: readonly SourceRecord[] = SOURCE_REGISTRY,
): RegistryValidation {
  const problems: string[] = [];
  if (registry.length !== 16) problems.push(`se esperaban 16 adjuntos, hay ${registry.length}`);
  const names = new Set<string>();
  for (const record of registry) {
    if (names.has(record.name)) problems.push(`nombre duplicado: ${record.name}`);
    names.add(record.name);
    if (!SHA256_HEX.test(record.sha256)) problems.push(`sha256 inválido: ${record.name}`);
    if (!Number.isInteger(record.bytes) || record.bytes <= 0) problems.push(`bytes inválidos: ${record.name}`);
    if (record.arxivId !== null && !/^\d{4}\.\d{4,5}$/u.test(record.arxivId)) {
      problems.push(`arxivId inválido: ${record.name}`);
    }
    if (record.doi !== null && !/^10\.\d{4,9}\/\S+$/u.test(record.doi)) {
      problems.push(`doi inválido: ${record.name}`);
    }
    if ((record.licenseStatus.startsWith("third_party") || record.licenseStatus === "personal")
      && record.redistribute) {
      problems.push(`no redistribuible marcado redistribuible: ${record.name}`);
    }
    if (record.pages !== null && (!Number.isInteger(record.pages) || record.pages <= 0)) {
      problems.push(`páginas inválidas: ${record.name}`);
    }
  }
  for (const record of registry) {
    if (record.duplicateOf !== null && !names.has(record.duplicateOf)) {
      problems.push(`duplicateOf inexistente: ${record.name} -> ${record.duplicateOf}`);
    }
  }
  return { ok: problems.length === 0, problems, total: registry.length };
}

export function registryHash(registry: readonly SourceRecord[] = SOURCE_REGISTRY): string {
  const validation = validateSourceRegistry(registry);
  if (!validation.ok) throw new Error(`registro inválido: ${validation.problems.join("; ")}`);
  return canonicalDigest("TAMV-SOURCE-REGISTRY-V1", registry);
}
