import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading product details">
      <Skeleton variant="line" />
      <div className="pdp-grid">
        <Skeleton variant="card" />
        <div className="stack">
          <Skeleton variant="heading" />
          <Skeleton variant="line" />
          <Skeleton variant="panel" />
        </div>
      </div>
    </div>
  );
}
