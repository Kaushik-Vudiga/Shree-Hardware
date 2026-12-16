'use client';
import type { Stock } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
export function Reorder({ item }: { item: Stock }) {
  return (
    <details>
      <summary>Set low-stock alert</summary>
      <Form
        label="Update threshold"
        success="Threshold saved."
        run={(f) => send('admin/inventory/' + item.id + '/reorder', { level: value(f, 'level') })}
      >
        <Field label={'Reorder level in ' + item.base} name="level" inputMode="decimal" />
        <small>Zero disables low-stock warnings. Out-of-stock items are always reported.</small>
      </Form>
    </details>
  );
}
