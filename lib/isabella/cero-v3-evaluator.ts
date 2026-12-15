import { createHash } from "node:crypto"
import * as ts from "typescript-ast"

export const CERO_V3_MAX_SOURCE_CHARS = 20_000

export type IsabellaExecutionDomain = "DIGITAL_AI" | "INTEGRATED_PAI" | "DISTRIBUTED_PAI"
export type AuditSeverity = "BLOCK" | "REVIEW"
export type AuditRuleId =
  | "PARSE_ERROR"
  | "DYNAMIC_EXECUTION"
  | "ECONOMIC_ASSET_MUTATION"
  | "SYNTHETIC_AUDIO_SIGNAL"
  | "UNDECLARED_EGRESS"
  | "PHYSICAL_IO_REVIEW"

export interface StaticAuditFinding {
  readonly ruleId: AuditRuleId
  readonly severity: AuditSeverity
  readonly line: number
  readonly column: number
  readonly explanation: string
}

export interface IsabellaCeroV3Input {
  readonly intent: string
  readonly domain: IsabellaExecutionDomain
  readonly sourceCode: string
  readonly dataSummary: string
  readonly knowledgeReferences: readonly string[]
  readonly xaiRationale: string
}

export interface IsabellaCeroV3Evaluation {
  readonly version: "ISABELLA-CERO-v3-draft"
  readonly status: "BLOCKED" | "REVIEW_REQUIRED"
  readonly decision: "DENY" | "REVIEW"
  readonly allowProduct: 0
  readonly factors: Readonly<{
    identity: false
    authority: false
    policy: boolean
    evidence: boolean
    safety: boolean
  }>
  readonly missingFactors: readonly string[]
  readonly domain: IsabellaExecutionDomain
  readonly findings: readonly StaticAuditFinding[]
  readonly sourceSha256: string
  readonly dikw: Readonly<{
    dataSha256: string | null
    information: "DECLARED_NOT_VERIFIED" | "MISSING"
    knowledge: "DECLARED_NOT_VERIFIED" | "MISSING"
    wisdom: "POLICY_CLEAR" | "REVIEW_REQUIRED" | "BLOCKED"
  }>
  readonly xai: Readonly<{
    rationaleReceived: boolean
    explanation: string
    method: "LOCAL_TYPESCRIPT_AST"
  }>
  readonly physicalInterlock: "NOT_CONNECTED" | "NOT_APPLICABLE"
  readonly pqcPosture: Readonly<{
    status: "CLASSICAL_ONLY"
    operationalPqc: false
    note: string
  }>
  readonly timeUp: Readonly<{
    triggered: boolean
    channel: "LOCAL_REVIEW_ONLY"
    externalNotificationSent: false
  }>
  readonly authorizationPerformed: false
  readonly executionPerformed: false
  readonly persistencePerformed: false
}

const ECONOMIC_MUTATORS = new Set([
  "freezeuserassets",
  "blockeconomic",
  "blockeconomicassets",
  "lockwallet",
  "retaincreatorfunds",
  "holdcreatorbalance",
])

const EXTERNAL_CALLS = new Set([
  "fetch",
  "axios.get",
  "axios.post",
  "axios.request",
  "http.request",
  "https.request",
  "websocket",
  "xmlhttprequest",
  "navigator.sendbeacon",
])

function expressionPath(expression: ts.Expression): string {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) {
    const parent = expressionPath(expression.expression)
    return parent ? `${parent}.${expression.name.text}` : expression.name.text
  }
  if (
    ts.isElementAccessExpression(expression) &&
    expression.argumentExpression &&
    ts.isStringLiteral(expression.argumentExpression)
  ) {
    const parent = expressionPath(expression.expression)
    return parent ? `${parent}.${expression.argumentExpression.text}` : expression.argumentExpression.text
  }
  return ""
}

function addFinding(
  sourceFile: ts.SourceFile,
  node: ts.Node,
  findings: StaticAuditFinding[],
  ruleId: AuditRuleId,
  severity: AuditSeverity,
  explanation: string,
): void {
  const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
  findings.push({
    ruleId,
    severity,
    line: position.line + 1,
    column: position.character + 1,
    explanation,
  })
}

function containsAudioContext(node: ts.Node, sourceFile: ts.SourceFile): boolean {
  let current: ts.Node | undefined = node.parent
  while (current && !ts.isFunctionLike(current)) current = current.parent
  return /(fft|frequency|spectrum|waveform|analyser|analyzer|audio|dsp)/i.test(
    current?.getText(sourceFile) ?? sourceFile.text,
  )
}

export function auditIsabellaSource(
  sourceCode: string,
  domain: IsabellaExecutionDomain,
): readonly StaticAuditFinding[] {
  if (typeof sourceCode !== "string" || sourceCode.length > CERO_V3_MAX_SOURCE_CHARS) {
    throw new RangeError(`sourceCode must not exceed ${CERO_V3_MAX_SOURCE_CHARS} characters`)
  }

  const sourceFile = ts.createSourceFile(
    "candidate.ts",
    sourceCode,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const findings: StaticAuditFinding[] = []
  const diagnostics = (sourceFile as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics

  for (const diagnostic of diagnostics) {
    const position = diagnostic.start ?? 0
    const location = sourceFile.getLineAndCharacterOfPosition(position)
    findings.push({
      ruleId: "PARSE_ERROR",
      severity: "BLOCK",
      line: location.line + 1,
      column: location.character + 1,
      explanation: "El texto no pudo analizarse como TypeScript.",
    })
  }


  const pending: ts.Node[] = [sourceFile]
  while (pending.length > 0) {
    const node = pending.pop()
    if (!node) continue

    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const called = expressionPath(node.expression).toLowerCase()
      const isDynamicExecution =
        called === "eval" ||
        called.endsWith(".eval") ||
        called === "function" ||
        called.endsWith(".function")
      if (isDynamicExecution) {
        addFinding(
          sourceFile,
          node,
          findings,
          "DYNAMIC_EXECUTION",
          "BLOCK",
          "La ejecución dinámica queda bloqueada en el análisis estático.",
        )
      }

      if (ECONOMIC_MUTATORS.has(called.split(".").at(-1) ?? "")) {
        addFinding(
          sourceFile,
          node,
          findings,
          "ECONOMIC_ASSET_MUTATION",
          "BLOCK",
          "La llamada coincide con una operación de congelación o retención económica protegida.",
        )
      }

      if (called === "math.random" && containsAudioContext(node, sourceFile)) {
        addFinding(
          sourceFile,
          node,
          findings,
          "SYNTHETIC_AUDIO_SIGNAL",
          "REVIEW",
          "Math.random dentro de una rutina de audio no acredita una medición DSP real.",
        )
      }

      if (EXTERNAL_CALLS.has(called)) {
        addFinding(
          sourceFile,
          node,
          findings,
          "UNDECLARED_EGRESS",
          "REVIEW",
          "La llamada externa requiere revisión de egress; el evaluador no ejecuta la red.",
        )
      }

      if (
        domain !== "DIGITAL_AI" &&
        /\b(gpio|mqtt|modbus|serialport|actuator|motor|relay|devicewrite|writeregister|sendcommand|robot)\b/i.test(called)
      ) {
        addFinding(
          sourceFile,
          node,
          findings,
          "PHYSICAL_IO_REVIEW",
          "REVIEW",
          "La interfaz física requiere interlock y supervisión humana conectados fuera de este evaluador.",
        )
      }
    }

    ts.forEachChild(node, (child) => {
      pending.push(child)
    })
  }

  return findings.sort((left, right) => left.line - right.line || left.column - right.column || left.ruleId.localeCompare(right.ruleId))
}

export function evaluateIsabellaCeroV3(input: IsabellaCeroV3Input): IsabellaCeroV3Evaluation {
  const findings = auditIsabellaSource(input.sourceCode, input.domain)
  const sourceSha256 = createHash("sha256").update(input.sourceCode).digest("hex")
  const dataSha256 = input.dataSummary.trim()
    ? createHash("sha256").update(input.dataSummary.trim()).digest("hex")
    : null
  const blocked = findings.some((finding) => finding.severity === "BLOCK")
  const hasExternalEgress = findings.some((finding) => finding.ruleId === "UNDECLARED_EGRESS")
  const policy = !findings.some((finding) => finding.ruleId === "ECONOMIC_ASSET_MUTATION")
  const evidence = !findings.some((finding) => finding.ruleId === "PARSE_ERROR") && input.xaiRationale.trim().length >= 20
  const safety = input.domain === "DIGITAL_AI" && !hasExternalEgress
  const missingFactors = [
    "identity: el endpoint no recibe una identidad verificada",
    "authority: no existe aprobación humana conectada a esta evaluación",
    ...(!policy ? ["policy: operación económica protegida detectada"] : []),
    ...(!evidence ? ["evidence: análisis o justificación incompletos"] : []),
    ...(!safety ? ["safety: el dominio requiere controles externos no conectados"] : []),
  ]

  return {
    version: "ISABELLA-CERO-v3-draft",
    status: blocked ? "BLOCKED" : "REVIEW_REQUIRED",
    decision: blocked ? "DENY" : "REVIEW",
    allowProduct: 0,
    factors: { identity: false, authority: false, policy, evidence, safety },
    missingFactors,
    domain: input.domain,
    findings,
    sourceSha256,
    dikw: {
      dataSha256,
      information: input.dataSummary.trim() ? "DECLARED_NOT_VERIFIED" : "MISSING",
      knowledge: input.knowledgeReferences.length > 0 ? "DECLARED_NOT_VERIFIED" : "MISSING",
      wisdom: blocked ? "BLOCKED" : policy && safety ? "POLICY_CLEAR" : "REVIEW_REQUIRED",
    },
    xai: {
      rationaleReceived: input.xaiRationale.trim().length >= 20,
      explanation: blocked
        ? "El análisis AST detectó una condición bloqueante; la salida no se autoriza ni se ejecuta."
        : "El análisis AST terminó sin una condición bloqueante; identidad y autoridad siguen sin verificarse, por lo que se requiere revisión humana.",
      method: "LOCAL_TYPESCRIPT_AST",
    },
    physicalInterlock: input.domain === "DIGITAL_AI" ? "NOT_APPLICABLE" : "NOT_CONNECTED",
    pqcPosture: {
      status: "CLASSICAL_ONLY",
      operationalPqc: false,
      note: "La investigación cuántica se usa como señal de riesgo defensiva; este módulo no implementa recuperación de claves ni algoritmos poscuánticos.",
    },
    timeUp: {
      triggered: blocked,
      channel: "LOCAL_REVIEW_ONLY",
      externalNotificationSent: false,
    },
    authorizationPerformed: false,
    executionPerformed: false,
    persistencePerformed: false,
  }
}
