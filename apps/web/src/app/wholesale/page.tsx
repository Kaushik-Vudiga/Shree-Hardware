import Link from 'next/link';
export default function Wholesale() {
  return (
    <section className="auth panel stack">
      <h1>Wholesale accounts</h1>
      <p>Quantity pricing requires approval. Document requirements are awaiting confirmation.</p>
      <Link className="gold" href="/account">
        Go to account
      </Link>
    </section>
  );
}
