import type { Activity, StatusCount } from '@shree/contracts';
import { formatMoney } from '../../../lib/quantity';

function Status({ heading, items }: { heading: string; items?: StatusCount[] }) {
  if (!items) return null;
  return (
    <section className="panel admin-record-card">
      <h3>{heading}</h3>
      {items.length ? (
        <dl className="admin-dl">
          {items.map((i) => (
            <div key={i.status}>
              <dt>{i.status.replaceAll('_', ' ')}</dt>
              <dd className="tabular-nums">{i.count}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <small className="summary-muted">No records in this period.</small>
      )}
    </section>
  );
}

export function ActivityReport({ data }: { data: Activity }) {
  const p = data.payments;
  return (
    <section className="stack">
      <h2>Activity in this period</h2>
      <small className="summary-muted">
        Local records only. Status reflects the time of viewing. Order counts use creation dates.
        Other queues use their own submission or creation dates, all in IST.
      </small>
      <section className="panel admin-record-card">
        <h3>Order value at placement</h3>
        <strong className="gold tabular-nums">₹{formatMoney(data.placed)}</strong>
        <small className="summary-muted">
          Includes pending, cancelled and refunded online INR orders. Segment reflects eligibility
          at placement, including wholesale buyers paying a retail rate. Earlier orders remain
          unknown.
        </small>
        <Status heading="Customer segment at placement" items={data.segments} />
        {data.customers !== undefined && (
          <small className="summary-muted tabular-nums">
            New accounts currently in the customer directory · {data.customers}
          </small>
        )}
      </section>
      {data.inventory && (
        <section className="panel admin-record-card">
          <h3>Online inventory</h3>
          <dl className="admin-dl">
            <div>
              <dt>Movements in period</dt>
              <dd className="tabular-nums">{data.inventory.movements}</dd>
            </div>
            <div>
              <dt>Stock records with available units</dt>
              <dd className="tabular-nums">{data.inventory.available}</dd>
            </div>
            <div>
              <dt>At or below reorder level</dt>
              <dd className="tabular-nums">{data.inventory.low}</dd>
            </div>
            <div>
              <dt>No free stock</dt>
              <dd className="tabular-nums">{data.inventory.out}</dd>
            </div>
          </dl>
        </section>
      )}
      <section className="panel admin-record-card">
        <h3>Top categories by paid line value</h3>
        <small className="summary-muted">
          Up to ten saved category slugs on currently paid, uncancelled orders. Includes item tax.
          Unknown covers older and ambiguous category assignments.
        </small>
        {data.categories.length ? (
          <dl className="admin-dl">
            {data.categories.map((x) => (
              <div key={x.category ?? ''}>
                <dt style={{ overflowWrap: 'anywhere' }}>{x.category ?? 'Unknown'}</dt>
                <dd className="tabular-nums">₹{formatMoney(x.total)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <small className="summary-muted">No paid lines in this period.</small>
        )}
      </section>
      {p && (
        <section className="panel admin-record-card">
          <h3>Successful ledger entries</h3>
          <dl className="admin-dl">
            <div>
              <dt>Captured</dt>
              <dd className="tabular-nums">₹{formatMoney(p.captured)}</dd>
            </div>
            <div>
              <dt>Refunded</dt>
              <dd className="tabular-nums">₹{formatMoney(p.refunded)}</dd>
            </div>
            <div>
              <dt>Failed capture events received</dt>
              <dd className="tabular-nums">{p.failedEvents}</dd>
            </div>
          </dl>
          <small className="summary-muted">
            Online INR transactions by ledger entry date. Captures and refunds can relate to earlier
            orders. Settlement and recognized revenue are unavailable. Failed capture events can
            overlap attempts requiring review.
          </small>
        </section>
      )}
      <div className="admin-record-meta tabular-nums">
        <span>Orders linked to a quotation · {data.quoted}</span>
        {data.redemptions !== undefined && (
          <>
            <span>·</span>
            <span>Coupon uses by redemption date, including cancellations · {data.redemptions}</span>
          </>
        )}
      </div>
      <div className="cards">
        <Status heading="Orders" items={data.orders} />
        <Status heading="Payment attempts" items={p?.attempts} />
        <Status heading="Refunds" items={p?.refunds} />
        <Status heading="Return requests" items={data.returns} />
        <Status heading="Wholesale applications" items={data.applications} />
        <Status heading="Quotation requests" items={data.quotations} />
      </div>
      <section className="panel admin-record-card">
        <h3>Top SKUs by paid line value</h3>
        <small className="summary-muted">
          Up to ten SKUs from currently paid, uncancelled orders created in the period. Uses saved
          line totals including item tax and excluding delivery.
        </small>
        {data.top.length ? (
          <dl className="admin-dl">
            {data.top.map((x) => (
              <div key={x.sku}>
                <dt style={{ overflowWrap: 'anywhere' }}>{x.sku}</dt>
                <dd className="tabular-nums">₹{formatMoney(x.total)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <small className="summary-muted">No paid lines in this period.</small>
        )}
      </section>
    </section>
  );
}
