import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading quotations">
      <Skeleton variant="heading" />
      <Skeleton variant="panel" />
      <Skeleton variant="row" />
    </div>
  );
}
