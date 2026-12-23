import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading orders">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <Skeleton variant="row" />
      <div className="columns">
        <div className="stack">
          <Skeleton variant="panel" />
          <Skeleton variant="panel" />
        </div>
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
