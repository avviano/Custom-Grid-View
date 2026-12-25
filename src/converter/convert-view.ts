/* eslint-disable @typescript-eslint/no-explicit-any */
import { computeCardSize, HomeAssistant } from 'custom-card-helpers';
import { v4 as uuidv4 } from 'uuid';
import {
  arrangeMasonry,
  arrangeSections,
  cardWidth,
  condense,
  getMasonrySlots,
  getSlots,
  GridItem,
  Group,
} from './arrange';

export const GRID_TYPE = 'custom:grid-dnd';
export const CONVERTER_TYPE = 'custom:drag-grid-converter';

// The widths that the cards are measured at, for each number of columns. Narrow, so that texts have enough room
const SCREENS: Array<[number, number]> = [
  [2, 360],
  [6, 640],
  [9, 840],
];
const GRID_GAP = 8;
const GRID_ROW = 40;
const SECTION_ROW = 56;
const MAX_ROWS = 60;

interface ConvertedCard {
  key: string;
  config: any;
  // The options for its size in a section
  options: any;
}

interface MeasuredCard extends ConvertedCard {
  element: any;
  host: HTMLElement;
}

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export const isStrategy = (config: any): boolean => Boolean(config?.strategy);

// Removes the converter card from a page or a card, also when it is in a stack
export const withoutConverter = (value: any): any => {
  if (Array.isArray(value)) {
    return value.filter(item => item?.type !== CONVERTER_TYPE).map(withoutConverter);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const result = {};
  Object.keys(value).forEach(key => {
    result[key] = withoutConverter(value[key]);
  });
  return result;
};

// Removes the converter card, and its place in the layouts of a grid page
export const cleanView = (view: any): any => {
  const keys = (view.cards || []).filter(card => card?.type === CONVERTER_TYPE).map(card => card.layout?.key);
  const result = withoutConverter(view);
  const clean = (layout: any[]): any[] => layout.filter(item => !keys.includes(item.key));

  if (view.type === GRID_TYPE && keys.length) {
    if (result.layout) {
      result.layout = clean(result.layout);
    }
    if (result.layouts) {
      Object.keys(result.layouts).forEach(columns => {
        result.layouts[columns] = clean(result.layouts[columns]);
      });
    }
  }
  return result;
};

export const hasConverter = (value: any): boolean => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  return value.type === CONVERTER_TYPE || Object.keys(value).some(key => hasConverter(value[key]));
};

const createCard = (card: any, visibility?: any[]): ConvertedCard => {
  const key = uuidv4();
  // eslint-disable-next-line @typescript-eslint/camelcase
  const { view_layout, grid_options, layout_options, ...rest } = card;
  let config = rest;

  if (typeof config.layout === 'string' || (config.layout && !config.layout.key)) {
    // The card has its own option with the name "layout", the grid needs this name for the position
    const { visibility: ownVisibility, disabled, ...inner } = config;
    config = { type: 'vertical-stack', cards: [inner] };
    if (ownVisibility) {
      config.visibility = ownVisibility;
    }
    if (disabled !== undefined) {
      config.disabled = disabled;
    }
  }

  if (visibility?.length) {
    config = { ...config, visibility: [...visibility, ...(config.visibility || [])] };
  }

  const legacy: any = {};
  // eslint-disable-next-line @typescript-eslint/camelcase
  if (layout_options) {
    // eslint-disable-next-line @typescript-eslint/camelcase
    const { grid_columns, grid_rows } = layout_options;
    // eslint-disable-next-line @typescript-eslint/camelcase
    if (grid_columns !== undefined) {
      // eslint-disable-next-line @typescript-eslint/camelcase
      legacy.columns = typeof grid_columns === 'number' ? grid_columns * 3 : grid_columns;
    }
    // eslint-disable-next-line @typescript-eslint/camelcase
    if (grid_rows !== undefined) {
      // eslint-disable-next-line @typescript-eslint/camelcase
      legacy.rows = grid_rows;
    }
  }

  // eslint-disable-next-line @typescript-eslint/camelcase
  return { key, config: { ...config, layout: { key } }, options: grid_options || legacy };
};

const clamp = (value: any, min: any, max: any): any => {
  if (typeof value !== 'number') {
    return value;
  }
  const atLeast = typeof min === 'number' ? Math.max(value, min) : value;
  return typeof max === 'number' ? Math.min(atLeast, max) : atLeast;
};

const getSectionSize = (card: MeasuredCard): { columns: number; rows: any } => {
  let own: any = {};
  try {
    if (card.element.getGridOptions) {
      own = card.element.getGridOptions() || {};
    } else if (card.element.getLayoutOptions) {
      const options = card.element.getLayoutOptions() || {};
      own = {
        columns: typeof options.grid_columns === 'number' ? options.grid_columns * 3 : options.grid_columns,
        rows: options.grid_rows,
      };
    }
  } catch (err) {
    // The default size is used
  }
  const options = { ...own, ...card.options };
  const columns = clamp(options.columns ?? 12, options.min_columns, options.max_columns);
  return {
    columns: typeof columns === 'number' ? columns : Infinity,
    rows: clamp(options.rows ?? 'auto', options.min_rows, options.max_rows),
  };
};

const toRows = (pixels: number): number =>
  Math.min(MAX_ROWS, Math.max(1, Math.ceil((pixels + GRID_GAP) / (GRID_ROW + GRID_GAP))));

const getContentWidth = (hass: HomeAssistant): number => {
  const sidebar = (hass as any).dockedSidebar === 'docked' ? 256 : 56;
  return Math.max(window.innerWidth, 1280) - sidebar;
};

// Shows the cards outside of the visible page, to find out how high they are
class CardMeasure {
  private _root = document.createElement('div');

  public constructor(parent: Node, public cards: MeasuredCard[]) {
    this._root.style.cssText =
      'position: fixed; top: 0; left: -20000px; visibility: hidden; pointer-events: none; contain: layout;';
    cards.forEach(card => this._root.appendChild(card.host));
    parent.appendChild(this._root);
  }

  public async heights(
    columns: number,
    contentWidth: number,
    widths: Map<string, number>,
    fixedRows: Map<string, any>,
  ): Promise<Map<string, number>> {
    const column = (contentWidth - GRID_GAP) / columns;
    this.cards.forEach(card => {
      card.host.style.width = `${Math.round(widths.get(card.key)! * column - GRID_GAP)}px`;
    });
    await this._settled();

    const heights = new Map<string, number>();
    for (const card of this.cards) {
      const rows = fixedRows.get(card.key);
      let pixels = typeof rows === 'number' ? rows * (SECTION_ROW + GRID_GAP) - GRID_GAP : card.host.offsetHeight;
      if (!pixels) {
        // Not visible at the moment, for example a conditional card
        // eslint-disable-next-line no-await-in-loop
        pixels = (await getSize(card.element)) * 50;
      }
      heights.set(card.key, toRows(pixels));
    }
    return heights;
  }

  public remove(): void {
    this._root.remove();
  }

  // Wait until no card changes its height any more
  private async _settled(): Promise<void> {
    let previous = '';
    let same = 0;
    for (let i = 0; i < 30 && (same < 4 || i < 6); i++) {
      // eslint-disable-next-line no-await-in-loop
      await wait(100);
      const current = this.cards.map(card => card.host.offsetHeight).join();
      same = current === previous ? same + 1 : 0;
      previous = current;
    }
  }
}

const getSize = async (element: any): Promise<number> => {
  try {
    const size = Number(await Promise.race([computeCardSize(element), wait(2000)]));
    return size > 0 ? size : 1;
  } catch (err) {
    return 1;
  }
};

const measureCards = async (hass: HomeAssistant, parent: Node, cards: ConvertedCard[]): Promise<CardMeasure> => {
  const helpers = await (window as any).loadCardHelpers();
  return new CardMeasure(
    parent,
    cards.map(card => {
      const host = document.createElement('div');
      host.style.display = 'flow-root';
      const show = (): any => {
        const element = helpers.createCardElement(card.config);
        element.hass = hass;
        element.addEventListener(
          'll-rebuild',
          (ev: Event) => {
            ev.stopPropagation();
            host.innerHTML = '';
            measured.element = show();
          },
          { once: true },
        );
        host.appendChild(element);
        return element;
      };
      const measured: MeasuredCard = { ...card, host, element: undefined };
      measured.element = show();
      return measured;
    }),
  );
};

const convertSections = async (hass: HomeAssistant, parent: Node, view: any, notes: Set<string>): Promise<any> => {
  const cards: ConvertedCard[] = [];
  const contents: Array<{ span: number; sidebar: boolean; keys: string[] }> = [];
  const add = (card: any, visibility?: any[]): string => {
    const converted = createCard(card, visibility);
    cards.push(converted);
    return converted.key;
  };
  const addSection = (section: any, sidebar: boolean, viewVisibility: any[] = []): void => {
    if (isStrategy(section)) {
      notes.add('A section that Home Assistant fills automatically is not included.');
      return;
    }
    const visibility = [...viewVisibility, ...(section.visibility || [])];
    const content = [
      ...(section.title ? [{ type: 'heading', heading: section.title }] : []),
      ...(section.cards || []),
    ].map(card => (section.disabled ? { ...card, disabled: true } : card));
    if (content.length) {
      contents.push({
        span: section.column_span || 1,
        sidebar,
        keys: content.map(card => add(card, visibility)),
      });
    }
  };

  const top = view.header?.card ? add(view.header.card) : undefined;
  (view.sections || []).forEach(section => addSection(section, false));
  (view.sidebar?.sections || []).forEach(section => addSection(section, true, view.sidebar.visibility));
  const bottom = view.footer?.card ? add(view.footer.card) : undefined;

  const measure = await measureCards(hass, parent, cards);
  try {
    await wait(300);
    const sizes = new Map(measure.cards.map(card => [card.key, getSectionSize(card)] as [string, any]));
    const rows = new Map(measure.cards.map(card => [card.key, sizes.get(card.key).rows] as [string, any]));
    const groups: Group[] = contents.map(({ span, sidebar, keys }) => ({
      span,
      sidebar,
      cards: keys.map(key => ({ key, columns: sizes.get(key).columns })),
    }));
    const hasSidebar = groups.some(group => group.sidebar);
    const amount = Math.max(
      1,
      Math.min(
        view.max_columns || 4,
        groups.reduce((sum, group) => sum + (group.sidebar ? 0 : group.span), 0) + (hasSidebar ? 1 : 0),
      ),
    );

    const arrange = async (columns: number, contentWidth: number): Promise<GridItem[]> => {
      const slots = getSlots(columns, amount);
      const widths = new Map<string, number>();
      groups.forEach(group => {
        const span = group.sidebar ? 1 : Math.min(group.span, slots.posX.length);
        const width = slots.posX[span - 1] + slots.width - slots.posX[0];
        group.cards.forEach(card => widths.set(card.key, cardWidth(card.columns, width, span)));
      });
      [top, bottom].forEach(key => key && widths.set(key, columns));
      return arrangeSections(groups, slots, await measure.heights(columns, contentWidth, widths, rows), {
        top,
        bottom,
        columns,
      });
    };

    return await arrangeScreens(hass, arrange, cards);
  } finally {
    measure.remove();
  }
};

const convertCards = async (hass: HomeAssistant, parent: Node, view: any): Promise<any> => {
  const isPanel = view.type === 'panel' || view.panel;
  const isSidebar = view.type === 'sidebar';
  const configs: any[] = view.cards || [];
  const cards = configs.map(card => createCard(card));
  const inSidebar = new Set(
    cards.filter((_, index) => isSidebar && configs[index].view_layout?.position === 'sidebar').map(card => card.key),
  );
  const measure = await measureCards(hass, parent, cards);

  try {
    await wait(300);
    const keys = cards.map(card => card.key);
    const cardSizes = new Map<string, number>();
    for (const card of measure.cards) {
      // eslint-disable-next-line no-await-in-loop
      cardSizes.set(card.key, await getSize(card.element));
    }
    const docked = (hass as any).dockedSidebar === 'docked';

    const arrange = async (columns: number, contentWidth: number): Promise<GridItem[]> => {
      if (isPanel || isSidebar) {
        const sidebar = { 9: 3, 12: 4 }[columns] || 0;
        const wide = isSidebar && inSidebar.size && inSidebar.size < keys.length ? columns - sidebar : columns;
        const widthOf = (key: string): number => (wide < columns && inSidebar.has(key) ? sidebar : wide);
        const heights = await measure.heights(
          columns,
          contentWidth,
          new Map(keys.map(key => [key, widthOf(key)] as [string, number])),
          new Map(),
        );
        const bottoms = { main: 0, sidebar: 0 };
        const order = [...keys.filter(key => !inSidebar.has(key)), ...keys.filter(key => inSidebar.has(key))];
        return condense(
          order.map(key => {
            const place = wide < columns && inSidebar.has(key) ? 'sidebar' : 'main';
            // A card that fills the page has no height of its own
            const height = isPanel && key === keys[0] ? Math.max(heights.get(key)!, 14) : heights.get(key)!;
            const item = {
              key,
              posX: place === 'sidebar' ? wide : 0,
              posY: bottoms[place],
              width: widthOf(key),
              height,
            };
            bottoms[place] += height;
            return item;
          }),
        );
      }

      // Home Assistant shows one column less when its menu is open
      const slots = getMasonrySlots(columns, Math.min(keys.length, columns === 12 && docked ? 3 : 4));
      const heights = await measure.heights(
        columns,
        contentWidth,
        new Map(keys.map(key => [key, slots.width] as [string, number])),
        new Map(),
      );
      return arrangeMasonry(keys, slots, heights, cardSizes);
    };

    return await arrangeScreens(hass, arrange, cards);
  } finally {
    measure.remove();
  }
};

const arrangeScreens = async (
  hass: HomeAssistant,
  arrange: (columns: number, contentWidth: number) => Promise<GridItem[]>,
  cards: ConvertedCard[],
): Promise<any> => {
  const order = cards.map(card => card.key);
  const sort = (items: GridItem[]): GridItem[] => items.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const layout = sort(await arrange(12, getContentWidth(hass)));
  const layouts = {};
  for (const [columns, contentWidth] of SCREENS) {
    // eslint-disable-next-line no-await-in-loop
    layouts[columns] = sort(await arrange(columns, contentWidth));
  }
  return { cards: cards.map(card => card.config), layout, layouts };
};

// The cards of a copy get their own keys, so that cards can be moved between both pages
const withNewKeys = (view: any): any => {
  const keys = new Map<string, string>();
  const cards = (view.cards || []).map(card => {
    if (!card.layout?.key) {
      return card;
    }
    const key = uuidv4();
    keys.set(card.layout.key, key);
    return { ...card, layout: { ...card.layout, key } };
  });
  const rename = (layout: any[]): any[] =>
    layout.filter(item => keys.has(item.key)).map(item => ({ ...item, key: keys.get(item.key) }));
  const result = { ...view, cards };

  if (view.layout) {
    result.layout = rename(view.layout);
  }
  if (view.layouts) {
    result.layouts = {};
    Object.keys(view.layouts).forEach(columns => {
      result.layouts[columns] = rename(view.layouts[columns]);
    });
  }
  return result;
};

// Returns a new page, the given page is not changed
export const convertView = async (hass: HomeAssistant, parent: Node, view: any, notes: Set<string>): Promise<any> => {
  const source = cleanView(view);

  if (source.type === GRID_TYPE) {
    return withNewKeys(source);
  }

  const result: any = {};
  [
    'title',
    'path',
    'icon',
    'show_icon_and_title',
    'theme',
    'background',
    'visible',
    'subview',
    'back_path',
    'badges',
  ].forEach(key => {
    if (source[key] !== undefined) {
      result[key] = source[key];
    }
  });
  result.type = GRID_TYPE;

  const isSections = source.type === 'sections' || (!source.type && !source.panel && source.sections);
  const hasCards = isSections
    ? [...(source.sections || []), ...(source.sidebar?.sections || [])].some(
        section => isStrategy(section) || section.title || section.cards?.length,
      ) ||
      source.header?.card ||
      source.footer?.card
    : source.cards?.length;

  if (!hasCards) {
    return { ...result, cards: [] };
  }

  return {
    ...result,
    ...(isSections ? await convertSections(hass, parent, source, notes) : await convertCards(hass, parent, source)),
  };
};
