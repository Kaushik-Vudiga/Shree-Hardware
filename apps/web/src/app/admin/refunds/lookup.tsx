'use client';
import { Form } from '../../../components/forms';
import { send } from '../../../lib/api';
export function Lookup({ id, enabled }: { id: string; enabled: boolean }) {
  return (
    <Form
      label="Check refund status"
      disabled={!enabled}
      run={() => send('admin/refunds/' + id + '/lookup')}
      success="Status checked. Review the current result."
    >
      {!enabled && <p>Provider lookup is unavailable.</p>}
    </Form>
  );
}
