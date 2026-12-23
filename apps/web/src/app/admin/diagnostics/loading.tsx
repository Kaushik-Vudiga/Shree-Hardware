import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading worker diagnostics">
      <Skeleton variant="heading" />
      <div className="cards">
        <Skeleton variant="panel" />
        <Skeleton variant="panel" />
      </div>
      <Skeleton variant="panel" />
    </div>
  );
}
