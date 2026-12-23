// All extra rows and statistics belong to one rolled-back transaction on the copy.
export async function plans(client) {
  await client.query('BEGIN');
  try {
    await client.query(`
 set local role shree_migrator;
 insert into products(id,name,slug,status,published_at,updated_at)
 select gen_random_uuid(),'Drill bolt '||n,'probe-bolt-'||n,'ACTIVE',now(),now() from generate_series(1,3000)n;
 insert into product_variants(id,product_id,sku,base_uom_id,tax_category_id,updated_at)
 select gen_random_uuid(),id,slug,(select id from units_of_measure limit 1),(select tax_category_id from product_variants limit 1),now()
 from products where slug like 'probe-bolt-%';
 insert into product_categories(product_id,category_id)
 select id,(select id from categories limit 1) from products where slug like 'probe-bolt-%' limit 300;
 analyze products; analyze product_variants; analyze product_categories;
 reset role;
 set local role shree_test;
 `);
    const results = {};
    for (const [name, query] of Object.entries({
      catalogue:
        "select id from products where status='ACTIVE' order by created_at desc,id limit 12",
      category:
        "select p.id from products p join product_categories c on c.product_id=p.id where c.category_id=(select id from categories limit 1) and p.status='ACTIVE' order by p.created_at desc,p.id limit 12",
      text: "select id from products where status='ACTIVE' and name ilike '%bolt 201%' order by created_at desc limit 12",
      sku: "select product_id from product_variants where sku ilike '%bolt-201%' order by id limit 12",
      customers:
        "select u.id from users u join customer_profiles c on c.user_id=u.id where not exists (select from user_roles r join roles s on s.id=r.role_id where r.user_id=u.id and (s.name='ADMIN' or exists(select from role_permissions rp where rp.role_id=s.id))) order by u.created_at desc,u.id desc limit 21",
      orders: 'select id from orders order by created_at desc,id desc limit 21',
      history:
        'select id from orders where customer_id=(select customer_id from orders limit 1) order by created_at desc,id desc limit 21',
      movements: 'select id from inventory_transactions order by created_at desc,id desc limit 21',
      review:
        "select w.id from webhook_events w left join payment_attempts p on p.provider_order_id=w.payload#>>'{payment,order_id}' where w.processing_status='FAILED' order by received_at desc limit 21",
      applications:
        'select id from wholesale_applications order by created_at desc,id desc limit 21',
      quotes: 'select id from quotations order by created_at desc,id desc limit 21',
      reports:
        "select status,count(*),sum(grand_total) from orders where created_at>now()-interval '30 days' group by status",
      coupons: 'select coupon_id,count(*) from coupon_redemptions group by coupon_id',
      notifications:
        "select id from notification_outbox where status='PENDING' and available_at<=now() order by available_at limit 50",
      expiry:
        "select id from stock_reservations where status='ACTIVE' and expires_at<=now() order by expires_at,id limit 50",
    })) {
      const data = (await client.query('explain (analyze, buffers, format json) ' + query)).rows[0][
        'QUERY PLAN'
      ][0];
      const nodes = (p) => [p['Node Type'], ...(p.Plans || []).flatMap(nodes)];
      results[name] = [
        data['Execution Time'],
        data.Plan['Actual Rows'],
        ...new Set(nodes(data.Plan)),
      ].join(' ');
    }
    console.log('Elapsed ms, result rows and plan nodes', results);
  } finally {
    await client.query('ROLLBACK');
  }
}
