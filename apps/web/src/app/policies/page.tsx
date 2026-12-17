import Link from 'next/link';
const topics = ['Delivery', 'Cancellation and returns', 'Warranty', 'Privacy', 'Terms of sale'];
export default function Policies() {
  return (
    <section className="stack">
      <h1>Store policies</h1>
      <p>
        This local store is for testing. Commercial terms are awaiting approval. Use synthetic
        details only.
      </p>
      {topics.map((name) => (
        <article className="panel" key={name}>
          <h2>{name}</h2>
          <p>No approved policy has been published.</p>
        </article>
      ))}
      <Link className="outline" href="/support">
        Get help
      </Link>
    </section>
  );
}
