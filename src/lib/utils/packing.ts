import type { PackingItem } from "@/lib/types/database";

/** Đồ chung: một người đánh dấu là xong. Đồ cá nhân: chỉ tính dấu của chính mình. */
export function isPacked(item: PackingItem, userId: string): boolean {
  return item.kind === "shared" ? item.checked_by.length > 0 : item.checked_by.includes(userId);
}

/** Những món một người phải lo: đồ cá nhân và đồ chung được giao cho họ. */
export function itemsFor(items: PackingItem[], userId: string): PackingItem[] {
  return items.filter((i) => i.kind === "each" || i.assignee_id === userId);
}

export function packingFor(items: PackingItem[], userId: string) {
  const mine = itemsFor(items, userId);
  const packed = mine.filter((i) => isPacked(i, userId)).length;
  return { total: mine.length, packed, left: mine.length - packed };
}
