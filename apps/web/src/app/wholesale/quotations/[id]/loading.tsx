import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading quotation details">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <Skeleton variant="panel" />
      <Skeleton variant="panel" />
    </div>
  );
}
