import { expect, test } from "vitest";
import { groupBySection } from "./sections";

test("unheaded links come first and headings keep first-seen order", () => {
  const link = (id: number, section: string | null) => ({ id, section });
  const groups = groupBySection([link(1, "Groups"), link(2, null), link(3, "Music"), link(4, "Groups")]);
  expect(groups.map((g) => [g.name, g.items.map((l) => l.id)])).toEqual([[null, [2]], ["Groups", [1, 4]], ["Music", [3]]]);
});

test("no links gives no groups", () => expect(groupBySection([])).toEqual([]));
