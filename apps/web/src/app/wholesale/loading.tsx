import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="columns" role="status" aria-label="Loading wholesale workspace">
      <Skeleton variant="panel" />
      <Skeleton variant="panel" />
    </div>
  );
}
