import { routeSearch } from '../../../components/workspace-search';
import { me } from '../../../lib/server';
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const { scope, term } = await searchParams;
  return routeSearch((await me())?.permissions ?? [], scope, term);
}
