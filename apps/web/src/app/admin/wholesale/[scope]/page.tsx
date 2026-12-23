import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Alert, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import {
  accountSearch,
  applicationSearch,
  id,
  wholesaleScope,
  type PageSlice,
  type WholesaleDetail,
  type WholesaleRow,
} from '@shree/contracts';
import { Decision } from '../../../../components/customer';
import { ReviewProof } from '../../../../components/proofs';
import { get, me } from '../../../../lib/server';

export default async function Directory({
  params,
  searchParams,
}: {
  params: Promise<{ scope: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('wholesale.read')) return <h1>Wholesale access required</h1>;
  const scope = wholesaleScope.safeParse((await params).scope);
  if (!scope.success) notFound();
  const accounts = scope.data === 'accounts';
  const url = 'admin/wholesale/' + scope.data;
  const { record, ...filters } = await searchParams;
  const schema = accounts ? accountSearch : applicationSearch;
  const parsed = schema.safeParse(filters);
  if (!parsed.success || (record && !id.safeParse(record).success)) {
    return (
      <section className="stack">
        <Breadcrumbs
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'Wholesale', href: '/admin/wholesale' },
            { label: accounts ? 'Accounts' : 'Applications' },
          ]}
        />
        <h1>Wholesale {scope.data}</h1>
        <Alert tone="error" title="Invalid directory filters">
          Check your search query, status, record ID, and page.
        </Alert>
        <div>
          <Link className="outline" href={'/' + url}>
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { q, page, status } = parsed.data;
  const path = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });
  const decision = user.permissions.includes('wholesale.approve');
  const [list, item] = await Promise.all([
    get<PageSlice<WholesaleRow>>(url + path(page)),
    record ? get<WholesaleDetail>(url + '/' + record) : undefined,
  ]);
  const filtered = Boolean(q || status !== 'ALL');

  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Wholesale', href: '/admin/wholesale' },
          { label: accounts ? 'Accounts' : 'Applications' },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Wholesale {scope.data}</h1>
          <small className="summary-muted">
            {accounts
              ? 'Manage active and suspended wholesale buyer accounts.'
              : 'Review submitted wholesale applications and decision history.'}
          </small>
        </div>
        <nav className="admin-tabs" aria-label="Wholesale directories">
          <Link
            className={!accounts ? 'action' : 'outline'}
            aria-current={!accounts ? 'page' : undefined}
            href="/admin/wholesale/applications"
          >
            Applications
          </Link>
          <Link
            className={accounts ? 'action' : 'outline'}
            aria-current={accounts ? 'page' : undefined}
            href="/admin/wholesale/accounts"
          >
            Wholesale accounts
          </Link>
        </nav>
      </div>

      <Alert tone="warning">Local testing only. Use synthetic records and documents.</Alert>

      <form
        key={scope.data + '|' + q + '|' + status + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Business or city
          <input name="q" type="search" defaultValue={q} maxLength={80} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={status}>
            {schema.shape.status.unwrap().options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Filter records
          </button>
          {filtered && (
            <Link className="outline" href={'/' + url}>
              Reset
            </Link>
          )}
        </div>
      </form>

      {item && (
        <article className="panel admin-record-card">
          <div className="between">
            <h2>{item.businessName}</h2>
            <Link className="outline" href={path(page)}>
              Close details
            </Link>
          </div>
          <div className="admin-status-bar">
            <StatusPill status={item.status} label={'Application · ' + item.status} />
            {item.account && (
              <StatusPill status={item.account.status} label={'Account · ' + item.account.status} />
            )}
            <StatusPill status={item.applicant.status} label={'User · ' + item.applicant.status} />
          </div>
          <dl className="admin-dl">
            <div>
              <dt>Location &amp; type</dt>
              <dd>
                {item.city} · {item.businessType.replaceAll('_', ' ')}
              </dd>
            </div>
            <div>
              <dt>Timeline</dt>
              <dd>
                Submitted {item.submittedAt.slice(0, 10)}
                {item.reviewedAt && ' · Reviewed ' + item.reviewedAt.slice(0, 10)}
              </dd>
            </div>
          </dl>
          {item.account && (
            <strong>
              Account {item.account.status} · Approved {item.account.approvedAt.slice(0, 10)}
              {item.account.suspendedAt && ' · Suspended ' + item.account.suspendedAt.slice(0, 10)}
            </strong>
          )}
          {item.reviewNotes && (
            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              Review notes · {item.reviewNotes}
            </p>
          )}
          {item.status === 'SUBMITTED' &&
            item.documents.map((d) => <ReviewProof key={d.id} doc={d.id} />)}
          {decision &&
            (accounts
              ? ['ACTIVE', 'SUSPENDED'].includes(item.account?.status ?? '')
              : item.status === 'SUBMITTED') && (
              <Decision key={item.id + item.account?.updatedAt} application={item} />
            )}
          {item.applicant.orders && item.applicant.orders.length > 0 && (
            <div className="admin-lines" aria-label="Related orders">
              {item.applicant.orders.map((o) => (
                <Link
                  className="gold"
                  key={o.orderNumber}
                  href={'/admin/orders?q=' + encodeURIComponent(o.orderNumber)}
                >
                  {o.orderNumber} · {o.status}
                </Link>
              ))}
            </div>
          )}
          {item.applicant.quotationRequests && item.applicant.quotationRequests.length > 0 && (
            <div className="admin-lines" aria-label="Related quotation requests">
              {item.applicant.quotationRequests.map((o) => (
                <Link
                  className="gold"
                  key={o.requestNumber}
                  href={'/admin/quotations?q=' + encodeURIComponent(o.requestNumber)}
                >
                  {o.requestNumber} · {o.status}
                </Link>
              ))}
            </div>
          )}
          {item.history && (
            <details>
              <summary>Recent decisions</summary>
              <div className="admin-lines">
                {item.history.map((h, i) => (
                  <div key={i}>
                    <span>{h.action}</span>
                    <small className="summary-muted">{h.createdAt.slice(0, 10)}</small>
                  </div>
                ))}
              </div>
            </details>
          )}
        </article>
      )}

      {!list.items.length ? (
        <EmptyState
          title={'No matching ' + scope.data + '.'}
          description={
            filtered ? 'Try another search term or reset filters.' : 'No records found.'
          }
          action={
            filtered ? (
              <Link className="outline" href={'/' + url}>
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        list.items.map((a) => (
          <Link
            prefetch={false}
            className="panel between"
            key={a.id}
            href={path(page) + '&record=' + a.id}
          >
            <strong>
              {a.businessName} · {accounts ? a.account?.status : a.status}
            </strong>
            <span className="admin-record-meta">
              <span>{a.city}</span>
              <span>·</span>
              <span>{a.submittedAt.slice(0, 10)}</span>
            </span>
          </Link>
        ))
      )}

      <Pagination
        page={page}
        more={list.more && page < 10000}
        prevHref={page > 1 ? path(page - 1) : undefined}
        nextHref={list.more && page < 10000 ? path(page + 1) : undefined}
        label={'Wholesale ' + scope.data + ' pages'}
      />
    </section>
  );
}
