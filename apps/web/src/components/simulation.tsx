'use client';
import { useState } from 'react';
import type { QueueOrder, OrderDetail } from '@shree/contracts';
import { Form } from './forms';
import { send } from '../lib/api';
export function SimulationAction({ label, path }: { label: string; path: string }) {
  return <Form label={label} run={() => send('demo/' + path)} success="Demo updated." />;
}
export function Simulation({
  order,
  permissions,
}: {
  order: QueueOrder | OrderDetail;
  permissions?: string[];
}) {
  const [scenario, setScenario] = useState('success');
  const path = 'orders/' + order.id;
  const canManage = permissions?.includes('orders.manage');
  const pending = order.status === 'PENDING_PAYMENT';
  const attempt = order.paymentAttempts[0]?.status;
  return (
    <section className="panel stack" aria-label="Offline simulation">
      <strong className="gold">Demonstration · No money moves</strong>
      {!permissions && pending && attempt === 'CREATED' && (
        <Form label="Simulate payment" run={() => send('demo/' + path + '/payment', { scenario })}>
          <label>
            Payment scenario
            <select value={scenario} onChange={(e) => setScenario(e.target.value)}>
              <option value="success">Success · confirm order</option>
              <option value="failure">Failure · cancel and release stock</option>
              <option value="uncertain">Uncertain · hold for staff review</option>
            </select>
          </label>
        </Form>
      )}
      {pending && attempt === 'PENDING' && (
        <>
          <p>Payment unconfirmed. Staff can verify it before the reservation expires.</p>
          {canManage && permissions?.includes('payments.read') && (
            <Form
              label="Verify simulated payment"
              run={() => send('demo/' + path + '/payment', { scenario: 'verify' })}
            />
          )}
        </>
      )}
      {order.invoice ? (
        <a className="gold" href={'/api/v1/demo/' + path + '/invoice'} download>
          Download test invoice {order.invoice.invoiceNumber}
        </a>
      ) : (
        order.paymentStatus === 'PAID' &&
        (canManage ? (
          <SimulationAction label="Issue test invoice" path={path + '/invoice'} />
        ) : (
          <p>Test invoice pending staff issuance.</p>
        ))
      )}
    </section>
  );
}
