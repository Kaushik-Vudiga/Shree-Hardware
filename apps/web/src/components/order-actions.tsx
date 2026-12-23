'use client';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
import type { QueueOrder } from '@shree/contracts';
export function MarkRead({ id }: { id: string }) {
  return <Form secondary label="Mark as read" run={() => send('notifications/' + id + '/read')} />;
}
const stages: Record<string, string> = {
  CONFIRMED: 'PROCESSING',
  PROCESSING: 'PACKED',
  PACKED: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};
export function Advance({ order: o }: { order: QueueOrder }) {
  const to = stages[o.status];
  if (!to || !['PAID', 'NOT_REQUIRED'].includes(o.paymentStatus)) return null;
  const action = 'Mark ' + to.replaceAll('_', ' ').toLowerCase();
  return (
    <Form
      key={to}
      label={action}
      confirm={action + ' for the whole order?'}
      run={(f) =>
        send('admin/orders/' + o.id, { to, assignment: value(f, 'assignment') || undefined })
      }
    >
      {to === 'OUT_FOR_DELIVERY' && (
        <Field name="assignment" label="Local courier" maxLength={100} />
      )}
    </Form>
  );
}
export function CancelOrder({ id }: { id: string }) {
  return (
    <Form
      label="Cancel unpaid order"
      secondary
      confirm="Cancel this order and release all reserved items?"
      run={() => send('orders/' + id + '/cancel')}
    />
  );
}
