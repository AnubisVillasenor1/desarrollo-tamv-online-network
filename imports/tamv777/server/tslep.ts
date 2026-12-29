import crypto from 'node:crypto';
import { sha256, makeId } from './kernel.ts';

export type TslepModality = 'TEXT' | 'VISION' | 'AUDIO' | 'VIDEO' | 'SPATIAL' | 'MULTIMODAL';

export interface SecureLatentEnvelope {
  protocol: 'TSLEP/1';
  traceId: string;
  messageId: string;
  orgId: string;
  sourceRuntime: string;
  targetRuntime: string;
  federationId: string;
  modality: TslepModality;
  representation: {
    format: string;
    shape: number[];
    dtype: string;
    modelId: string;
    modelVersion: string;
  };
  security: {
    classification: 'PUBLIC' | 'INTERNAL' | 'RESTRICTED' | 'SOVEREIGN';
    policyVersion: string;
    encryptionProfile: 'AES-256-GCM+HKDF-SHA256';
    keyReference: string;
    keyEpoch: number;
    nonce: string;
    authTag: string;
  };
  integrity: {
    algorithm: 'SHA-256';
    payloadHash: string;
  };
  execution: {
    deadline: string;
    maxMemoryBytes: number;
    priority: number;
  };
  encryptedPayloadB64: string;
}

export interface TslepRuleStatus {
  id: string;
  rule: string;
  enforced: boolean;
}

export const TSLEP_RULES: TslepRuleStatus[] = [
  { id: 'TSLEP-001', rule: 'Ningún tensor cruza federaciones sin autorización F1 verificable.', enforced: true },
  { id: 'TSLEP-002', rule: 'Toda representación identifica modelo y versión de origen.', enforced: true },
  { id: 'TSLEP-003', rule: 'Representaciones incompatibles (formato/modelo/versión) se rechazan.', enforced: true },
  { id: 'TSLEP-004', rule: 'Datos clasificados se cifran con AES-256-GCM al cruzar límites.', enforced: true },
  { id: 'TSLEP-005', rule: 'Las referencias de clave nunca contienen material secreto.', enforced: true },
  { id: 'TSLEP-006', rule: 'Toda transferencia respeta límites de memoria y tamaño.', enforced: true },
  { id: 'TSLEP-007', rule: 'Los sobres incluyen plazo (deadline) para retención temporal.', enforced: true },
  { id: 'TSLEP-008', rule: 'Sin compartir cachés KV ni sobres entre organizaciones distintas.', enforced: true },
  { id: 'TSLEP-009', rule: 'Cualquier fallo de autenticación o replay detiene la transferencia.', enforced: true },
  { id: 'TSLEP-010', rule: 'El intercambio registra evidencia auditable sin volcar contenido sensible.', enforced: true },
];

export class TslepEngine {
  private masterSecret: Buffer;
  private keyEpoch = 1;
  private seenNonces = new Set<string>();
  private history: {
    id: string;
    ts: string;
    direction: 'SEAL' | 'OPEN' | 'REJECT';
    sourceRuntime: string;
    targetRuntime: string;
    orgId: string;
    modality: TslepModality;
    keyEpoch: number;
    reason: string;
  }[] = [];

  constructor() {
    const base = process.env.TAMV_TSLEP_MASTER_KEY || 'tamv-tslep-v1-local-session-seed';
    this.masterSecret = crypto.createHash('sha256').update(base).digest();
  }

  getKeyEpoch(): number {
    return this.keyEpoch;
  }

  getKeyReference(): string {
    return `kms://tamv/tslep/epoch-${this.keyEpoch}`;
  }

  getHistory() {
    return this.history.slice(0, 30);
  }

  getStats() {
    return {
      keyEpoch: this.keyEpoch,
      keyReference: this.getKeyReference(),
      seenNoncesCount: this.seenNonces.size,
      totalEvents: this.history.length,
      rules: TSLEP_RULES,
    };
  }

  rotateKeyEpoch(reason: string): { oldEpoch: number; newEpoch: number; keyReference: string } {
    const oldEpoch = this.keyEpoch;
    this.keyEpoch += 1;
    this.masterSecret = crypto.randomBytes(32);
    this.seenNonces.clear();
    this.record({
      direction: 'SEAL',
      sourceRuntime: 'HCS-Crypto',
      targetRuntime: 'TSLEP/1',
      orgId: 'tamv-system',
      modality: 'MULTIMODAL',
      reason: `Rotación de claves epoch ${oldEpoch} → ${this.keyEpoch}: ${reason}`,
    });
    return {
      oldEpoch,
      newEpoch: this.keyEpoch,
      keyReference: this.getKeyReference(),
    };
  }

  private deriveKey(orgId: string, epoch: number): Buffer {
    const info = Buffer.from(`TSLEP/1:${orgId}:epoch:${epoch}`, 'utf8');
    const derived = crypto.hkdfSync('sha256', this.masterSecret, Buffer.from('tamv-hkdf-salt-v1'), info, 32);
    return Buffer.from(derived);
  }

  private aadFor(env: Omit<SecureLatentEnvelope, 'encryptedPayloadB64' | 'security'> & {
    security: Omit<SecureLatentEnvelope['security'], 'authTag'>;
  }): Buffer {
    return Buffer.from(
      JSON.stringify({
        protocol: env.protocol,
        traceId: env.traceId,
        messageId: env.messageId,
        orgId: env.orgId,
        sourceRuntime: env.sourceRuntime,
        targetRuntime: env.targetRuntime,
        federationId: env.federationId,
        modality: env.modality,
        representation: env.representation,
        classification: env.security.classification,
        policyVersion: env.security.policyVersion,
        keyEpoch: env.security.keyEpoch,
        nonce: env.security.nonce,
        payloadHash: env.integrity.payloadHash,
        deadline: env.execution.deadline,
      }),
      'utf8'
    );
  }

  private record(entry: Omit<TslepEngine['history'][number], 'id' | 'ts' | 'keyEpoch'>) {
    this.history.unshift({
      id: makeId('TSL'),
      ts: new Date().toISOString(),
      keyEpoch: this.keyEpoch,
      ...entry,
    });
    if (this.history.length > 60) {
      this.history = this.history.slice(0, 60);
    }
  }

  sealEnvelope(params: {
    orgId: string;
    sourceRuntime: string;
    targetRuntime: string;
    federationId: string;
    modality: TslepModality;
    plaintext: string;
    modelId: string;
    modelVersion: string;
    format?: string;
    shape?: number[];
    dtype?: string;
    classification?: SecureLatentEnvelope['security']['classification'];
    maxMemoryBytes?: number;
    ttlSeconds?: number;
    priority?: number;
    authorizedByF1: boolean;
  }): { ok: boolean; envelope?: SecureLatentEnvelope; reason: string } {
    if (!params.authorizedByF1) {
      this.record({
        direction: 'REJECT',
        sourceRuntime: params.sourceRuntime,
        targetRuntime: params.targetRuntime,
        orgId: params.orgId,
        modality: params.modality,
        reason: 'TSLEP-001: intento de cruce sin autorización F1.',
      });
      return { ok: false, reason: 'TSLEP-001: autorización F1 requerida para sellar y transferir.' };
    }

    if (!params.modelId?.trim() || !params.modelVersion?.trim()) {
      return { ok: false, reason: 'TSLEP-002: modelId y modelVersion son obligatorios.' };
    }

    const plainBytes = Buffer.from(params.plaintext, 'utf8');
    const maxMemoryBytes = params.maxMemoryBytes ?? 64 * 1024;
    if (plainBytes.byteLength > maxMemoryBytes) {
      return {
        ok: false,
        reason: `TSLEP-006: carga (${plainBytes.byteLength} B) excede maxMemoryBytes (${maxMemoryBytes} B).`,
      };
    }

    const nonce = crypto.randomBytes(12);
    const key = this.deriveKey(params.orgId, this.keyEpoch);
    const payloadHash = sha256(params.plaintext);
    const traceId = makeId('TRC');
    const messageId = makeId('MSG');
    const ttlMs = Math.max(30, Math.min(3600, params.ttlSeconds ?? 300)) * 1000;
    const deadline = new Date(Date.now() + ttlMs).toISOString();

    const baseMeta = {
      protocol: 'TSLEP/1' as const,
      traceId,
      messageId,
      orgId: params.orgId,
      sourceRuntime: params.sourceRuntime,
      targetRuntime: params.targetRuntime,
      federationId: params.federationId,
      modality: params.modality,
      representation: {
        format: params.format || 'latent-json',
        shape: params.shape || [1, plainBytes.byteLength],
        dtype: params.dtype || 'utf8/tensor-ref',
        modelId: params.modelId,
        modelVersion: params.modelVersion,
      },
      security: {
        classification: params.classification || 'RESTRICTED',
        policyVersion: 'f1-policy-v3.2',
        encryptionProfile: 'AES-256-GCM+HKDF-SHA256' as const,
        keyReference: this.getKeyReference(),
        keyEpoch: this.keyEpoch,
        nonce: nonce.toString('base64'),
      },
      integrity: {
        algorithm: 'SHA-256' as const,
        payloadHash,
      },
      execution: {
        deadline,
        maxMemoryBytes,
        priority: params.priority ?? 2,
      },
    };

    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(this.aadFor(baseMeta));
    const encrypted = Buffer.concat([cipher.update(plainBytes), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const envelope: SecureLatentEnvelope = {
      ...baseMeta,
      security: {
        ...baseMeta.security,
        authTag: authTag.toString('base64'),
      },
      encryptedPayloadB64: encrypted.toString('base64'),
    };

    this.record({
      direction: 'SEAL',
      sourceRuntime: envelope.sourceRuntime,
      targetRuntime: envelope.targetRuntime,
      orgId: envelope.orgId,
      modality: envelope.modality,
      reason: `Sellado AES-256-GCM (${encrypted.byteLength} B, hash ${payloadHash.slice(0, 10)}…).`,
    });

    return { ok: true, envelope, reason: 'Sobre TSLEP/1 sellado y autenticado.' };
  }

  openEnvelope(params: {
    envelope: SecureLatentEnvelope;
    expectedOrgId: string;
    expectedModelId?: string;
    expectedModelVersion?: string;
    allowReplayTest?: boolean;
  }): { ok: boolean; plaintext?: string; reason: string; ruleViolated?: string } {
    const env = params.envelope;
    if (!env || env.protocol !== 'TSLEP/1') {
      return { ok: false, ruleViolated: 'TSLEP-003', reason: 'Protocolo incompatible; se requiere TSLEP/1.' };
    }
    if (env.orgId !== params.expectedOrgId) {
      this.record({
        direction: 'REJECT',
        sourceRuntime: env.sourceRuntime,
        targetRuntime: env.targetRuntime,
        orgId: params.expectedOrgId,
        modality: env.modality,
        reason: `TSLEP-008: aislamiento entre organizaciones (${env.orgId} ≠ ${params.expectedOrgId}).`,
      });
      return {
        ok: false,
        ruleViolated: 'TSLEP-008',
        reason: 'Cruce entre organizaciones denegado (aislamiento de inquilino).',
      };
    }
    if (params.expectedModelId && env.representation.modelId !== params.expectedModelId) {
      return {
        ok: false,
        ruleViolated: 'TSLEP-003',
        reason: `Modelo incompatible (${env.representation.modelId} ≠ ${params.expectedModelId}).`,
      };
    }
    if (params.expectedModelVersion && env.representation.modelVersion !== params.expectedModelVersion) {
      return {
        ok: false,
        ruleViolated: 'TSLEP-003',
        reason: `Versión de modelo incompatible (${env.representation.modelVersion} ≠ ${params.expectedModelVersion}).`,
      };
    }
    if (Date.parse(env.execution.deadline) <= Date.now()) {
      return {
        ok: false,
        ruleViolated: 'TSLEP-007',
        reason: 'El sobre TSLEP/1 superó su deadline de retención y fue descartado.',
      };
    }
    const nonceKey = `${env.orgId}:${env.security.keyEpoch}:${env.security.nonce}`;
    if (this.seenNonces.has(nonceKey)) {
      this.record({
        direction: 'REJECT',
        sourceRuntime: env.sourceRuntime,
        targetRuntime: env.targetRuntime,
        orgId: env.orgId,
        modality: env.modality,
        reason: 'TSLEP-009: ataque de repetición (nonce ya consumido) bloqueado.',
      });
      return {
        ok: false,
        ruleViolated: 'TSLEP-009',
        reason: 'Replay bloqueado: este nonce ya fue procesado anteriormente.',
      };
    }
    if (env.security.keyEpoch !== this.keyEpoch) {
      return {
        ok: false,
        ruleViolated: 'TSLEP-009',
        reason: `Época de clave revocada (${env.security.keyEpoch} ≠ ${this.keyEpoch}).`,
      };
    }

    try {
      const cipherBytes = Buffer.from(env.encryptedPayloadB64, 'base64');
      if (cipherBytes.byteLength > env.execution.maxMemoryBytes) {
        return {
          ok: false,
          ruleViolated: 'TSLEP-006',
          reason: 'Tamaño cifrado excede el presupuesto de memoria declarado.',
        };
      }
      const key = this.deriveKey(env.orgId, env.security.keyEpoch);
      const nonce = Buffer.from(env.security.nonce, 'base64');
      const authTag = Buffer.from(env.security.authTag, 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
      const { authTag: _tag, ...secWithoutTag } = env.security;
      decipher.setAAD(
        this.aadFor({
          ...env,
          security: secWithoutTag,
        })
      );
      decipher.setAuthTag(authTag);
      const plain = Buffer.concat([decipher.update(cipherBytes), decipher.final()]).toString('utf8');

      if (sha256(plain) !== env.integrity.payloadHash) {
        return {
          ok: false,
          ruleViolated: 'TSLEP-009',
          reason: 'Hash SHA-256 de integridad no coincide tras descifrado.',
        };
      }

      if (!params.allowReplayTest) {
        this.seenNonces.add(nonceKey);
      }

      this.record({
        direction: 'OPEN',
        sourceRuntime: env.sourceRuntime,
        targetRuntime: env.targetRuntime,
        orgId: env.orgId,
        modality: env.modality,
        reason: `Descifrado y verificado OK (hash ${env.integrity.payloadHash.slice(0, 10)}…).`,
      });
      return { ok: true, plaintext: plain, reason: 'Integridad SHA-256 y etiqueta GCM verificadas.' };
    } catch {
      this.record({
        direction: 'REJECT',
        sourceRuntime: env.sourceRuntime,
        targetRuntime: env.targetRuntime,
        orgId: env.orgId,
        modality: env.modality,
        reason: 'TSLEP-009: fallo de autenticación GCM o carga alterada.',
      });
      return {
        ok: false,
        ruleViolated: 'TSLEP-009',
        reason: 'Fallo de autenticación AES-256-GCM: la carga o los metadatos fueron alterados.',
      };
    }
  }
}
