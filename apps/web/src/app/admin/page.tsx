import { redirect } from 'next/navigation';
import { me } from '../../lib/server';
export default async function Admin() {
  const u = await me();
  if (u?.permissions.includes('catalog.manage')) redirect('/admin/products');
  if (u?.permissions.includes('inventory.read')) redirect('/admin/inventory');
  return <h1>Admin workspace</h1>;
}
