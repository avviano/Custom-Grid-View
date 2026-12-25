// Random pages: every card is there, in the grid, without overlaps, and stays where it is when the grid loads it
import {
  arrangeMasonry,
  arrangeSections,
  condense,
  getMasonrySlots,
  getSlots,
  GridItem,
  Group,
} from '../src/converter/arrange';

let seed = 1;
const random = (n: number): number => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor((seed / 2147483648) * n);
};
const failed: { [name: string]: number } = {};
const check = (name: string, ok: boolean): void => {
  if (!ok) failed[name] = (failed[name] || 0) + 1;
};
const checkItems = (name: string, items: GridItem[], amount: number, columns: number): void => {
  check(`${name} count`, items.length === amount && new Set(items.map(i => i.key)).size === amount);
  check(
    `${name} bounds`,
    items.every(i => i.width >= 1 && i.posX >= 0 && i.posX + i.width <= columns && i.posY >= 0),
  );
  check(
    `${name} overlap`,
    items.every((a, i) =>
      items.every(
        (b, j) =>
          i >= j ||
          a.posX >= b.posX + b.width ||
          b.posX >= a.posX + a.width ||
          a.posY >= b.posY + b.height ||
          b.posY >= a.posY + a.height,
      ),
    ),
  );
  check(`${name} stable`, JSON.stringify(condense(items)) === JSON.stringify(items));
};

const RUNS = 3000;
for (let run = 0; run < RUNS; run++) {
  const heights = new Map<string, number>();
  const sizes = new Map<string, number>();
  let id = 0;
  const key = (): string => {
    const name = `c${id++}`;
    heights.set(name, 1 + random(12));
    sizes.set(name, 1 + random(8));
    return name;
  };
  const withSidebar = random(4) === 0;
  const groups: Group[] = Array.from({ length: 1 + random(7) }, (_, index) => ({
    span: 1 + (random(4) === 0 ? random(3) : 0),
    sidebar: withSidebar && index > 0 && random(3) === 0,
    cards: Array.from({ length: 1 + random(8) }, () => ({
      key: key(),
      columns: [12, 6, 3, 4, 9, 8, 2, 1, 5, Infinity][random(10)],
    })),
  }));
  const top = random(3) === 0 ? key() : undefined;
  const bottom = random(3) === 0 ? key() : undefined;
  const amount = Math.min(
    4,
    groups.reduce((sum, group) => sum + group.span, 0),
  );
  const total = id;

  for (const columns of [2, 6, 9, 12]) {
    const items = arrangeSections(groups, getSlots(columns, amount), heights, { top, bottom, columns });
    checkItems(`sections ${columns}`, items, total, columns);
    if (columns <= 6) {
      // One section after the other, with the cards in their order
      const keys = groups.filter(g => !g.sidebar).concat(groups.filter(g => g.sidebar));
      const y = new Map(items.map(i => [i.key, i.posY] as [string, number]));
      const first = groups.map(g => y.get(g.cards[0].key)!);
      check(`sections ${columns} order`, keys.length > 0 && first.every((v, i) => !i || v >= first[i - 1]));
    }
    const names = [...heights.keys()];
    checkItems(
      `masonry ${columns}`,
      arrangeMasonry(names, getMasonrySlots(columns, names.length), heights, sizes),
      total,
      columns,
    );
  }
}
console.log('arrange', { runs: RUNS, failed });
