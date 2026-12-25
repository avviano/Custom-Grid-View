import { condenseLayout } from '../lit-grid-layout/util/condense-layout';

export interface GridItem {
  width: number;
  height: number;
  posX: number;
  posY: number;
  key: string;
}

// A column of a masonry page, or a section with 12 columns for each span
export interface Group {
  span: number;
  sidebar: boolean;
  cards: Array<{ key: string; columns: number }>;
}

// The parts of a screen size: groups next to each other, and their position in the grid
export interface Slots {
  width: number;
  posX: number[];
}

const SECTION_COLUMNS = 12;

// Groups are at least 3 of 12 columns wide, narrower cards are not readable
export const getSlots = (columns: number, amount: number): Slots => {
  switch (columns) {
    case 2:
      return { width: 2, posX: [0] };
    case 6:
      return { width: 6, posX: [0] };
    case 9:
      return amount > 1 ? { width: 4, posX: [0, 5] } : { width: 7, posX: [1] };
    default:
      if (amount === 1) {
        return { width: 6, posX: [3] };
      }
      return amount === 2 ? { width: 6, posX: [0, 6] } : { width: 4, posX: [0, 4, 8] };
  }
};

export const getMasonrySlots = (columns: number, amount: number): Slots => {
  const max = { 2: 1, 6: 2, 9: 3 }[columns] || 4;
  const count = Math.max(1, Math.min(max, amount));
  const width = columns === 12 ? (count === 4 ? 3 : 4) : columns / max;
  const start = Math.floor((columns - count * width) / 2);
  return { width, posX: Array.from({ length: count }, (_, index) => start + index * width) };
};

// The columns that a card uses in its section, so that it is at least one column wide in the grid
const sectionColumns = (columns: number, width: number, total: number): number => {
  if (width === 2) {
    return columns > total / 2 ? total : total / 2;
  }
  return Math.min(total, Math.max(columns, Math.ceil(total / width)));
};

export const cardWidth = (columns: number, width: number, span = 1): number => {
  const total = SECTION_COLUMNS * span;
  return Math.max(1, Math.round((sectionColumns(Math.min(columns, total), width, total) * width) / total));
};

// Keeps the order of the sections, and of the cards in them
export const arrangeSections = (
  groups: Group[],
  slots: Slots,
  heights: Map<string, number>,
  full?: { top?: string; bottom?: string; columns: number },
): GridItem[] => {
  const items: GridItem[] = [];
  const hasSidebar = slots.posX.length > 1 && groups.some(group => group.sidebar);
  const contentSlots = slots.posX.length - (hasSidebar ? 1 : 0);
  const top = full?.top ? heights.get(full.top)! : 0;
  const bottoms: number[] = slots.posX.map(() => top);
  let cursor = 0;

  if (full?.top) {
    items.push({ key: full.top, posX: 0, posY: 0, width: full.columns, height: top });
  }

  for (const group of groups) {
    const inSidebar = hasSidebar && group.sidebar;
    const span = inSidebar ? 1 : Math.min(group.span, contentSlots);
    let slot = contentSlots;

    if (!inSidebar) {
      if (cursor + span > contentSlots) {
        cursor = 0;
      }
      slot = cursor;
      cursor = (cursor + span) % contentSlots;
    }

    const used = bottoms.slice(slot, slot + span);
    const start = Math.max(...used);
    const width = slots.posX[slot + span - 1] + slots.width - slots.posX[slot];
    const total = SECTION_COLUMNS * span;
    // The first free row of each column of the section
    const free: number[] = new Array(total).fill(start);
    let cursorX = 0;
    let cursorY = start;

    for (const card of group.cards) {
      const columns = sectionColumns(Math.min(card.columns, total), width, total);
      const height = heights.get(card.key)!;

      // The first free place after the previous card, like Home Assistant does it
      let posX = 0;
      let posY = Infinity;
      for (let x = 0; x + columns <= total; x++) {
        const y = Math.max(x < cursorX ? cursorY + 1 : cursorY, ...free.slice(x, x + columns));
        if (y < posY) {
          posX = x;
          posY = y;
        }
      }
      free.fill(posY + height, posX, posX + columns);

      const left = Math.round((posX * width) / total);
      const right = Math.round(((posX + columns) * width) / total);
      items.push({ key: card.key, posX: slots.posX[slot] + left, posY, width: right - left, height });
      cursorX = posX + columns;
      cursorY = posY;
    }

    bottoms.fill(Math.max(...free), slot, slot + span);
  }

  if (full?.bottom) {
    items.push({
      key: full.bottom,
      posX: 0,
      posY: Math.max(...bottoms),
      width: full.columns,
      height: heights.get(full.bottom)!,
    });
  }

  return condense(items);
};

// The same order as in the masonry view of Home Assistant
export const arrangeMasonry = (
  keys: string[],
  slots: Slots,
  heights: Map<string, number>,
  sizes: Map<string, number>,
): GridItem[] => {
  const columnSizes = slots.posX.map(() => 0);
  const bottoms = slots.posX.map(() => 0);

  const items = keys.map(key => {
    let column = columnSizes.findIndex(size => size < 5);
    if (column === -1) {
      column = columnSizes.indexOf(Math.min(...columnSizes));
    }
    const item = {
      key,
      posX: slots.posX[column],
      posY: bottoms[column],
      width: slots.width,
      height: heights.get(key)!,
    };
    columnSizes[column] += sizes.get(key)!;
    bottoms[column] += item.height;
    return item;
  });

  // Columns that stay empty are at the end, keep the others in the middle
  const unused = columnSizes.filter(size => !size).length;
  const shift = Math.floor((unused * slots.width) / 2);

  return condense(items.map(item => ({ ...item, posX: item.posX + shift })));
};

// The grid moves cards up on every screen, save them where they will be
export const condense = (items: GridItem[]): GridItem[] =>
  condenseLayout(items.map(item => ({ ...item }))).map(({ key, posX, posY, width, height }) => ({
    key,
    posX,
    posY,
    width,
    height,
  }));
