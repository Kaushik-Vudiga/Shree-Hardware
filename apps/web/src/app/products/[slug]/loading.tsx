import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="columns" role="status" aria-label="Loading product details">
      <Skeleton variant="card" />
      <div className="stack">
        <Skeleton variant="heading" />
        <Skeleton variant="line" />
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
