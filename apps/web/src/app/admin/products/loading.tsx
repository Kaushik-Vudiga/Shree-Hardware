import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading products">
      <Skeleton variant="heading" />
      <Skeleton variant="panel" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}
