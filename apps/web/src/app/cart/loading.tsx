import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading cart">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <div className="split">
        <div className="stack">
          <Skeleton variant="row" />
          <Skeleton variant="row" />
        </div>
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
