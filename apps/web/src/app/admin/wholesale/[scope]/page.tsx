import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  wholesaleScope,
  accountSearch,
  applicationSearch,
  id,
  type WholesaleRow,
  type WholesaleDetail,
  type PageSlice,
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
  if (!parsed.success || (record && !id.safeParse(record).success))
    return <Link href={'/' + url}>Clear invalid filters</Link>;
  const { q, page, status } = parsed.data;
  const path = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });
  const decision = user.permissions.includes('wholesale.approve');
  const [list, item] = await Promise.all([
    get<PageSlice<WholesaleRow>>(url + path(page)),
    record ? get<WholesaleDetail>(url + '/' + record) : undefined,
  ]);
  return (
    <section className="stack">
      <h1>Wholesale {scope.data}</h1>
      <nav className="row gold">
        <Link href="/admin/wholesale/applications">Applications</Link>
        <Link href="/admin/wholesale/accounts">Wholesale accounts</Link>
      </nav>
      <p>Local testing only. Use synthetic records and documents.</p>
      <form className="filters">
        <label>
          Business or city
          <input name="q" defaultValue={q} maxLength={80} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={status}>
            {schema.shape.status.unwrap().options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="action">Filter records</button>
      </form>
      {item && (
        <article className="panel stack">
          <div className="between">
            <h2>{item.businessName}</h2>
            <Link href={path(page)}>Close details</Link>
          </div>
          <p>
            {item.city} · {item.businessType} · User {item.applicant.status}
          </p>
          <p>
            Application {item.status} · Submitted {item.submittedAt.slice(0, 10)}
            {item.reviewedAt && ' · Reviewed ' + item.reviewedAt.slice(0, 10)}
          </p>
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
          {item.applicant.orders?.map((o) => (
            <Link
              className="gold"
              key={o.orderNumber}
              href={'/admin/orders?q=' + encodeURIComponent(o.orderNumber)}
            >
              {o.orderNumber} · {o.status}
            </Link>
          ))}
          {item.applicant.quotationRequests?.map((o) => (
            <Link
              className="gold"
              key={o.requestNumber}
              href={'/admin/quotations?q=' + encodeURIComponent(o.requestNumber)}
            >
              {o.requestNumber} · {o.status}
            </Link>
          ))}
          {item.history && (
            <details>
              <summary>Recent decisions</summary>
              {item.history.map((h, i) => (
                <p key={i}>
                  {h.createdAt.slice(0, 10)} · {h.action}
                </p>
              ))}
            </details>
          )}
        </article>
      )}
      {!list.items.length && <p>No matching {scope.data}.</p>}
      {list.items.map((a) => (
        <Link
          prefetch={false}
          className="panel between"
          key={a.id}
          href={path(page) + '&record=' + a.id}
        >
          <strong>
            {a.businessName} · {accounts ? a.account?.status : a.status}
          </strong>
          <span>
            {a.city} · {a.submittedAt.slice(0, 10)}
          </span>
        </Link>
      ))}
      <nav className="between">
        {page > 1 && <Link href={path(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {list.more && page < 10000 && <Link href={path(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
