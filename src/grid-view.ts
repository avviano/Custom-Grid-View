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
import { replaceView } from './functions';
import './hui-grid-card-options';
import { HuiGridCardOptions } from './hui-grid-card-options';
import './lit-grid-layout/lit-grid-layout';

const mediaQueryColumns = [2, 6, 9, 12];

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

  @internalProperty() private _unsaved = false;

  private _config?: LovelaceViewConfig;

  private _layoutEdit?: Array<{
    width: number;
    height: number;
    posX: number;
    posY: number;
    key: string;
  }>;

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
            <div class="toolbar">
              <button type="button" class="action" @click=${this._addCard}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${mdiPlus}></path></svg>
                ${this.hass!.localize('ui.panel.lovelace.editor.edit_card.add') || 'Add card'}
              </button>
              <button
                type="button"
                class=${classMap({
                  action: true,
                  save: true,
                  unsaved: this._unsaved,
                })}
                @click=${this._saveView}
              >
                Save Layout
              </button>
            </div>
          `
        : ''}
      <div id="badges" style=${this.badges.length > 0 ? 'display: block' : 'display: none'}>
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

    if (changedProperties.has('lovelace')) {
      if (this.lovelace?.editMode && !oldLovelace?.editMode) {
        this._layoutEdit = this._layout;
      } else if (!this.lovelace?.editMode && oldLovelace?.editMode) {
        this._layoutEdit = undefined;
        this._unsaved = false;
      }
    }

    if (
      (changedProperties.has('lovelace') &&
        (oldLovelace?.config !== this.lovelace?.config || oldLovelace?.editMode !== this.lovelace?.editMode)) ||
      changedProperties.has('cards') ||
      changedProperties.has('_columns')
    ) {
      this._createLayout();
    }
  }

  private _updateCardsWithID(): void {
    if (!this._config) {
      return;
    }

    if (this._config.cards!.filter(card => !card.layout?.key).length === 0) {
      return;
    }

    const cards = this._config.cards!.map(card => {
      if (card.layout?.key) {
        return card;
      }
      card = { ...card, layout: { key: card.layout?.key || uuidv4() } };
      return card;
    });

    const newConfig = { ...this._config, cards };

    this.lovelace.saveConfig(replaceView(this.lovelace!.config, this.index!, newConfig));
  }

  // Create the layout in the order of the cards. Items are matched by key, the order of the saved layout can differ.
  private async _createLayout(): Promise<void> {
    this._createColumnsIteration++;
    const iteration = this._createColumnsIteration;

    const cardConfigs = this._config?.cards || [];

    if (cardConfigs.length !== this.cards.length) {
      // The cards do not belong to the current config yet, we will be updated again
      return;
    }

    if (this.lovelace?.editMode && cardConfigs.some(card => !card.layout?.key)) {
      // This saves the config with the missing keys, we will be updated again
      this._updateCardsWithID();
      return;
    }

    const layouts: any[][] = [
      (this.lovelace?.editMode && this._layoutEdit) || [],
      (this._config as any)?.layout || [],
      this._layout || [],
    ];
    const newLayout: any[] = [];

    for (const [index, card] of this.cards.entries()) {
      const key = cardConfigs[index].layout?.key;
      let item: any;

      for (const layout of layouts) {
        item = item || layout.find(layoutItem => layoutItem.key === key);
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

    if (JSON.stringify(newLayout) !== JSON.stringify(this._layout)) {
      this._layout = newLayout;
    }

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
    this._layoutEdit = ev.detail.layout;

    // The event is also fired when a card is dropped where it was
    const saved: any[] = (this._config as any)?.layout || [];
    this._unsaved = ev.detail.layout.some(item => {
      const savedItem = saved.find(layoutItem => layoutItem.key === item.key);
      return !savedItem || ['width', 'height', 'posX', 'posY'].some(prop => savedItem[prop] !== item[prop]);
    });
  }

  private async _saveView(): Promise<void> {
    // Items that are not moved keep their layout, there are no edits when the view is opened in edit mode
    const layout = (this._layout || (this._config as any)?.layout)?.map(
      item => this._layoutEdit?.find(editItem => editItem.key === item.key) || item,
    );

    if (!layout) {
      return;
    }

    const viewConf: any = {
      ...this._config,
      layout,
    };

    await this.lovelace?.saveConfig(replaceView(this.lovelace!.config, this.index!, viewConf));
    this._unsaved = false;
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
          color: var(--secondary-text-color);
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
