import { demo } from '../../lib/server';
import { Login } from '../../components/access';
export default function Page() {
  return (
    <>
      {demo && (
        <p className="panel">
          Use made-up details and a unique email ending in @example.invalid. Never enter a real
          password or documents.
        </p>
      )}
      <Login register />
    </>
  );
}
