import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading account">
      <Skeleton variant="line" />
      <Skeleton variant="panel" />
      <div className="account-grid">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} variant="panel" />
        ))}
      </div>
    </div>
  );
}
