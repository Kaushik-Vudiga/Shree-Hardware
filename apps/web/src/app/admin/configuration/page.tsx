import Link from 'next/link';
import { draftQuery, topics, type PageSlice, type ProposalRow } from '@shree/contracts';
import { me, get } from '../../../lib/server';
import { Draft, Review } from './proposal';
export default async function Configuration({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const actor = await me();
  if (!actor?.permissions.some((p) => ['configuration.draft', 'configuration.review'].includes(p)))
    return <h1>Configuration access required</h1>;
  const params = await searchParams;
  const parsed = draftQuery.safeParse({
    topic: 'SELLER',
    ...params,
    ...(params.code === '' ? { code: undefined } : {}),
  });
  if (!parsed.success) return <Link href="/admin/configuration">Clear invalid filters</Link>;
  const { topic, code, page } = parsed.data;
  const url = (n: number) =>
    '?' + new URLSearchParams({ topic, ...(code ? { code } : {}), page: String(n) });
  const { items, more } = await get<PageSlice<ProposalRow>>('admin/configuration' + url(page));
  const current = code && page === 1 ? items[0] : undefined;
  return (
    <section className="stack">
      <h1>Configuration proposals</h1>
      <p className="panel">
        Inactive drafts only. Endorsement records a review and cannot change checkout, prices,
        policy pages or invoices. Use synthetic values only. Never enter credentials.
      </p>
      <form className="filters" key={topic + code}>
        <label>
          Topic
          <select name="topic" defaultValue={topic}>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Proposal code
          <input
            name="code"
            defaultValue={code}
            pattern="[A-Za-z0-9_\-]+"
            maxLength={40}
            placeholder="Leave blank to browse"
          />
        </label>
        <button className="action">Open history</button>
      </form>
      <p>
        Use the same code for revisions. Use a new code for a different rule, SKU or delivery area.
      </p>
      {code && page === 1 && actor.permissions.includes('configuration.draft') && (
        <Draft
          key={topic + code + (current?.version ?? 0)}
          topic={topic}
          code={code}
          prior={current}
        />
      )}
      <h2>{topic} history</h2>
      {!items.length && <p>No proposals found.</p>}
      {items.map((row) => (
        <article key={row.id} className="panel stack">
          <Link className="gold" href={'?topic=' + topic + '&code=' + row.code} prefetch={false}>
            {row.code} · Version {row.version}
          </Link>
          <p>
            {row.review?.decision ?? 'DRAFT'} · Inactive ·{' '}
            {row.mine ? 'Your proposal' : 'Staff proposal'}
          </p>
          <small>
            Proposed from {row.validFrom.slice(0, 10)} until{' '}
            {row.validUntil?.slice(0, 10) ?? 'open end'} · IST
          </small>
          <dl className="stack">
            {Object.entries(row.body).map(([name, v]) => (
              <div key={name} className="between">
                <dt>{name.replace(/[A-Z]/g, ' $&')}</dt>
                <dd>{v || 'Unspecified'}</dd>
              </div>
            ))}
          </dl>
          {row.review && (
            <p>
              Review · {row.review.createdAt.slice(0, 10)} · {row.review.note}
            </p>
          )}
          {current?.id === row.id &&
            !row.review &&
            !row.mine &&
            actor.permissions.includes('configuration.review') && <Review id={row.id} />}
        </article>
      ))}
      <nav className="between" aria-label="Proposal pages">
        {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={url(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
