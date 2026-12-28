/** Groups items under their optional heading. Unheaded items come first; headings keep the order they first appear in. */
export function groupBySection<T extends { section: string | null }>(items: T[]): { name: string | null; items: T[] }[] {
  const groups = new Map<string | null, T[]>([[null, []]]);
  for (const item of items) {
    const key = item.section || null;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].filter(([, list]) => list.length > 0).map(([name, list]) => ({ name, items: list }));
}
