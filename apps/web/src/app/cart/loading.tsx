import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="split" role="status" aria-label="Loading cart">
      <div className="stack">
        <Skeleton variant="heading" />
        <Skeleton variant="row" />
        <Skeleton variant="row" />
      </div>
      <Skeleton variant="panel" />
    </div>
  );
}
