'use client';
import type { Application } from '@shree/contracts';
import { Alert } from '@shree/ui';
import { Form, Field } from './forms';
import { send } from '../lib/api';

export function ProofUpload({ app }: { app: Application }) {
  if (app.status !== 'SUBMITTED') return null;
  const limit = app.proofMaxBytes;
  if (!limit)
    return (
      <Alert tone="info">
        Proof collection is disabled until the store confirms its document policy.
      </Alert>
    );
  if (app.documents.length)
    return <Alert tone="success">Registration proof received for review.</Alert>;
  return (
    <Form
      label="Upload proof"
      run={async (f) => {
        const file = f.get('proof');
        if (!(file instanceof File) || file.size > limit || file.type !== 'image/png')
          throw Error('Use a PNG file up to ' + limit + ' bytes.');
        const data = new Uint8Array(await file.arrayBuffer());
        let raw = '';
        for (const byte of data) raw += String.fromCharCode(byte);
        return send('wholesale/' + app.id + '/proof', {
          content: btoa(raw),
          consent: f.has('consent'),
        });
      }}
    >
      <Field
        label={'Synthetic registration proof (PNG up to ' + limit + ' bytes)'}
        type="file"
        name="proof"
        accept="image/png"
      />
      <label className="row">
        <input type="checkbox" required name="consent" />I agree to staff review of this test image.
        It contains no real personal or business information.
      </label>
    </Form>
  );
}

export function ReviewProof({ doc }: { doc: string }) {
  return (
    <Form
      secondary
      label="Download registration proof"
      run={async () => {
        const result = await fetch('/api/v1/admin/proofs/' + doc, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-shree': '1' },
          body: '{}',
          cache: 'no-store',
          signal: AbortSignal.timeout(12000),
        });
        if (!result.ok || result.headers.get('content-type') !== 'image/png')
          throw Error('Document unavailable. Refresh and check your access.');
        const url = URL.createObjectURL(await result.blob());
        const a = document.createElement('a');
        a.download = 'registration.png';
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }}
    />
  );
}
