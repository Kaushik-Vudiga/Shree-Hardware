import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading quotation composer">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <div className="columns">
        <Skeleton variant="panel" />
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
