// Primitivas ejecutables de gobernanza (cliente y servidor) del Atlas Soberano.
// Unificadas el 2026-12-27 desde el paquete tamv777-main (y su inspiración
// AnubisVillasenor1/analisis-de-perfil-github, lib/nucleo/*.mjs). Única fuente
// para JSON canónico, cadena BookPI y evaluación MD-X4: kernel.ts reexporta
// desde aquí en lugar de duplicar reglas.

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeJson).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(obj[k])}`).join(',')}}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface BookPiEntry {
  index: number;
  timestamp: string;
  actor: string;
  federation: string;
  action: string;
  payloadSummary: string;
  prevHash: string;
  hash: string;
}

export async function createBookPiEntry(
  prevEntry: BookPiEntry | null,
  params: { actor: string; federation: string; action: string; payloadSummary: string }
): Promise<BookPiEntry> {
  const index = prevEntry ? prevEntry.index + 1 : 0;
  const prevHash = prevEntry ? prevEntry.hash : '0'.repeat(64);
  const timestamp = new Date().toISOString();
  const canonical = canonicalizeJson({
    index,
    timestamp,
    actor: params.actor.trim(),
    federation: params.federation,
    action: params.action.trim(),
    payloadSummary: params.payloadSummary.trim(),
    prevHash,
  });
  const hash = await sha256Hex(canonical);
  return {
    index,
    timestamp,
    actor: params.actor.trim(),
    federation: params.federation,
    action: params.action.trim(),
    payloadSummary: params.payloadSummary.trim(),
    prevHash,
    hash,
  };
}

export async function verifyBookPiChain(entries: BookPiEntry[]): Promise<{
  valid: boolean;
  brokenAt: number | null;
  reason: string;
}> {
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const expectedPrev = i === 0 ? '0'.repeat(64) : entries[i - 1].hash;
    if (e.prevHash !== expectedPrev) {
      return {
        valid: false,
        brokenAt: i,
        reason: `Enlace prevHash roto en el bloque #${e.index}: no coincide con el hash del bloque anterior.`,
      };
    }
    const canonical = canonicalizeJson({
      index: e.index,
      timestamp: e.timestamp,
      actor: e.actor,
      federation: e.federation,
      action: e.action,
      payloadSummary: e.payloadSummary,
      prevHash: e.prevHash,
    });
    const computed = await sha256Hex(canonical);
    if (computed !== e.hash) {
      return {
        valid: false,
        brokenAt: i,
        reason: `Integridad SHA-256 inválida en el bloque #${e.index}: el contenido fue alterado tras su firma.`,
      };
    }
  }
  return {
    valid: true,
    brokenAt: null,
    reason: `Cadena íntegra (${entries.length} ${entries.length === 1 ? 'recibo verificado' : 'recibos verificados'} con SHA-256 canónico).`,
  };
}

export interface ContractCheckResult {
  decision: 'PERMIT' | 'DENY';
  checks: { id: string; label: string; pass: boolean; detail: string }[];
}

export function validateMdX4Contract(input: string | Record<string, unknown>): ContractCheckResult {
  let parsed: Record<string, unknown>;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input) as Record<string, unknown>;
    } catch (err) {
      return {
        decision: 'DENY',
        checks: [
          {
            id: 'parse',
            label: 'Sintaxis JSON canónica',
            pass: false,
            detail: err instanceof Error ? err.message : 'JSON inválido',
          },
        ],
      };
    }
  } else if (input && typeof input === 'object' && !Array.isArray(input)) {
    parsed = input;
  } else {
    parsed = {};
  }

  const validFederations = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];
  const allowedActions = [
    'read_catalog',
    'propose_draft',
    'publish_verified',
    'audit_ledger',
    'export_bundle',
    'create_expediente',
  ];
  const checks = [
    {
      id: 'tenant',
      label: 'Tenant y dominio soberano declarados',
      pass: typeof parsed.tenant === 'string' && parsed.tenant.trim().length >= 3,
      detail: typeof parsed.tenant === 'string' ? `tenant="${parsed.tenant}"` : 'Falta campo "tenant" (string >= 3 caracteres)',
    },
    {
      id: 'federation',
      label: 'Federación válida (F1–F7)',
      pass: typeof parsed.federation === 'string' && validFederations.includes(parsed.federation),
      detail: validFederations.includes(String(parsed.federation))
        ? `federation="${parsed.federation}"`
        : 'Debe pertenecer al conjunto F1..F7',
    },
    {
      id: 'action',
      label: 'Acción en allow-list MD-X4',
      pass: typeof parsed.action === 'string' && allowedActions.includes(parsed.action),
      detail: allowedActions.includes(String(parsed.action))
        ? `action="${parsed.action}"`
        : `Permitidas: ${allowedActions.join(', ')}`,
    },
    {
      id: 'consent',
      label: 'Consentimiento explícito y supervisión humana',
      pass: parsed.consentGranted === true && parsed.humanApproved === true,
      detail:
        parsed.consentGranted === true && parsed.humanApproved === true
          ? 'consentGranted=true y humanApproved=true'
          : 'Fail-closed: requiere consentGranted=true y humanApproved=true',
    },
    {
      id: 'sovereignty',
      label: 'Residencia y propósito soberano',
      pass: parsed.sovereigntyMode === 'territorial-mx' || parsed.sovereigntyMode === 'local-sovereign',
      detail: `sovereigntyMode="${String(parsed.sovereigntyMode ?? 'ausente')}" (esperado territorial-mx o local-sovereign)`,
    },
    {
      id: 'ttl',
      label: 'Ventana temporal vigente (expiresAt)',
      pass: (() => {
        if (typeof parsed.expiresAt !== 'string') return false;
        const ts = Date.parse(parsed.expiresAt);
        return !Number.isNaN(ts) && ts > Date.now();
      })(),
      detail: typeof parsed.expiresAt === 'string' ? `expiresAt="${parsed.expiresAt}"` : 'Falta fecha ISO futura en "expiresAt"',
    },
  ];

  const allPass = checks.every((c) => c.pass);
  return {
    decision: allPass ? 'PERMIT' : 'DENY',
    checks,
  };
}

export interface PiiRedactionResult {
  redactedText: string;
  findings: { type: string; count: number }[];
}

export function redactMexicanPii(text: string): PiiRedactionResult {
  const rules: { type: string; regex: RegExp; mask: string }[] = [
    {
      type: 'CURP',
      regex: /\b[A-Z][AEIOUX][A-Z]{2}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM](?:AS|BC|BS|CC|CS|CH|CL|CM|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d\b/gi,
      mask: '[CURP_REDACTADA]',
    },
    {
      type: 'RFC',
      regex: /\b[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}\b/gi,
      mask: '[RFC_REDACTADO]',
    },
    {
      type: 'CLABE (18 dígitos)',
      regex: /\b\d{18}\b/g,
      mask: '[CLABE_REDACTADA]',
    },
    {
      type: 'Correo electrónico',
      regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      mask: '[CORREO_REDACTADO]',
    },
    {
      type: 'Teléfono MX (10 dígitos)',
      regex: /\b(?:\+?52[\s-]?)?(?:\(?\d{2,3}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g,
      mask: '[TELEFONO_REDACTADO]',
    },
  ];

  let redactedText = text;
  const findings: { type: string; count: number }[] = [];

  for (const rule of rules) {
    const matches = redactedText.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ type: rule.type, count: matches.length });
      redactedText = redactedText.replace(rule.regex, rule.mask);
    }
  }

  return { redactedText, findings };
}

export type RoleId = 'titular' | 'auditor' | 'investigador' | 'visitante' | 'agente_ia';
export type ResourceId = 'catalogo_publico' | 'ledger_bookpi' | 'contratos_mdx4' | 'datos_territoriales' | 'ejecucion_sistema';
export type ActionId = 'leer' | 'proponer' | 'aprobar' | 'exportar' | 'modificar';

export interface AccessEvalResult {
  allowed: boolean;
  ruleId: string;
  reason: string;
  requiresHitl: boolean;
}

export function evaluateRbacAbac(params: {
  role: RoleId;
  resource: ResourceId;
  action: ActionId;
  consentActive: boolean;
  islandMode: boolean;
}): AccessEvalResult {
  const { role, resource, action, consentActive, islandMode } = params;

  if (islandMode && action === 'exportar') {
    return {
      allowed: false,
      ruleId: 'ABAC-ISLAND-EGRESS',
      reason: 'Denegado por modo isla: ninguna exportación externa está permitida sin reconexión autorizada.',
      requiresHitl: true,
    };
  }

  if (role === 'agente_ia' && (action === 'aprobar' || action === 'modificar')) {
    return {
      allowed: false,
      ruleId: 'CONST-HITL-01',
      reason: 'Principio constitucional Isabella: la IA propone sin autoridad ejecutiva; no puede aprobar ni modificar.',
      requiresHitl: true,
    };
  }

  if (role === 'agente_ia' && !consentActive) {
    return {
      allowed: false,
      ruleId: 'ABAC-CONSENT-01',
      reason: 'Denegado: un agente de IA requiere consentimiento explícito activo antes de leer o proponer.',
      requiresHitl: true,
    };
  }

  if (role === 'visitante') {
    const allowed = resource === 'catalogo_publico' && action === 'leer';
    return {
      allowed,
      ruleId: allowed ? 'RBAC-VIS-READ' : 'RBAC-VIS-DENY',
      reason: allowed
        ? 'Permitido: lectura pública del catálogo abierto sin privilegios de escritura.'
        : 'Denegado: el rol visitante solo puede leer el catálogo público.',
      requiresHitl: false,
    };
  }

  if (role === 'investigador') {
    const okRead = ['catalogo_publico', 'datos_territoriales', 'ledger_bookpi'].includes(resource) && action === 'leer';
    const okPropose = resource === 'catalogo_publico' && action === 'proponer';
    const okExport = resource === 'datos_territoriales' && action === 'exportar' && consentActive;
    const allowed = okRead || okPropose || okExport;
    return {
      allowed,
      ruleId: allowed ? 'RBAC-INV-GRANT' : 'RBAC-INV-DENY',
      reason: allowed
        ? 'Permitido bajo licencia Open Science y trazabilidad de consulta.'
        : 'Denegado: fuera de alcance para investigador (requiere consentimiento o rol superior).',
      requiresHitl: okPropose || okExport,
    };
  }

  if (role === 'auditor') {
    const allowed = action === 'leer' || (resource === 'ledger_bookpi' && action === 'exportar');
    return {
      allowed,
      ruleId: allowed ? 'RBAC-AUD-INSPECT' : 'RBAC-AUD-RO',
      reason: allowed
        ? 'Permitido: acceso de solo lectura e inspección forense del registro BookPI.'
        : 'Denegado: el rol auditor es estrictamente de lectura; no puede aprobar ni alterar contratos.',
      requiresHitl: false,
    };
  }

  if (role === 'titular') {
    const needsConsent = resource === 'ejecucion_sistema' && !consentActive;
    return {
      allowed: !needsConsent,
      ruleId: needsConsent ? 'ABAC-TIT-CONFIRM' : 'RBAC-TIT-SOVEREIGN',
      reason: needsConsent
        ? 'Retenido: toda ejecución de sistema exige confirmación explícita (consentimiento activo).'
        : 'Permitido: titularidad soberana registrada con emisión de recibo BookPI.',
      requiresHitl: action === 'aprobar' || action === 'modificar' || resource === 'ejecucion_sistema',
    };
  }

  // agente_ia remaining valid paths
  const okAgent = ['leer', 'proponer'].includes(action) && resource !== 'ejecucion_sistema';
  return {
    allowed: okAgent,
    ruleId: okAgent ? 'RBAC-AI-PROPOSE' : 'RBAC-AI-DENY',
    reason: okAgent
      ? 'Permitido en modo sandbox: el agente genera una propuesta que requiere revisión humana antes de surtir efecto.'
      : 'Denegado: los agentes de IA no pueden operar sobre ejecución de sistema.',
    requiresHitl: true,
  };
}
