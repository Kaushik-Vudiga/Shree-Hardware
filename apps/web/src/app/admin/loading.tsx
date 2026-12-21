import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading admin workspace">
      <Skeleton variant="heading" />
      <div className="metrics">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} variant="metric" />
        ))}
      </div>
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}
