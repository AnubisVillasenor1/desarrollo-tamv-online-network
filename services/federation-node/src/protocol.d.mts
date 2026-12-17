import type { KeyObject } from "node:crypto";

export interface FederationNodeRequestFields {
  method: string;
  path: string;
  timestamp: string;
  nonce: string;
  nodeId: string;
  bodySha256: string;
}

export interface FederationNodeSignInput {
  method: string;
  path: string;
  timestamp: string;
  nonce: string;
  nodeId: string;
  rawBody: string | Buffer;
  privateKey: KeyObject;
}

export interface FederationNodeVerifyInput {
  method: string;
  path: string;
  timestamp: string;
  nonce: string;
  nodeId: string;
  rawBody: string | Buffer;
  publicKey: Buffer;
  signature: string;
}

export function federationRequestSigningBytes(input: FederationNodeRequestFields): Buffer;
export function signFederationNodeRequest(input: FederationNodeSignInput): string;
export function verifyFederationNodeRequest(input: FederationNodeVerifyInput): boolean;
