import Link from 'next/link';
export default function Support() {
  return (
    <section className="stack">
      <h1>How can we help?</h1>
      <div className="columns">
        <section className="panel stack">
          <h2>Orders and returns</h2>
          <p>
            Open an order to track delivery, review payment status or check an existing return. If a
            payment needs verification, avoid paying again.
          </p>
          <Link className="action" href="/account/orders">
            Find an order
          </Link>
          <Link className="outline" href="/policies">
            View store policies
          </Link>
        </section>
        <section className="panel stack">
          <h2>Account and trade</h2>
          <Link className="outline" href="/account/addresses">
            Manage saved addresses
          </Link>
          <Link className="outline" href="/wholesale">
            Check wholesale access
          </Link>
          <Link className="outline" href="/wholesale/quotations">
            Review quotations
          </Link>
        </section>
      </div>
      <section className="panel stack">
        <h2>Contact the store</h2>
        <p>
          Direct support is unavailable in this development store. Never share passwords, payment
          codes or identity documents.
        </p>
      </section>
    </section>
  );
}
