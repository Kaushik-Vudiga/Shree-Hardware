import { ProofUpload } from '../../components/proofs';
import Link from 'next/link';
import { get, me } from '../../lib/server';
import { ApplicationForm, QuoteRequest } from '../../components/customer';
import { Requests } from '../../components/requests';
import type { Application, Address, Basket, RFQ } from '@shree/contracts';
export default async function Wholesale() {
  const user = await me();
  const application = user ? await get<Application | null>('wholesale') : null;
  const active = application?.account?.status === 'ACTIVE';
  const addresses =
    user && (active || !application || application.status === 'REJECTED')
      ? await get<Address[]>('addresses')
      : null;
  const basket = active ? await get<Basket>('cart') : null;
  return (
    <div className="columns">
      <section className="panel stack">
        <h1>Wholesale accounts</h1>
        {application && (
          <>
            <h2>{application.businessName}</h2>
            <p>Account status · {application.account?.status ?? application.status}</p>
          </>
        )}
        {!active && (
          <p>
            Quantity pricing requires approval. This local workflow accepts test details only. Never
            upload real documents.
          </p>
        )}
        {application && <ProofUpload app={application} />}
        {active && (
          <>
            <p>
              View your quantity prices on each product. Request a quotation using the items in your
              cart.
            </p>
            <Link className="action" href="/wholesale/quotations/new">
              Build custom request
            </Link>
            <Link className="gold" href="/wholesale/quotations">
              My quotations
            </Link>
            <Link className="gold" href="/cart">
              Review cart
            </Link>
          </>
        )}
        {!user && (
          <Link href="/login" className="action">
            Sign in to apply
          </Link>
        )}
        {!active &&
          addresses &&
          (addresses.length ? (
            <ApplicationForm addresses={addresses} />
          ) : (
            <Link className="action" href="/account/addresses">
              Add a business address
            </Link>
          ))}
        {basket &&
          (basket.lines.length ? (
            addresses?.length ? (
              <QuoteRequest basket={basket} addresses={addresses} />
            ) : (
              <Link href="/account/addresses">Add delivery address</Link>
            )
          ) : (
            <Link className="outline" href="/search">
              Explore products
            </Link>
          ))}
      </section>
      {active && <Requests items={await get<RFQ[]>('rfqs')} />}
    </div>
  );
}
