import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';

export type KeyRing = { active: string; keys: ReadonlyMap<string, Buffer> };
export type ProofIdentity = {
  id: string;
  applicationId: string;
  userId: string;
  documentType: string;
};
type Envelope = { storageKey: string; sealedContent: Uint8Array };
function key(ring: KeyRing | undefined, name: string | undefined) {
  const material = name && ring?.keys.get(name);
  if (
    !name ||
    !/^[A-Za-z0-9_-]{1,32}$/.test(name) ||
    !material ||
    material.length !== 32 ||
    material.every((b) => b === 0)
  )
    throw new ServiceUnavailableException('Document key unavailable.');
  return material;
}
const storageKeyPattern =
  /^v1\/([A-Za-z0-9_-]{1,32})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function binding(doc: ProofIdentity, storageKey: string) {
  return Buffer.from(
    [doc.id, doc.applicationId, doc.userId, doc.documentType, storageKey].join('/'),
  );
}
export function seal(ring: KeyRing, doc: ProofIdentity, data: Buffer) {
  if (!data.length) throw new ConflictException('Proof content is empty.');
  const iv = randomBytes(12);
  const storageKey = 'v1/' + ring.active + '/' + randomUUID();
  const cipher = createCipheriv('aes-256-gcm', key(ring, ring.active), iv);
  cipher.setAAD(binding(doc, storageKey));
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return { storageKey, sealedContent: Buffer.concat([iv, cipher.getAuthTag(), encrypted]) };
}
export function open(ring: KeyRing, doc: ProofIdentity, blob: Envelope) {
  const match = storageKeyPattern.exec(blob.storageKey);
  if (!match) throw new ConflictException('Unsupported private proof version.');
  const material = key(ring, match[1]);
  const bytes = Buffer.from(blob.sealedContent);
  if (bytes.length <= 28) throw new ConflictException('Proof integrity check failed.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', material, bytes.subarray(0, 12));
    decipher.setAAD(binding(doc, blob.storageKey));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
  } catch {
    throw new ConflictException('Proof integrity check failed.');
  }
}
// Operator only. Persistence requires a separately authorized store with compare-and-swap.
// Neither the ordinary API nor its database role can replace or erase a proof.
export function rewrap(ring: KeyRing, doc: ProofIdentity, blob: Envelope) {
  const plain = open(ring, doc, blob);
  try {
    return seal(ring, doc, plain);
  } finally {
    plain.fill(0);
  }
}
export function retentionAction(
  input: {
    reviewedAt: Date | null;
    closed: boolean;
    hold: boolean;
    retainDays?: number;
    approvedForErasure: boolean;
  },
  now: Date,
) {
  const { reviewedAt, retainDays } = input;
  if (
    !input.closed ||
    input.hold ||
    !reviewedAt ||
    !Number.isSafeInteger(retainDays) ||
    !retainDays ||
    retainDays < 1 ||
    retainDays > 36500 ||
    !(+now >= +reviewedAt + retainDays * 86400000)
  )
    return 'KEEP';
  return input.approvedForErasure ? 'ELIGIBLE' : 'REVIEW';
}
