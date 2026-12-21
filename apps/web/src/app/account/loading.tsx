import { Skeleton } from '@shree/ui';
export default function Loading() {
  return (
    <div className="auth stack" role="status" aria-label="Loading account">
      <Skeleton variant="heading" />
      <Skeleton variant="line" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}
