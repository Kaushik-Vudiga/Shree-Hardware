import { Browse } from '../../components/catalogue';
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <Browse query={await searchParams} />;
}
