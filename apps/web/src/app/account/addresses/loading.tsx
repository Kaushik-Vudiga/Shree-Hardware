import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading saved addresses">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <div className="account-address-grid">
        <Skeleton variant="panel" />
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
