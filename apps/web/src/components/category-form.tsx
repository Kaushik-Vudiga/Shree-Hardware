'use client';
import type { ManagedCategory, Category } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
import { useState } from 'react';
export function CategoryForm({ row, parents }: { row?: ManagedCategory; parents: Category[] }) {
  const [version, reset] = useState(0);
  return (
    <details className="panel">
      <summary>
        {row ? row.name + ' · ' + (row.isActive ? 'Published' : 'Archived') : 'Add category'}
      </summary>
      <Form
        key={version}
        label={row ? 'Save category' : 'Create category'}
        run={async (data) => {
          const name = value(data, 'name'),
            parentId = value(data, 'parent');
          if (row)
            await send(
              'admin/categories/' + row.id,
              {
                name,
                parentId: parentId || null,
                isActive: data.has('active'),
                revision: row.updatedAt,
              },
              'PATCH',
            );
          else {
            await send('admin/categories', {
              name,
              slug: value(data, 'slug'),
              parentId: parentId || undefined,
            });
            reset(version + 1);
          }
        }}
      >
        <Field label="Category name" name="name" maxLength={100} defaultValue={row?.name} />
        {row ? (
          <p>URL slug · {row.slug}</p>
        ) : (
          <Field label="URL slug" name="slug" pattern="[a-z0-9]+(\-[a-z0-9]+)*" />
        )}
        <label>
          Parent category
          <select name="parent" defaultValue={row?.parentId ?? ''}>
            <option value="">Top level</option>
            {row?.parentId && !parents.some((p) => p.id === row.parentId) && (
              <option value={row.parentId}>Existing parent</option>
            )}
            {parents
              .filter((p) => p.id !== row?.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.slug})
                </option>
              ))}
          </select>
        </label>
        {row && (
          <label>
            <input name="active" type="checkbox" defaultChecked={row.isActive} />
            Published
          </label>
        )}
      </Form>
    </details>
  );
}
