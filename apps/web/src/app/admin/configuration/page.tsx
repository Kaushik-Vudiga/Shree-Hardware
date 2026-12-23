import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { draftQuery, topics, type PageSlice, type ProposalRow } from '@shree/contracts';
import { get, me } from '../../../lib/server';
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
  if (!parsed.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Configuration' }]} />
        <h1>Configuration proposals</h1>
        <Alert tone="error" title="Invalid configuration filters">
          Check your topic, proposal code, and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/configuration">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { topic, code, page } = parsed.data;
  const url = (n: number) =>
    '?' + new URLSearchParams({ topic, ...(code ? { code } : {}), page: String(n) });
  const { items, more } = await get<PageSlice<ProposalRow>>('admin/configuration' + url(page));
  const current = code && page === 1 ? items[0] : undefined;

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Configuration' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Configuration proposals</h1>
          <small className="summary-muted">
            Use the same code for revisions. Use a new code for a different rule, SKU or delivery
            area.
          </small>
        </div>
      </div>

      <Alert tone="warning" title="Inactive drafts only">
        Endorsement records a review and cannot change checkout, prices, policy pages or invoices.
        Use synthetic values only. Never enter credentials.
      </Alert>

      <form className="panel filters admin-filters" key={topic + (code ?? '') + '|' + page}>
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
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Open history
          </button>
          {code && (
            <Link className="outline" href={'/admin/configuration?topic=' + topic}>
              Reset
            </Link>
          )}
        </div>
      </form>

      {code && page === 1 && actor.permissions.includes('configuration.draft') && (
        <Draft
          key={topic + code + (current?.version ?? 0)}
          topic={topic}
          code={code}
          prior={current}
        />
      )}

      <h2>{topic} history</h2>

      {!items.length ? (
        <EmptyState
          title="No proposals found"
          description={
            code
              ? 'No saved versions exist for this code yet. Create a draft above if authorized.'
              : 'No proposals recorded for this topic yet.'
          }
        />
      ) : (
        items.map((row) => (
          <article key={row.id} className="panel admin-record-card">
            <div className="between">
              <Link className="gold" href={'?topic=' + topic + '&code=' + row.code} prefetch={false}>
                <strong>
                  {row.code} · Version {row.version}
                </strong>
              </Link>
              <div className="admin-status-bar">
                <StatusPill status={row.review?.decision ?? 'DRAFT'} />
                <Badge tone="neutral">{row.mine ? 'Your proposal' : 'Staff proposal'}</Badge>
              </div>
            </div>
            <p className="summary-muted">
              {row.review?.decision ?? 'DRAFT'} · Inactive · Proposed from{' '}
              {row.validFrom.slice(0, 10)} until {row.validUntil?.slice(0, 10) ?? 'open end'} · IST
            </p>
            <dl className="admin-dl">
              {Object.entries(row.body).map(([name, v]) => (
                <div key={name}>
                  <dt>{name.replace(/[A-Z]/g, ' $&')}</dt>
                  <dd>{v || 'Unspecified'}</dd>
                </div>
              ))}
            </dl>
            {row.review && (
              <p className="summary-muted">
                Review · {row.review.createdAt.slice(0, 10)} · {row.review.note}
              </p>
            )}
            {current?.id === row.id &&
              !row.review &&
              !row.mine &&
              actor.permissions.includes('configuration.review') && <Review id={row.id} />}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={more && page < 10000}
        prevHref={page > 1 ? url(page - 1) : undefined}
        nextHref={more && page < 10000 ? url(page + 1) : undefined}
        label="Proposal pages"
      />
    </section>
  );
}
