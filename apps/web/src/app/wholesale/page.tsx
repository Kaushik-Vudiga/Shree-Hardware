import Link from 'next/link';
import { ArrowRight, FilePlus2, FileText, ShoppingBag, ShoppingCart } from 'lucide-react';
import { Alert, Badge, Breadcrumbs, EmptyState, StatusPill } from '@shree/ui';
import type { Application, Address, Basket, RFQ } from '@shree/contracts';
import { get, me } from '../../lib/server';
import { ApplicationForm, QuoteRequest } from '../../components/customer';
import { ProofUpload } from '../../components/proofs';
import { Requests } from '../../components/requests';

const RFQ_LIST_CAP = 40;

export default async function Wholesale() {
  const user = await me();

  let application: Application | null = null;
  let appFailed = false;
  if (user) {
    try {
      application = await get<Application | null>('wholesale');
    } catch {
      appFailed = true;
    }
  }

  const accountStatus = application?.account?.status;
  const active = accountStatus === 'ACTIVE';
  const suspended = accountStatus === 'SUSPENDED';
  const canApply = !!user && !appFailed && !active && !suspended && (!application || application.status === 'REJECTED');
  const needsAddresses = !!user && !appFailed && (active || canApply);

  const [addressesResult, basketResult, rfqsResult] = await Promise.allSettled([
    needsAddresses ? get<Address[]>('addresses') : Promise.resolve(null),
    active ? get<Basket>('cart') : Promise.resolve(null),
    active ? get<RFQ[]>('rfqs') : Promise.resolve(null),
  ]);

  const addresses = addressesResult.status === 'fulfilled' ? addressesResult.value : null;
  const basket = basketResult.status === 'fulfilled' ? basketResult.value : null;
  const rfqs = rfqsResult.status === 'fulfilled' ? rfqsResult.value : null;

  const displayStatus = application?.account?.status ?? application?.status ?? null;
  const when = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Wholesale' }]} />

      <div className="between heading account-heading">
        <div>
          <h1>Wholesale accounts</h1>
          <small className="summary-note">
            Approved accounts can view authorized quantity pricing tiers on product pages and submit
            RFQs for local delivery.
          </small>
        </div>
        {active && (
          <Link className="action row" href="/wholesale/quotations/new">
            <FilePlus2 size={18} aria-hidden />
            <span>Build custom request</span>
          </Link>
        )}
      </div>

      {!user && (
        <EmptyState
          title="Sign in to apply for a wholesale account"
          description="Quantity pricing and RFQ submission require an approved wholesale account. This local workflow accepts synthetic test details only."
          action={
            <div className="row">
              <Link href="/login" className="action">
                Sign in to apply
              </Link>
              <Link href="/search" className="outline">
                Browse products
              </Link>
            </div>
          }
        />
      )}

      {user && appFailed && (
        <Alert tone="error" title="Wholesale status unavailable">
          Unable to load your wholesale account status right now. Please try again later.
        </Alert>
      )}

      {user && !appFailed && (
        <div className={active ? 'columns wholesale-layout' : 'stack'}>
          <section className="panel stack" aria-label="Wholesale account status">
            {application && displayStatus && (
              <div className="stack">
                <div className="between wholesale-app-head">
                  <div className="stack-tight">
                    <h2>{application.businessName}</h2>
                    <small className="summary-note">
                      {application.businessType.replaceAll('_', ' ')} · {application.city}
                    </small>
                  </div>
                  <StatusPill status={displayStatus} />
                </div>
                <p className="wholesale-status-line">
                  Account status · {displayStatus}
                </p>
                {application.account && (
                  <dl className="summary-list">
                    <div className="summary-row">
                      <dt>Approved</dt>
                      <dd className="summary-amount">{when(application.account.approvedAt)}</dd>
                    </div>
                    {application.account.suspendedAt && (
                      <div className="summary-row">
                        <dt>Suspended</dt>
                        <dd className="summary-amount">{when(application.account.suspendedAt)}</dd>
                      </div>
                    )}
                  </dl>
                )}
              </div>
            )}

            {!application && (
              <Alert tone="info" title="Not yet applied">
                Quantity pricing requires independent staff approval. This local workflow accepts
                synthetic test details only. Never upload real business documents.
              </Alert>
            )}

            {application?.status === 'SUBMITTED' && !application.account && (
              <Alert tone="warning" title="Application pending review">
                Your application has been submitted and is awaiting staff review. Wholesale pricing
                and RFQs remain unavailable until approval is confirmed.
              </Alert>
            )}

            {application?.status === 'UNDER_REVIEW' && !application.account && (
              <Alert tone="warning" title="Application under review">
                Staff are reviewing your application. Wholesale pricing and RFQs remain unavailable
                until approval is confirmed.
              </Alert>
            )}

            {application?.status === 'REJECTED' && !application.account && (
              <Alert tone="error" title="Application rejected">
                Your previous application was rejected. Review your saved test details or submit a
                new application below.
              </Alert>
            )}

            {application?.status === 'WITHDRAWN' && !application.account && (
              <Alert tone="info" title="Application withdrawn">
                Your previous application was withdrawn and is no longer active.
              </Alert>
            )}

            {suspended && (
              <Alert tone="error" title="Account suspended">
                Your wholesale account is currently suspended. Authorized quantity pricing and new
                RFQ submissions are unavailable until staff reinstate the account.
              </Alert>
            )}

            {active && (
              <Alert tone="success" title="Wholesale access active">
                View your authorized quantity pricing tiers directly on each product page. RFQs do
                not place an order or reserve stock.
              </Alert>
            )}

            {application && <ProofUpload app={application} />}

            {active && (
              <div className="wholesale-actions-grid">
                <Link className="outline row wholesale-action-link" href="/wholesale/quotations">
                  <FileText size={18} aria-hidden className="gold" />
                  <span>My quotations</span>
                  <ArrowRight size={16} aria-hidden className="account-card-arrow" />
                </Link>
                <Link className="outline row wholesale-action-link" href="/search">
                  <ShoppingBag size={18} aria-hidden className="gold" />
                  <span>Browse products</span>
                  <ArrowRight size={16} aria-hidden className="account-card-arrow" />
                </Link>
                <Link className="outline row wholesale-action-link" href="/cart">
                  <ShoppingCart size={18} aria-hidden className="gold" />
                  <span>Review cart</span>
                  <ArrowRight size={16} aria-hidden className="account-card-arrow" />
                </Link>
              </div>
            )}

            {canApply &&
              (addressesResult.status === 'rejected' ? (
                <Alert tone="error" title="Addresses unavailable">
                  Unable to load saved addresses required for your wholesale application.
                </Alert>
              ) : addresses && addresses.length > 0 ? (
                <ApplicationForm addresses={addresses} />
              ) : (
                <div className="stack">
                  <small className="summary-note">
                    Save a business address first to submit a wholesale application.
                  </small>
                  <Link className="action" href="/account/addresses">
                    Add a business address
                  </Link>
                </div>
              ))}

            {active && (
              <div className="wholesale-cart-rfq">
                <div className="between">
                  <h2>Request quote from cart</h2>
                  {basket && (
                    <Badge tone="neutral">
                      {basket.lines.length} {basket.lines.length === 1 ? 'line' : 'lines'}
                    </Badge>
                  )}
                </div>
                {basketResult.status === 'rejected' ? (
                  <Alert tone="error" title="Cart unavailable">
                    Unable to load your cart right now. You can still build a custom request.
                  </Alert>
                ) : basket && basket.lines.length > 0 ? (
                  addressesResult.status === 'rejected' ? (
                    <Alert tone="error" title="Addresses unavailable">
                      Unable to load delivery addresses right now.
                    </Alert>
                  ) : addresses && addresses.length > 0 ? (
                    <QuoteRequest basket={basket} addresses={addresses} />
                  ) : (
                    <Link className="outline" href="/account/addresses">
                      Add delivery address
                    </Link>
                  )
                ) : (
                  <div className="stack">
                    <small className="summary-note">
                      Your cart is empty. Browse products or use the custom RFQ builder to search
                      for selling units directly.
                    </small>
                    <Link className="outline" href="/search">
                      Explore products
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>

          {active && (
            <div className="stack">
              {rfqsResult.status === 'rejected' || !rfqs ? (
                <Alert tone="error" title="Quotation requests unavailable">
                  Unable to load your quotation requests right now.
                </Alert>
              ) : (
                <>
                  <Requests items={rfqs} showEmptyAction={false} />
                  {rfqs.length >= RFQ_LIST_CAP && (
                    <Alert tone="info">
                      Showing your latest {RFQ_LIST_CAP} requests. Open{' '}
                      <Link href="/wholesale/quotations" className="gold">
                        My quotations
                      </Link>{' '}
                      to search and paginate older requests.
                    </Alert>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
