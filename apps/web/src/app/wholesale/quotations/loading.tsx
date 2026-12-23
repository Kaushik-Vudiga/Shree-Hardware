import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading quotations">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <Skeleton variant="row" />
      <Skeleton variant="panel" />
      <Skeleton variant="panel" />
    </div>
  );
}
