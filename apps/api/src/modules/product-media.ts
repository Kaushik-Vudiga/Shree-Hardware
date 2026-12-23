import { Controller, Req, Param, Body, Put, ConflictException } from '@nestjs/common';
import { gallery, id, asset, type ProductPhoto } from '@shree/contracts';
import { Database } from '../database.js';
import { audit, member, type Context } from '../common.js';

// Only bundled illustrations are accepted. No remote upload or client-supplied URL.
interface ProductMediaSource {
  resolve(productId: string, view: ProductPhoto['view']): { storageKey: string; imageUrl: string };
}
const placeholders: ProductMediaSource = {
  resolve: (productId, view) => ({
    storageKey: 'placeholder/' + productId + '/' + view,
    imageUrl: '/placeholders/' + view + '.svg',
  }),
};
export function localPhoto(
  productId: string,
  row: {
    id: string;
    storageKey: string;
    imageUrl: string;
    altText: string | null;
    isPrimary: boolean;
  },
): ProductPhoto[] {
  const parsed = asset.safeParse(row.storageKey.split('/').at(-1));
  if (!parsed.success || !row.altText) return [];
  const expected = placeholders.resolve(productId, parsed.data);
  if (expected.storageKey !== row.storageKey || expected.imageUrl !== row.imageUrl) return [];
  return [{ id: row.id, view: parsed.data, alt: row.altText, primary: row.isPrimary }];
}
@Controller('admin/products')
export class ProductMedia {
  constructor(private db: Database) {}
  @Put(':id/images')
  replace(@Req() r: Context, @Param('id') raw: string, @Body() body: unknown) {
    const actor = member(r, 'catalog.manage'),
      productId = id.parse(raw);
    const { expected, images } = gallery.parse(body);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM products WHERE id=${productId}::uuid FOR UPDATE`;
      await tx.product.findUniqueOrThrow({
        where: { id: productId, status: 'ACTIVE' },
        select: { id: true },
      });
      const existing = await tx.productImage.findMany({
        where: { productId },
        orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
        take: 4,
      });
      if (
        existing.length !== expected.length ||
        existing.some((x, i) => x.id !== expected[i] || !localPhoto(productId, x).length)
      )
        throw new ConflictException(
          'Gallery changed or contains provider assets. Refresh before editing.',
        );
      if (existing.length)
        await tx.productImage.deleteMany({ where: { productId, id: { in: expected } } });
      if (images.length)
        await tx.productImage.createMany({
          data: images.map((x, displayOrder) => ({
            productId,
            displayOrder,
            ...placeholders.resolve(productId, x.view),
            altText: x.alt,
            isPrimary: x.primary,
          })),
        });
      await audit(tx, actor.id, 'product.gallery', 'Product', productId);
      return { count: images.length };
    });
  }
}
