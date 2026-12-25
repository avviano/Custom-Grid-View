/* eslint-disable @typescript-eslint/ban-ts-ignore */
/* eslint-disable @typescript-eslint/no-non-null-assertion */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { mdiPlus, mdiResizeBottomRight } from '@mdi/js';
import {
  computeCardSize,
  fireEvent,
  HomeAssistant,
  LovelaceCard,
  LovelaceViewConfig,
} from 'custom-card-helpers';
import {
  css,
  CSSResult,
  customElement,
  html,
  internalProperty,
  LitElement,
  property,
  PropertyValues,
  TemplateResult,
} from 'lit-element';
import { classMap } from 'lit-html/directives/class-map';
import { v4 as uuidv4 } from 'uuid';
import './converter/drag-grid-converter';
import { replaceView } from './functions';
import './hui-grid-card-options';
import { HuiGridCardOptions } from './hui-grid-card-options';
import './lit-grid-layout/lit-grid-layout';

const mediaQueryColumns = [2, 6, 9, 12];
const MAX_COLUMNS = 12;

interface GridItem {
  width: number;
  height: number;
  posX: number;
  posY: number;
  key: string;
}

interface LovelaceGridCard extends LovelaceCard, HuiGridCardOptions {
  key: string;
  grid?: {
    key: string;
    width: number;
    height: number;
    posX: number;
    posY: number;
  };
}

const RESIZE_HANDLE = document.createElement('div') as HTMLElement;
RESIZE_HANDLE.style.cssText = 'width: 100%; height: 100%; cursor: se-resize; fill: var(--primary-text-color)';
RESIZE_HANDLE.innerHTML = `
  <svg
    viewBox="0 0 24 24"
    preserveAspectRatio="xMidYMid meet"
    focusable="false"
  >
    <g><path d=${mdiResizeBottomRight}></path></g>
  </svg>
`;

@customElement('grid-dnd')
export class GridView extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public lovelace?: any;

  @property({ type: Number }) public index?: number;

  @property({ attribute: false }) public cards: Array<LovelaceGridCard> = [];

  @property({ attribute: false }) public badges: any[] = [];

  @internalProperty() private _columns?: number;

  @internalProperty() private _layout?: Array<{
    width: number;
    height: number;
    posX: number;
    posY: number;
    key: string;
  }>;

  @internalProperty() public _cards: {
    [key: string]: LovelaceCard | any;
  } = {};

  private _config?: LovelaceViewConfig;

  // The edits that are not saved yet, for each number of columns. Null brings back the automatic layout.
  @internalProperty() private _edits: { [columns: number]: GridItem[] | null } = {};

  // The number of columns of the current layout
  private _layoutColumns?: number;

  private _createColumnsIteration = 0;

  private _mqls?: MediaQueryList[];

  private _resizeObserver?: ResizeObserver;

  public constructor() {
    super();
    this.addEventListener('iron-resize', (ev: Event) => ev.stopPropagation());
  }

  public connectedCallback(): void {
    super.connectedCallback();
    if (!this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => this._updateToolbarTop());
    }
    this._resizeObserver.observe(this);
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resizeObserver?.disconnect();
  }

  public setConfig(config: LovelaceViewConfig): void {
    this._config = config;
  }

  protected render(): TemplateResult {
    return html`
      ${this.lovelace.editMode
        ? html`
            <div class="toolbar ${classMap({ compact: this._canReset, changed: this._isUnsaved })}">
              <button
                type="button"
                class="action add"
                title=${this._addLabel}
                aria-label=${this._addLabel}
                @click=${this._addCard}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${mdiPlus}></path></svg>
                <span>${this._addLabel}</span>
              </button>
              ${this._canReset
                ? html`
                    <button
                      type="button"
                      class="action reset"
                      title="Arrange the cards automatically on this screen size"
                      @click=${this._resetLayout}
                    >
                      ${this.hass!.localize('ui.common.reset') || 'Reset'}
                    </button>
                  `
                : ''}
              <button
                type="button"
                class=${classMap({
                  action: true,
                  save: true,
                  unsaved: this._isUnsaved,
                })}
                @click=${this._saveView}
              >
                Save Layout
              </button>
            </div>
          `
        : ''}
      <div id="badges" style=${this.badges.length > 0 ? 'display: flex' : 'display: none'}>
        ${this.badges.map(
          badge =>
            html`
              ${badge}
            `,
        )}
      </div>
      <lit-grid-layout
        rowHeight="40"
        .containerPadding=${[8, 8]}
        .margin=${[8, 8]}
        .resizeHandle=${RESIZE_HANDLE}
        .itemRenderer=${this._itemRenderer}
        .layout=${this._layout}
        .columns=${this._columns}
        .dragHandle=${'.overlay'}
        .dragDisabled=${!this.lovelace?.editMode}
        .resizeDisabled=${!this.lovelace?.editMode}
        @item-changed=${this._saveLayout}
      ></lit-grid-layout>
    `;
  }

  protected firstUpdated(): void {
    this._updateColumns = this._updateColumns.bind(this);
    this._mqls = [300, 600, 900, 1200].map(width => {
      const mql = matchMedia(`(min-width: ${width}px)`);
      mql.addEventListener('change', this._updateColumns);
      return mql;
    });
    this._updateCardsWithID();
    this._updateColumns();
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    if (changedProperties.has('hass')) {
      const oldHass = changedProperties.get('hass') as HomeAssistant;

      if ((oldHass && this.hass!.dockedSidebar !== oldHass.dockedSidebar) || (!oldHass && this.hass)) {
        this._updateColumns();
      }

      if (changedProperties.size === 1) {
        return;
      }
    }

    const oldLovelace = changedProperties.get('lovelace') as any | undefined;
    let discarded = false;

    if (changedProperties.has('lovelace')) {
      if (!this.lovelace?.editMode && oldLovelace?.editMode) {
        // Show the saved layout again when the changes are not saved
        discarded = Object.keys(this._edits).length > 0;
        this._edits = {};
      }
    }

    if (
      (changedProperties.has('lovelace') &&
        (oldLovelace?.config !== this.lovelace?.config || oldLovelace?.editMode !== this.lovelace?.editMode)) ||
      changedProperties.has('cards') ||
      changedProperties.has('_columns')
    ) {
      this._createLayout(discarded);
    }
  }

  // Every card needs its own key. A card that is copied and pasted brings the key of the original along.
  private get _needsKeys(): boolean {
    const keys = (this._config?.cards || []).map(card => card.layout?.key);
    return keys.some((key, index) => !key || keys.indexOf(key) !== index);
  }

  private _updateCardsWithID(): void {
    if (!this._needsKeys) {
      return;
    }

    const keys = new Set<string>();
    const cards = this._config!.cards!.map(card => {
      const key = card.layout?.key;
      if (key && !keys.has(key)) {
        keys.add(key);
        return card;
      }
      return { ...card, layout: { key: uuidv4() } };
    });

    const newConfig = { ...this._config, cards };

    this.lovelace.saveConfig(replaceView(this.lovelace!.config, this.index!, newConfig));
  }

  private get _isUnsaved(): boolean {
    return Object.keys(this._edits).length > 0;
  }

  private get _addLabel(): string {
    return this.hass!.localize('ui.panel.lovelace.editor.edit_card.add') || 'Add card';
  }

  // The layout for wide screens, all other screens are arranged automatically from this one
  private get _mainLayout(): GridItem[] {
    return (this._config as any)?.layout || [];
  }

  // Smaller screens never change the main layout. Without a main layout there is nothing to protect.
  private get _hasOwnLayout(): boolean {
    return this._columns! < MAX_COLUMNS && this._mainLayout.some(item => Number.isFinite(item.posX));
  }

  // The layout that is saved for this screen size only
  private get _ownLayout(): GridItem[] | undefined {
    return this._hasOwnLayout ? (this._config as any)?.layouts?.[this._columns!] : undefined;
  }

  private get _canReset(): boolean {
    const edit = this._edits[this._columns!];
    return this._hasOwnLayout && edit !== null && Boolean(edit || this._ownLayout);
  }

  // Create the layout in the order of the cards. Items are matched by key, the order of the saved layout can differ.
  private async _createLayout(force = false): Promise<void> {
    this._createColumnsIteration++;
    const iteration = this._createColumnsIteration;

    const cardConfigs = this._config?.cards || [];

    if (cardConfigs.length !== this.cards.length) {
      // The cards do not belong to the current config yet, we will be updated again
      return;
    }

    if (this.lovelace?.editMode && this._needsKeys) {
      // This saves the config with new keys, we will be updated again
      this._updateCardsWithID();
      return;
    }

    const columns = this._columns!;
    const edit = this.lovelace?.editMode ? this._edits[columns] : undefined;
    const ownLayout = edit || (edit === undefined && this._ownLayout) || undefined;
    const layouts: any[][] = [
      ownLayout || [],
      this._mainLayout,
      (this._layoutColumns === columns && this._layout) || [],
    ];
    const newLayout: any[] = [];

    for (const [index, card] of this.cards.entries()) {
      const key = cardConfigs[index].layout?.key;
      let item: any;

      for (const layout of layouts) {
        item = item || layout.find(layoutItem => layoutItem.key === key);
      }

      if (item && ownLayout && this._hasOwnLayout && !ownLayout.includes(item)) {
        // This card is newer than the layout of this screen size, its position is for a wider screen
        item = { width: Math.min(item.width, columns), height: item.height, key };
      }

      if (!item) {
        // New card, the grid places items without a position below the others
        // eslint-disable-next-line no-await-in-loop
        const height = await computeCardSize(card);

        if (iteration !== this._createColumnsIteration) {
          // An other create layout is started, abort this one
          return;
        }

        item = { width: 3, height, key };
      }

      newLayout.push(item);
    }

    if (force || JSON.stringify(newLayout) !== JSON.stringify(this._layout)) {
      this._layout = newLayout;
    }
    this._layoutColumns = columns;

    this._createCards();
  }

  private _createCards(): void {
    const elements = {};

    this.cards.forEach((card: LovelaceGridCard, index) => {
      const cardLayout = this._layout![index];

      if (!cardLayout) {
        return;
      }

      card.editMode = this.lovelace?.editMode;
      let element = card;

      if (this.lovelace?.editMode) {
        const wrapper = document.createElement('hui-grid-card-options') as LovelaceGridCard;
        wrapper.hass = this.hass;
        wrapper.lovelace = this.lovelace;
        wrapper.path = [this.index!, index];
        wrapper.appendChild(card);
        element = wrapper;
      }

      elements[cardLayout.key] = element;
    });

    this._cards = elements;
  }

  private _saveLayout(ev: CustomEvent): void {
    const columns = this._columns!;
    const layout: GridItem[] = ev.detail.layout;
    const saved = this._hasOwnLayout ? this._ownLayout : this._mainLayout;

    // The event is also fired when a card is dropped where it was
    const changed =
      !saved ||
      layout.some(item => {
        const savedItem = saved.find(layoutItem => layoutItem.key === item.key);
        return !savedItem || ['width', 'height', 'posX', 'posY'].some(prop => savedItem[prop] !== item[prop]);
      });

    const edits = { ...this._edits };
    delete edits[columns];
    this._edits = changed ? { ...edits, [columns]: layout } : edits;
  }

  private _resetLayout(): void {
    const edits = { ...this._edits };
    delete edits[this._columns!];
    // There is only something to save when this screen size has a saved layout
    this._edits = this._ownLayout ? { ...edits, [this._columns!]: null } : edits;
    this._createLayout(true);
  }

  private async _saveView(): Promise<void> {
    const viewConf: any = { ...this._config };
    const layouts = { ...viewConf.layouts };
    const edits = this._edits;

    if (this._hasOwnLayout) {
      if (!Object.keys(edits).length) {
        return;
      }
    } else {
      // Items that are not moved keep their layout, there are no edits when the view is opened in edit mode
      const edit = edits[this._columns!];
      viewConf.layout = (this._layout || viewConf.layout)?.map(
        item => edit?.find(editItem => editItem.key === item.key) || item,
      );

      if (!viewConf.layout) {
        return;
      }
    }

    Object.keys(edits).forEach(key => {
      const columns = Number(key);
      const edit = edits[columns];

      if (columns === this._columns && !this._hasOwnLayout) {
        return;
      }

      if (!edit) {
        delete layouts[columns];
      } else if (columns === MAX_COLUMNS) {
        viewConf.layout = edit;
      } else {
        layouts[columns] = edit;
      }
    });

    delete viewConf.layouts;

    if (Object.keys(layouts).length) {
      viewConf.layouts = layouts;
    }

    await this.lovelace?.saveConfig(replaceView(this.lovelace!.config, this.index!, viewConf));

    // Keep what is changed while saving
    if (this._edits === edits) {
      this._edits = {};
    }
  }

  private _itemRenderer = (key: string): TemplateResult => {
    if (!this._cards) {
      return html``;
    }

    return html`
      ${this._cards[key]}
    `;
  };

  private _addCard(): void {
    fireEvent(this, 'll-create-card' as any);
  }

  // The toolbar sticks where the view starts, this is right below the header of the dashboard
  private _updateToolbarTop(): void {
    const top = Math.max(0, this.getBoundingClientRect().top + window.scrollY);
    this.style.setProperty('--grid-toolbar-top', `${top}px`);
  }

  private _updateColumns(): void {
    if (!this._mqls) {
      return;
    }
    const matchColumns = this._mqls!.reduce((cols, mql) => cols + Number(mql.matches), 0);
    // Do -1 column if the menu is docked and open
    this._columns = mediaQueryColumns[matchColumns - 1] || 1;
  }

  static get styles(): CSSResult {
    return css`
      :host {
        display: block;
        box-sizing: border-box;
        padding: 4px 4px env(safe-area-inset-bottom);
        transform: translateZ(0);
        position: relative;
        color: var(--primary-text-color);
        background: var(--lovelace-background, var(--primary-background-color));
      }

      lit-grid-layout {
        --placeholder-background-color: var(--secondary-text-color);
        --placeholder-background-opacity: 0.3;
        --resize-handle-size: 32px;
      }

      #badges {
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: center;
        gap: 8px;
        margin: 8px 16px;
        font-size: 85%;
        text-align: center;
      }

      .toolbar {
        /* Opaque, the cards scroll below it */
        background: linear-gradient(var(--divider-color), var(--divider-color)), var(--primary-background-color);
        border-bottom-left-radius: var(--ha-card-border-radius, 4px);
        border-bottom-right-radius: var(--ha-card-border-radius, 4px);
        /* Ends below the Done button, the menu of the dashboard is next to it */
        padding: 8px;
        padding-inline-end: 56px;
        display: flex;
        justify-content: space-between;
        gap: 8px;
        position: relative;
        isolation: isolate;
      }

      /* The whole bar changes its color until the layout is saved */
      .toolbar::before {
        content: '';
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        z-index: -1;
        border-radius: inherit;
        /* A lighter shade of the header that Home Assistant shows in edit mode */
        background: linear-gradient(rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.15)),
          var(--app-header-edit-background-color, #455a64);
        opacity: 0;
        transition: opacity 0.3s;
      }

      .toolbar.changed::before {
        opacity: 1;
      }

      /* Keep the buttons visible, except on low screens like a phone in landscape */
      @media (min-height: 500px) {
        .toolbar {
          position: sticky;
          top: calc(var(--grid-toolbar-top, 0px) + 4px);
          z-index: 6;
        }
      }

      /* The header of Home Assistant is narrower here */
      @media (max-width: 870px) {
        .toolbar {
          padding-inline-end: 48px;
        }
      }

      /* On a phone the bar ends below the menu, with the same space on both sides */
      @media (max-width: 599px) {
        .toolbar {
          padding-inline-end: 8px;
        }
      }

      .action {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 36px;
        padding: 0 16px;
        border: 2px solid currentColor;
        border-radius: 8px;
        background: transparent;
        color: var(--primary-text-color);
        font: inherit;
        font-size: 14px;
        font-weight: 500;
        white-space: nowrap;
        cursor: pointer;
        transition: color 0.3s;
      }

      .changed .action {
        color: var(--app-header-edit-text-color, #fff);
      }

      /* Three buttons, there is no room for the label on a phone */
      @media (max-width: 599px) {
        .compact .add span {
          display: none;
        }

        .compact .add svg {
          margin-inline: -4px;
        }
      }

      .reset {
        margin-inline-start: auto;
      }

      .action svg {
        width: 20px;
        height: 20px;
        margin-inline-start: -4px;
        fill: currentColor;
        stroke: currentColor;
      }

      .action:hover {
        background: var(--divider-color);
      }

      .action:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }

      .save.unsaved {
        animation: breathe 2.4s ease-in-out infinite;
      }

      @keyframes breathe {
        50% {
          opacity: 0.6;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .save.unsaved {
          animation: none;
        }
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'grid-dnd': GridView;
  }
}
