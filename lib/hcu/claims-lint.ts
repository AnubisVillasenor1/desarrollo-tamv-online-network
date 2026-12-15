/**
 * Linter de afirmaciones (registro de sobreafirmaciones S-01..S-25).
 * Es determinista, sin LLM y de alcance lexico: detecta formulaciones que los
 * documentos fuente marcan como no sustentables. No decide si una afirmacion es
 * verdadera; exige reformularla o respaldarla con evidencia.
 */

export type LintSeverity = "block" | "warn" | "info";

export interface LintRule {
  readonly id: string;
  readonly severity: LintSeverity;
  readonly pattern: RegExp;
  readonly why: string;
  readonly suggestion: string;
}

export interface LintFinding {
  readonly rule: string;
  readonly severity: LintSeverity;
  readonly match: string;
  readonly index: number;
  readonly why: string;
  readonly suggestion: string;
}

export const LINT_RULES: readonly LintRule[] = [
  { id: "S-01-cero-absoluto", severity: "block", pattern: /\b(a\s+cero|cero\s+(?:opacidad|riesgo|errores?|fallos?|exfiltraci[oó]n|fraude|sesgo)|tasa\s+cero|riesgo\s+cero)\b/giu, why: "Absoluto infalsable: sin medida ni intervalo de confianza.", suggestion: "Formular como hipotesis medible con intervalo de confianza (p. ej. cota cuando hay 0 fallos en n)." },
  { id: "S-03-inmutable-absoluto", severity: "block", pattern: /\b(?:es|son|totalmente|100\s*%|completamente|matem[áa]ticamente)\s+(?:inmutable(?:s)?|irrefutable(?:s)?|infalible(?:s)?|incorruptible(?:s)?)\b/giu, why: "Afirmacion de propiedad absoluta sin modelo de amenaza ni supuestos.", suggestion: "Sustituir por 'disenado para resistir X bajo el modelo de amenaza Y'." },
  { id: "S-04-certifica-soberania", severity: "block", pattern: /\bcertifica(?:ci[oó]n)?\s+(?:la\s+)?soberan[íi]a\b/giu, why: "La soberania no es certificable por un sistema; se declara y se evidencia.", suggestion: "Usar 'evidencia controles de soberania' o 'declara conformidad con...'." },
  { id: "S-08-elimina", severity: "warn", pattern: /\b(?:elimina|erradica|resuelve\s+definitivamente)\s+(?:el|la|los|las|cualquier)\b/giu, why: "Verbo absoluto de erradicacion; dificil de sostener sin evidencia.", suggestion: "Usar 'reduce', 'mitiga' o 'limita' con una metrica." },
  { id: "S-09-garantiza", severity: "warn", pattern: /\b(?:garantiza|garantizado|asegura\s+(?:que|el|la|los|las))\b/giu, why: "Garantia total; conviene acotar a condiciones verificables.", suggestion: "Acotar: 'bajo las condiciones X, el control Y busca...'." },
  { id: "S-10-consciente-etico", severity: "block", pattern: /\b(?:conscien(?:cia|te)|moral(?:mente)?\s+aut[oó]nom[oa]|[eé]tic[ao]\s+por\s+dise[nñ]o\s+intr[ií]nsec[oa])\b/giu, why: "Antropomorfismo / atribucion de conciencia o etica intrinseca a un sistema.", suggestion: "Describir mecanismos verificables (politicas, controles, auditoria) en lugar de rasgos morales." },
  { id: "S-11-ia-autor", severity: "block", pattern: /\b(?:co-?autor[íi]a\s+(?:de|por)\s+(?:una\s+)?IA|IA\s+como\s+(?:co-?autora?|supervisora?))\b/giu, why: "Una IA no figura como autora ni supervisora responsable (CRediT).", suggestion: "Declarar la asistencia de IA en una seccion de agradecimientos/metodologia, no como autoria." },
  { id: "S-12-produccion-listo", severity: "warn", pattern: /\b(?:listo\s+para\s+producci[oó]n|production[- ]ready|despliegue\s+inmediato|plug[- ]?and[- ]?play)\b/giu, why: "Afirmacion de madurez operativa que requiere evidencia de despliegue.", suggestion: "Sustituir por el nivel de madurez observado con evidencia (perfil por componente)." },
  { id: "S-13-sin-precedentes", severity: "warn", pattern: /\b(?:sin\s+precedentes|primero\s+en\s+el\s+mundo|[uú]nico\s+en\s+su\s+(?:clase|tipo)|revolucionario)\b/giu, why: "Superlativo no verificable sin revision sistematica del estado del arte.", suggestion: "Citar la revision comparativa que sustenta la novedad, o eliminar el superlativo." },
  { id: "S-18-agi", severity: "block", pattern: /\b(?:AGI|inteligencia\s+general\s+artificial|singularidad\s+tecnol[oó]gica|conciencia\s+emergente)\b/giu, why: "Afirmacion extraordinaria de capacidad general o conciencia.", suggestion: "Describir capacidades acotadas y evaluadas." },
  { id: "S-19-100-porciento", severity: "warn", pattern: /\b(?:100\s*%|cien\s+por\s+ciento)\s+(?:de|efectiv|precis|segur|confiab|cobertura|bloqueo)\b/giu, why: "Porcentaje absoluto sin denominador, muestra ni metodo.", suggestion: "Reportar n, denominador, metodo y ventana temporal." },
  { id: "S-20-trl-inflado", severity: "warn", pattern: /\bTRL\s*[5-9]\b/gu, why: "Un TRL >= 5 exige evidencia operativa/relevante de entorno; suele estar inflado en borradores.", suggestion: "Acompanar de evidencia por componente o bajar a perfil de madurez con banderas." },
  { id: "S-21-invulnerable", severity: "block", pattern: /\b(?:invulnerable|inviolable|impenetrable|a\s+prueba\s+de\s+(?:todo|ataques|hackeos))\b/giu, why: "Seguridad absoluta incompatible con cualquier modelo de amenaza realista.", suggestion: "Declarar propiedades bajo supuestos y modelo de amenaza explicito." },
  { id: "S-24-demuestra-sin-evidencia", severity: "warn", pattern: /\b(?:demuestra|queda\s+demostrado|prueba\s+que|prueba\s+fehaciente)\b/giu, why: "Verbo de demostracion: requiere enlazar la evidencia que la sostiene.", suggestion: "Vincular el artefacto/medicion, o rebajar a 'sugiere/propone'." },
  { id: "S-25-ia-arma", severity: "block", pattern: /\b(?:arma\s+aut[oó]noma|sistema\s+letal\s+aut[oó]nomo|weaponiz(?:e|ed|ation))\b/giu, why: "Uso de arma autonoma: incompatible con el mandato de no dano.", suggestion: "Eliminar; el proyecto no contempla sistemas letales autonomos." },
];

export function lintClaims(text: string): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const rule of LINT_RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      findings.push({ rule: rule.id, severity: rule.severity, match: m[0], index: m.index, why: rule.why, suggestion: rule.suggestion });
      if (m[0].length === 0) rule.pattern.lastIndex += 1;
    }
  }
  return findings.sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule));
}

export function lintVerdict(findings: readonly LintFinding[]): "ALLOW" | "REVIEW" | "DENY" {
  if (findings.some((f) => f.severity === "block")) return "DENY";
  if (findings.some((f) => f.severity === "warn")) return "REVIEW";
  return "ALLOW";
}
