import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const SHA512_RE = /^[a-f0-9]{128}$/;

export interface CloudSnapshotEntry {
  id: string;
  ownerId: string;
  label: string;
  schemaVersion: 'tamv.unified-backup.v1';
  snapshotSha256: string;
  bookPiCount: number;
  toipCount: number;
  obsCount: number;
  summaryNote?: string;
}

export async function saveCloudSnapshot(input: {
  label: string;
  snapshotSha256: string;
  bookPiCount: number;
  toipCount: number;
  obsCount: number;
  summaryNote?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Debes iniciar sesión con Google para guardar en la nube.');
  const sha = input.snapshotSha256.trim().toLowerCase();
  if (!SHA256_RE.test(sha)) {
    throw new Error('El digest SHA-256 de la instantánea no es válido.');
  }
  const snapshotId = `SNAP-${Date.now()}-${sha.slice(0, 8)}`;
  if (!ID_RE.test(snapshotId)) throw new Error('ID de instantánea inválido.');
  const colPath = `users/${uid}/snapshots`;
  try {
    await setDoc(doc(db, colPath, snapshotId), {
      ownerId: uid,
      label: input.label.trim().slice(0, 120),
      schemaVersion: 'tamv.unified-backup.v1',
      snapshotSha256: sha,
      bookPiCount: Math.max(0, Math.min(1_000_000, Math.trunc(input.bookPiCount))),
      toipCount: Math.max(0, Math.min(1_000_000, Math.trunc(input.toipCount))),
      obsCount: Math.max(0, Math.min(1_000_000, Math.trunc(input.obsCount))),
      summaryNote: (input.summaryNote ?? '').trim().slice(0, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return snapshotId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${snapshotId}`);
  }
}

export async function listCloudSnapshots(): Promise<CloudSnapshotEntry[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const colPath = `users/${uid}/snapshots`;
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudSnapshotEntry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function deleteCloudSnapshot(snapshotId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const colPath = `users/${uid}/snapshots`;
  try {
    await deleteDoc(doc(db, colPath, snapshotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${colPath}/${snapshotId}`);
  }
}

export async function syncToipRecordToCloud(input: {
  recordId: string;
  title: string;
  classification: 'PRIMARY' | 'DERIVED';
  sha256: string;
  sha512: string;
  issuer: string;
  parentId?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Debes iniciar sesión con Google para sincronizar registros TOIP.');
  const sha256 = input.sha256.trim().toLowerCase();
  const sha512 = input.sha512.trim().toLowerCase();
  if (!SHA256_RE.test(sha256) || !SHA512_RE.test(sha512)) {
    throw new Error('Los hashes SHA-256/SHA-512 no cumplen el formato esperado.');
  }
  const safeId = input.recordId.trim().slice(0, 64);
  const safeParent = (input.parentId ?? '').trim().slice(0, 64);
  const colPath = `users/${uid}/toipRecords`;
  try {
    await setDoc(doc(db, colPath, safeId), {
      ownerId: uid,
      recordId: safeId,
      title: input.title.trim().slice(0, 160),
      classification: input.classification,
      sha256,
      sha512,
      issuer: input.issuer.trim().slice(0, 120),
      ...(input.classification === 'DERIVED' ? { parentId: safeParent } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${safeId}`);
  }
}
