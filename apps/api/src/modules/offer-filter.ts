import { Prisma } from '../generated/prisma/client.js';
import type { Tx } from '../database.js';
import type { StoreFilters } from '@shree/contracts';

// Find one offer per product before paging. A low unit price, a specification
// and sufficient free stock must all describe the same purchasable combination.
export async function matchOffers(tx: Tx, f: StoreFilters, at: Date) {
  const sql = Prisma.sql;
  const terms = [
    sql`p.status='ACTIVE' AND v.status='ACTIVE' AND u.is_active`,
    sql`EXISTS(SELECT FROM product_categories pc JOIN categories c ON c.id=pc.category_id
 WHERE pc.product_id=p.id AND c.is_active ${f.category ? sql`AND c.slug=${f.category}` : Prisma.empty})`,
    sql`EXISTS(SELECT FROM product_variants dv
 JOIN units_of_measure dbu ON dbu.id=dv.base_uom_id AND dbu.is_active
 JOIN variant_sales_units du ON du.variant_id=dv.id AND du.is_default AND du.is_active
 JOIN units_of_measure dsu ON dsu.id=du.selling_uom_id AND dsu.is_active
 WHERE dv.product_id=p.id AND dv.is_default AND dv.status='ACTIVE')`,
  ];
  if (f.collection === 'featured') terms.push(sql`p.is_featured`);
  if (f.q)
    terms.push(
      sql`(strpos(lower(p.name),lower(${f.q}))>0 OR strpos(lower(v.sku),lower(${f.q}))>0)`,
    );
  if (f.brand)
    terms.push(
      sql`EXISTS(SELECT FROM brands b WHERE b.id=p.brand_id AND b.is_active AND lower(b.name)=lower(${f.brand}))`,
    );
  if (f.attribute && f.value)
    terms.push(sql`EXISTS(SELECT FROM variant_attribute_values va
 JOIN attribute_values av ON av.id=va.attribute_value_id JOIN product_attributes a ON a.id=av.attribute_id
 WHERE va.variant_id=v.id AND a.product_id=p.id AND lower(a.name)=lower(${f.attribute}) AND lower(av.value)=lower(${f.value}))`);
  if (f.minPrice) terms.push(sql`price>=${f.minPrice}::numeric`);
  if (f.maxPrice) terms.push(sql`price<=${f.maxPrice}::numeric`);
  if (f.stock)
    terms.push(
      sql`(coalesce(stock.free,0)>=u.minimum_order_quantity*u.base_units_per_selling_unit)=${f.stock === 'available'}`,
    );
  const priceSort =
    f.sort === 'price-asc'
      ? sql`price ASC NULLS LAST,`
      : f.sort === 'price-desc'
        ? sql`price DESC NULLS LAST,`
        : Prisma.empty;
  const ordering = f.sort === 'name' ? sql`name ASC,id` : sql`${priceSort} published_at DESC,id`;
  const results = await tx.$queryRaw<{ id: string | null; unit: string; total: number }[]>(sql`
 WITH hits AS (
 SELECT DISTINCT ON(p.id) p.id,p.name,p.published_at,u.id AS unit,r.price
 FROM products p JOIN product_variants v ON v.product_id=p.id
 JOIN units_of_measure bu ON bu.id=v.base_uom_id AND bu.is_active
 JOIN variant_sales_units u ON u.variant_id=v.id
 JOIN units_of_measure su ON su.id=u.selling_uom_id AND su.is_active
 LEFT JOIN LATERAL (
 SELECT CASE WHEN count(*)=1 AND NOT bool_or(is_tax_inclusive) THEN min(unit_price) END AS price
 FROM retail_prices WHERE cancelled_at IS NULL AND sales_unit_id=u.id AND currency_code='INR' AND valid_from<=${at} AND (valid_to IS NULL OR valid_to>${at})
 ) r ON true
 LEFT JOIN LATERAL (
 SELECT l.on_hand_quantity-l.reserved_quantity AS free FROM inventory_levels l
 JOIN inventory_locations o ON o.id=l.location_id WHERE l.variant_id=v.id AND o.is_active AND o.type='ONLINE_FULFILLMENT' AND o.code='ONLINE_FULFILLMENT'
 ) stock ON true
 WHERE ${Prisma.join(terms, ' AND ')}
 ORDER BY p.id,${priceSort} v.is_default DESC,u.is_default DESC,v.id,u.id
 ), page AS (SELECT * FROM hits ORDER BY ${ordering} LIMIT 12 OFFSET ${(f.page - 1) * 12})
 SELECT page.id,page.unit,totals.total FROM (SELECT count(*)::int total FROM hits) totals
 LEFT JOIN page ON true ORDER BY ${ordering}`);
  return {
    count: results[0].total,
    units: new Map(results.flatMap((r) => (r.id ? [[r.id, r.unit] as const] : []))),
  };
}
