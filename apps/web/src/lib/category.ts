import type { Category } from '@shree/contracts';

/**
 * GET /api/v1/categories currently returns up to 100 active rows ordered by
 * displayOrder ASC, name ASC, with { id, name, slug, parentId }.
 * This constant reflects the documented backend cap so the UI never hides it.
 */
export const CATEGORY_API_LIMIT = 100;

export type CategoryNode = Category & {
  parentId?: string | null;
};

export type CategoryTreeEntry = {
  node: CategoryNode;
  children: CategoryNode[];
};

export function rootCategories(categories: CategoryNode[]): CategoryNode[] {
  const ids = new Set(categories.map((c) => c.id));
  return categories.filter((c) => !c.parentId || !ids.has(c.parentId));
}

export function buildCategoryTree(categories: CategoryNode[]): CategoryTreeEntry[] {
  const ids = new Set(categories.map((c) => c.id));
  const byParent = new Map<string, CategoryNode[]>();
  const roots: CategoryNode[] = [];
  for (const c of categories) {
    if (c.parentId && ids.has(c.parentId)) {
      const list = byParent.get(c.parentId) ?? [];
      list.push(c);
      byParent.set(c.parentId, list);
    } else {
      roots.push(c);
    }
  }
  return roots.map((node) => ({
    node,
    children: byParent.get(node.id) ?? [],
  }));
}

export function childCategories(categories: CategoryNode[], parentId: string): CategoryNode[] {
  return categories.filter((c) => c.parentId === parentId);
}
