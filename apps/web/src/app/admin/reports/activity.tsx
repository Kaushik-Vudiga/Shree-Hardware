import type { Activity, StatusCount } from '@shree/contracts';
function Status({ heading, items }: { heading: string; items?: StatusCount[] }) {
  if (!items) return null;
  return (
    <section className="panel stack">
      <h3>{heading}</h3>
      {items.length ? (
        <dl>
          {items.map((i) => (
            <div className="between" key={i.status}>
              <dt>{i.status.replaceAll('_', ' ')}</dt>
              <dd>{i.count}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>No records in this period.</p>
      )}
    </section>
  );
}
export function ActivityReport({ data }: { data: Activity }) {
  const p = data.payments;
  return (
    <section className="stack">
      <h2>Activity in this period</h2>
      <p>
        Local records only. Status reflects the time of viewing. Order counts use creation dates.
        Other queues use their own submission or creation dates, all in IST.
      </p>
      <section className="panel stack">
        <h3>Order value at placement</h3>
        <strong>₹{data.placed}</strong>
        <p>
          Includes pending, cancelled and refunded online INR orders. Segment reflects eligibility
          at placement, including wholesale buyers paying a retail rate. Earlier orders remain
          unknown.
        </p>
        <Status heading="Customer segment at placement" items={data.segments} />
        {data.customers !== undefined && (
          <p>New accounts currently in the customer directory · {data.customers}</p>
        )}
      </section>
      {data.inventory && (
        <section className="panel stack">
          <h3>Online inventory</h3>
          <p>{data.inventory.movements} movements recorded in this period.</p>
          <p>
            Current stock records with available units · {data.inventory.available}. Of these,{' '}
            {data.inventory.low} are at or below reorder level. No free stock · {data.inventory.out}
            .
          </p>
        </section>
      )}
      <section className="panel stack">
        <h3>Top categories by paid line value</h3>
        <p>
          Up to ten saved category slugs on currently paid, uncancelled orders. Includes item tax.
          Unknown covers older and ambiguous category assignments.
        </p>
        {data.categories.length ? (
          <dl>
            {data.categories.map((x) => (
              <div key={x.category ?? ''} className="between">
                <dt style={{ overflowWrap: 'anywhere' }}>{x.category ?? 'Unknown'}</dt>
                <dd>₹{x.total}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>No paid lines in this period.</p>
        )}
      </section>
      {p && (
        <section className="panel stack">
          <h3>Successful ledger entries</h3>
          <div className="between">
            <span>Captured</span>
            <strong>₹{p.captured}</strong>
          </div>
          <div className="between">
            <span>Refunded</span>
            <strong>₹{p.refunded}</strong>
          </div>
          <p>
            Online INR transactions by ledger entry date. Captures and refunds can relate to earlier
            orders. Settlement and recognized revenue are unavailable.
          </p>
          <p>
            Failed capture events received · {p.failedEvents}. These can overlap attempts requiring
            review.
          </p>
        </section>
      )}
      <p>Orders linked to a quotation · {data.quoted}</p>
      {data.redemptions !== undefined && (
        <p>Coupon uses by redemption date, including cancellations · {data.redemptions}</p>
      )}
      <div className="cards">
        <Status heading="Orders" items={data.orders} />
        <Status heading="Payment attempts" items={p?.attempts} />
        <Status heading="Refunds" items={p?.refunds} />
        <Status heading="Return requests" items={data.returns} />
        <Status heading="Wholesale applications" items={data.applications} />
        <Status heading="Quotation requests" items={data.quotations} />
      </div>
      <section className="panel stack">
        <h3>Top SKUs by paid line value</h3>
        <p>
          Up to ten SKUs from currently paid, uncancelled orders created in the period. Uses saved
          line totals including item tax and excluding delivery.
        </p>
        {data.top.length ? (
          <dl>
            {data.top.map((x) => (
              <div key={x.sku} className="between">
                <dt style={{ overflowWrap: 'anywhere' }}>{x.sku}</dt>
                <dd>₹{x.total}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>No paid lines in this period.</p>
        )}
      </section>
    </section>
  );
}
