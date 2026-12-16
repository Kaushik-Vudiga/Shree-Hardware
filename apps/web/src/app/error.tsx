'use client';
import { Button } from '@shree/ui';
export default function Failed({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="panel empty">
      <h1>Unable to load this page</h1>
      <p>Check your connection and try again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
