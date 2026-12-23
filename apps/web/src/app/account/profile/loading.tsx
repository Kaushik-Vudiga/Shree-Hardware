import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Loading profile and security">
      <Skeleton variant="line" />
      <Skeleton variant="heading" />
      <div className="columns">
        <Skeleton variant="panel" />
        <Skeleton variant="panel" />
      </div>
    </div>
  );
}
