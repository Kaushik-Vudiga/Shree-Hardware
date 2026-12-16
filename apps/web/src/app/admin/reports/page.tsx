import { me, get } from '../../../lib/server';
export default async function Reports() {
  if (!(await me())?.permissions.includes('reports.read')) return <h1>Report access required</h1>;
  const metrics = await get<{ count: number; gross: string }>('admin/reports');
  return (
    <section className="stack">
      <h1>Paid orders</h1>
      <p>
        All non-cancelled INR orders currently marked paid. The total includes tax and delivery.
        Partially and fully refunded orders are excluded.
      </p>
      <div className="columns">
        <article className="panel">
          <small>Orders</small>
          <h2>{metrics.count}</h2>
        </article>
        <article className="panel">
          <small>Gross order value</small>
          <h2>₹{metrics.gross}</h2>
        </article>
      </div>
    </section>
  );
}
