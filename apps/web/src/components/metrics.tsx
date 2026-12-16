import { IndianRupee, ClipboardList, CircleCheck, ReceiptText } from 'lucide-react';
import type { Metrics } from '@shree/contracts';
export function Indicators({ report: m }: { report: Metrics }) {
  return (
    <div className="metrics">
      {[
        { label: 'Paid gross', value: '₹' + m.gross, icon: IndianRupee },
        { label: 'All orders', value: m.orders, icon: ClipboardList },
        { label: 'Paid orders', value: m.count, icon: CircleCheck },
        { label: 'Average paid order', value: '₹' + m.average, icon: ReceiptText },
      ].map(({ label, value, icon: Icon }) => (
        <article className="panel" key={label}>
          <div className="row">
            <Icon className="gold" size={18} aria-hidden="true" />
            <small>{label}</small>
          </div>
          <strong>{value}</strong>
        </article>
      ))}
    </div>
  );
}
export function SalesChart({ report: m }: { report: Metrics }) {
  const peak = Math.max(...m.days.map((d) => Number(d.gross)));
  return (
    <section className="panel stack">
      <div className="between">
        <h2>Daily paid gross</h2>
        <span className="gold">{m.cancelled} cancelled orders</span>
      </div>
      {peak > 0 ? (
        <figure aria-label="Gross order value by day in rupees. Daily values are in the table below.">
          <figcaption>Peak ₹{m.days.find((d) => Number(d.gross) === peak)?.gross}</figcaption>
          <div aria-hidden="true" className="bars">
            {m.days.map((d) => (
              <div
                key={d.date}
                style={{ height: (Number(d.gross) * 100) / peak + '%' }}
                title={d.date + ' · ₹' + d.gross}
              />
            ))}
          </div>
          <div className="between">
            <small>{m.from}</small>
            <small>{m.to}</small>
          </div>
        </figure>
      ) : (
        <p>No paid orders in this period.</p>
      )}
      <div className="data-grid" role="region" aria-label="Daily order data" tabIndex={0}>
        <table>
          <caption>Order creation date in India</caption>
          <thead>
            <tr>
              {['Date', 'Orders', 'Paid', 'Cancelled', 'Paid gross'].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {m.days
              .slice()
              .reverse()
              .map((d) => (
                <tr key={d.date}>
                  <th scope="row">{d.date}</th>
                  <td>{d.orders}</td>
                  <td>{d.paid}</td>
                  <td>{d.cancelled}</td>
                  <td>₹{d.gross}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
