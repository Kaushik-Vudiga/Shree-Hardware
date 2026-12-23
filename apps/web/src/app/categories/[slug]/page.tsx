import { Browse } from '../../../components/catalogue';
import { slug } from '@shree/contracts';
export default async function Category({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  return <Browse category={slug.parse((await params).slug)} query={await searchParams} />;
}
