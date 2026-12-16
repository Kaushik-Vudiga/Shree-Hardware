import type { RFQ } from '@shree/contracts';
export function Requests({ items }: { items: RFQ[] }) {
  return (
    <section className="stack">
      <h2>Quotation requests</h2>
      {!items.length && <p>No requests yet.</p>}
      {items.map((r) => (
        <article key={r.id} className="panel stack">
          <small>{r.requestNumber}</small>
          <strong>{r.status}</strong>
          {r.items.map((i) => (
            <div className="between" key={i.skuSnapshot + i.sellingUnitCodeSnapshot}>
              {i.skuSnapshot}
              <b>
                {i.requestedQuantity} {i.sellingUnitCodeSnapshot}
              </b>
            </div>
          ))}
          <p>{r.customerNotes}</p>
        </article>
      ))}
    </section>
  );
}
