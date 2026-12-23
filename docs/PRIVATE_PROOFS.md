# FR-07 proof handling

The normal development server has no document key and refuses uploads and downloads. The approval workflow there remains for synthetic applications only. Never collect real documents. Test code alone injects a fresh, process-local key and requires proof review before approval. Previously saved synthetic ciphertext cannot be opened after restarting the test process.

- POST `wholesale/{applicationId}/proof` accepts JSON with explicit consent and a base64 PNG. Authentication, origin and CSRF checks, rate limiting, pending status and applicant ownership apply. Only one synthetic business registration image per application is supported. The test policy sets a 64 KiB maximum within the small JSON transport budget. Production limits remain undecided. Decoder safety ceiling is 2 million pixels. The API decodes one frame and re-encodes it without metadata, discarding uploaded names.
- Migration 0009 stores a bounded encrypted payload on the reviewed private document record. AES-256-GCM uses a random nonce and authenticates the document, application, owner and kind together. No object-store URL is returned. The runtime role can insert and read, with no update or delete grant.
- POST `admin/proofs/{documentId}` requires wholesale.read, wholesale.approve and wholesale.proofs.read, an independent reviewer and an open application. Attachment only, no-store. Opening a file records the reviewer in the audit log. An access record cannot prove a human inspected the contents. Review decisions require a separate reason.
- Before any non-test use agree on required documents, consent wording, retention and secure deletion including backups, scanning, key custody and rotation, authorized storage region, request limits and the approved role matrix. Require verified proof in every enabled approval path. Never reuse test keys or enable the test bootstrap on a shared server.

## Rotation and retention boundaries

Only the test policy injects a key ring. New envelopes store an opaque version, key identifier and random UUID in storageKey, included in authenticated data. The active key writes, retained keys read, and unsupported versions or missing keys fail closed. Legacy ephemeral proof files stay inaccessible. No runtime update or delete grant was added.

For an authorized future rotation, add a new active identifier, keep old material available for reads, and rewrap each envelope through proof-keys.ts. A separate operator must atomically compare the old envelope, persist the replacement and record a rotation audit, verify reads and account for backups before retiring keys. No such operator is installed. Never log keys, ciphertext or plaintext.

retentionAction defaults to KEEP until a case has closed, review date and positive whole-day policy are known, the interval has elapsed and no hold exists. Eligibility also requires explicit approval per erasure. The function has no side effects. Deletion, backup expiration, holds and operator authorization need signoff and implementation.
