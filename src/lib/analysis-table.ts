import { z } from "zod";

export const tableItemSchema = z.object({
  id: z.string(),
  home: z.string(),
  away: z.string(),
  league: z.string(),
  time: z.string(),
  market: z.string(),
  open: z.number(),
  current: z.number(),
});

export type TableItem = z.infer<typeof tableItemSchema>;

/** Tarayıcı hafızasındaki metni güvenle okur; bozuk ya da yinelenen kayıtları atar. */
export function parseStored(raw: string | null): TableItem[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: TableItem[] = [];
  for (const entry of data) {
    const parsed = tableItemSchema.safeParse(entry);
    if (parsed.success && !out.some((x) => x.id === parsed.data.id)) out.push(parsed.data);
  }
  return out;
}

export const hasItem = (items: TableItem[], id: string) => items.some((x) => x.id === id);

export const removeItem = (items: TableItem[], id: string) => items.filter((x) => x.id !== id);

/** Seçim masadaysa çıkarır, değilse sona ekler. */
export const toggleItem = (items: TableItem[], item: TableItem) =>
  hasItem(items, item.id) ? removeItem(items, item.id) : [...items, item];
