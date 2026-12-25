/* eslint-disable @typescript-eslint/no-explicit-any */
import { HomeAssistant } from 'custom-card-helpers';
import {
  css,
  CSSResult,
  customElement,
  html,
  internalProperty,
  LitElement,
  property,
  TemplateResult,
} from 'lit-element';
import { cleanView, convertView, CONVERTER_TYPE, GRID_TYPE, hasConverter, isStrategy } from './convert-view';
import { replaceLinks } from './replace-links';

const DOCUMENTATION = 'https://github.com/avviano/drag-grid';
const DEFAULT_DASHBOARD = 'lovelace';

interface Dashboard {
  url: string;
  title: string;
}

// Shows a page of the dashboard, without a reload of the browser
const openPage = (url: string): void => {
  history.pushState(null, '', url);
  window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
};

@customElement('drag-grid-converter')
export class DragGridConverter extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  // Set by Home Assistant in edit mode
  @property({ attribute: false }) public preview = false;

  @internalProperty() private _config?: any;

  @internalProperty() private _dashboards?: Dashboard[];

  @internalProperty() private _source = '';

  // The page uses the grid already, there is nothing to convert
  @internalProperty() private _isGrid = false;

  @internalProperty() private _progress?: string;

  @internalProperty() private _error?: string;

  public static getStubConfig(): any {
    return {};
  }

  public setConfig(config: any): void {
    this._config = config;
  }

  public getCardSize(): number {
    return 4;
  }

  public getGridOptions(): any {
    return { columns: 12, rows: 'auto' };
  }

  protected render(): TemplateResult {
    if (!this._config || !this.hass) {
      return html``;
    }

    return html`
      <ha-card>
        <div class="content">
          <h2>${this._isDashboard || this._isGrid ? 'Drag Grid' : 'Convert to Drag Grid'}</h2>
          ${this._renderContent()}
          ${this._error
            ? html`
                <p class="error" role="alert">${this._error}</p>
              `
            : ''}
        </div>
      </ha-card>
    `;
  }

  private _renderContent(): TemplateResult {
    if (this._progress) {
      return html`
        <p role="status">${this._progress}</p>
      `;
    }

    if (!this.hass.user?.is_admin) {
      return html`
        <p>Only administrators can convert a page.</p>
      `;
    }

    if (!this._isDashboard) {
      return html`
        <p>
          ${this._isGrid
            ? 'This page already uses Drag Grid. You can duplicate it, with all positions and sizes.'
            : 'Makes a copy of this page that you can arrange with drag and drop.'}
          The page itself stays as it is, only this card is removed.
        </p>
        ${this.preview
          ? html`
              <p class="hint">Add this card and select <b>Done</b>, then use its button.</p>
            `
          : ''}
        <button type="button" ?disabled=${this.preview} @click=${this._convertPage}>
          ${this._isGrid ? 'Duplicate this page' : 'Convert this page'}
        </button>
      `;
    }

    return html`
      <p>Start with an empty page, or with a copy of a dashboard that you already have. The original stays as it is.</p>
      <label>
        Start with
        <select ?disabled=${!this._dashboards} @change=${this._sourceChanged}>
          <option value="">An empty page</option>
          ${(this._dashboards || []).map(
            dashboard =>
              html`
                <option value=${dashboard.url}>A copy of ${dashboard.title}</option>
              `,
          )}
        </select>
      </label>
      <button type="button" ?disabled=${this.preview} @click=${this._createDashboard}>Create</button>
    `;
  }

  protected firstUpdated(): void {
    if (this._isDashboard) {
      this._loadDashboards();
    } else {
      this._loadPage();
    }
  }

  private get _isDashboard(): boolean {
    return this._config?.mode === 'dashboard';
  }

  private get _urlPath(): string {
    return window.location.pathname.split('/')[1];
  }

  private _sourceChanged(ev: Event): void {
    this._source = (ev.currentTarget as HTMLSelectElement).value;
  }

  private async _loadDashboards(): Promise<void> {
    try {
      const dashboards: any[] = await this.hass.callWS({ type: 'lovelace/dashboards/list' });
      const own = this._urlPath;
      const list = dashboards.map(({ url_path: url, title }) => ({ url, title }));
      if (!list.some(({ url }) => url === DEFAULT_DASHBOARD)) {
        list.unshift({ url: DEFAULT_DASHBOARD, title: 'Overview' });
      }
      // Dashboards that Home Assistant fills automatically have no pages that can be copied
      const usable = await Promise.all(
        list
          .filter(({ url }) => url !== own)
          .map(async dashboard => {
            try {
              const config = await this._load(dashboard.url);
              return !isStrategy(config) && config.views?.length ? dashboard : undefined;
            } catch (err) {
              return undefined;
            }
          }),
      );
      this._dashboards = usable.filter(dashboard => dashboard) as Dashboard[];
    } catch (err) {
      this._dashboards = [];
    }
  }

  private async _loadPage(): Promise<void> {
    try {
      const { views } = await this._load(this._urlPath);
      this._isGrid = views.find(this._isOpen)?.type === GRID_TYPE;
    } catch (err) {
      // The button tells what is wrong
    }
  }

  private _isOpen(view: any, index: number): boolean {
    const page = decodeURIComponent(window.location.pathname.split('/')[2] || '0');
    return view.path === page || String(index) === page;
  }

  private _load(url: string): Promise<any> {
    return this.hass.callWS({
      type: 'lovelace/config',
      // eslint-disable-next-line @typescript-eslint/camelcase
      url_path: url === DEFAULT_DASHBOARD ? null : url,
      force: true,
    });
  }

  private _save(url: string, config: any): Promise<any> {
    return this.hass.callWS({
      type: 'lovelace/config/save',
      // eslint-disable-next-line @typescript-eslint/camelcase
      url_path: url === DEFAULT_DASHBOARD ? null : url,
      config,
    });
  }

  private async _run(action: () => Promise<void>): Promise<void> {
    this._error = undefined;
    this._progress = 'One moment, your cards are being arranged…';
    try {
      await action();
    } catch (err) {
      const message = err?.message || String(err);
      this._error =
        err?.code === 'not_supported' || /not supported/i.test(message)
          ? 'This dashboard is in YAML mode. Home Assistant can not save changes to it.'
          : `Nothing was changed. ${message}`;
    }
    this._progress = undefined;
  }

  private _convertPage(): Promise<void> {
    return this._run(async () => {
      const url = this._urlPath;
      const config = await this._load(url);
      const views: any[] = config.views || [];
      const pages = views.map((view, index) => ({ view, index })).filter(({ view }) => hasConverter(view));
      const { view, index } = pages.find(item => this._isOpen(item.view, item.index)) || pages[0] || {};

      if (!view) {
        throw new Error('Save the page first, then try again.');
      }

      const notes = new Set<string>();
      const copy = await convertView(this.hass, this.shadowRoot!, view, notes);
      // A copy of a copy does not get a second suffix
      const isGrid = view.type === GRID_TYPE;
      const title = (view.title || view.path || 'Page').replace(/ \(copy( \d+)?\)$/, '');
      const base = `${(view.path || `page-${index}`).replace(/-copy(-\d+)?$/, '')}-${isGrid ? 'copy' : 'drag-grid'}`;
      const paths = new Set(views.map(item => item.path));
      let number = 1;
      while (paths.has(number > 1 ? `${base}-${number}` : base)) {
        number++;
      }
      const path = number > 1 ? `${base}-${number}` : base;
      copy.path = path;
      copy.title = `${title} (${isGrid ? 'copy' : 'Drag Grid'}${number > 1 ? ` ${number}` : ''})`;

      // Cards can take a while, do not overwrite what was saved in the meantime
      const current = await this._load(url);
      if (JSON.stringify(current) !== JSON.stringify(config)) {
        throw new Error('The dashboard was changed in the meantime. Please try again.');
      }

      const newViews = [...views];
      newViews.splice(index!, 1, cleanView(view), copy);
      await this._finish(url, { ...config, views: newViews }, `/${url}/${path}`, notes);
    });
  }

  private _createDashboard(): Promise<void> {
    return this._run(async () => {
      const url = this._urlPath;
      const notes = new Set<string>();
      let config: any = { views: [{ title: 'Home', path: 'home', type: GRID_TYPE, cards: [] }] };

      if (this._source) {
        const source = await this._load(this._source);
        const views: any[] = [];
        for (const [index, view] of source.views.entries()) {
          this._progress = `Page ${index + 1} of ${source.views.length} is being arranged…`;
          if (isStrategy(view)) {
            notes.add(`The page "${view.title || index + 1}" is not included, Home Assistant fills it automatically.`);
          } else {
            // eslint-disable-next-line no-await-in-loop
            views.push(await convertView(this.hass, this.shadowRoot!, view, notes));
          }
        }
        if (!views.length) {
          throw new Error('This dashboard has no pages that can be copied.');
        }
        config = replaceLinks({ ...source, views }, this._source, url);
      }

      if (!isStrategy(await this._load(url))) {
        throw new Error('This dashboard already has pages.');
      }
      await this._finish(url, config, `/${url}/${config.views[0].path || 0}${this._source ? '' : '?edit=1'}`, notes);
    });
  }

  private async _finish(url: string, config: any, page: string, notes: Set<string>): Promise<void> {
    const helpers = await (window as any).loadCardHelpers();
    await this._save(url, config);
    // The dashboard loads the new pages first, on a slow connection this takes longer
    await this._load(url);
    await new Promise(resolve => setTimeout(resolve, 1000));
    openPage(page);
    if (notes.size) {
      helpers.showAlertDialog(document.querySelector('home-assistant'), {
        title: 'Your copy is ready',
        text: [...notes].join(' '),
      });
    }
  }

  static get styles(): CSSResult {
    return css`
      .content {
        padding: 16px;
      }

      h2 {
        margin: 0 0 8px;
        font-size: 20px;
        font-weight: 500;
      }

      p {
        margin: 0 0 16px;
        line-height: 1.5;
      }

      .hint {
        color: var(--secondary-text-color);
      }

      .error {
        margin: 16px 0 0;
        color: var(--error-color);
      }

      label {
        display: block;
        margin-bottom: 16px;
        font-weight: 500;
      }

      select {
        display: block;
        box-sizing: border-box;
        width: 100%;
        max-width: 400px;
        height: 44px;
        margin-top: 4px;
        padding: 0 8px;
        border: 1px solid var(--secondary-text-color);
        border-radius: 8px;
        background: var(--card-background-color);
        color: var(--primary-text-color);
        font: inherit;
        font-weight: 400;
      }

      button {
        height: 40px;
        padding: 0 16px;
        border: 2px solid currentColor;
        border-radius: 20px;
        background: transparent;
        color: var(--primary-text-color);
        font: inherit;
        font-weight: 500;
        cursor: pointer;
      }

      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
    `;
  }
}

// A new dashboard shows the converter, until it is replaced by the pages
class DragGridStrategy extends HTMLElement {
  public static getCreateSuggestions(): any {
    return { title: 'Drag Grid', icon: 'mdi:view-dashboard-edit' };
  }

  public static async generate(): Promise<any> {
    return {
      views: [{ title: 'Drag Grid', path: 'start', cards: [{ type: CONVERTER_TYPE, mode: 'dashboard' }] }],
    };
  }
}
customElements.define('ll-strategy-dashboard-drag-grid', DragGridStrategy);

const register = (list: string, entry: any): void => {
  const target = window as any;
  target[list] = target[list] || [];
  target[list].push({ documentationURL: DOCUMENTATION, ...entry });
};

register('customCards', {
  type: 'drag-grid-converter',
  name: 'Convert to Drag Grid',
  description:
    'Makes a copy of this page that you can arrange with drag and drop. Duplicates pages that already use Drag Grid.',
  // The button must not work in the card picker
  preview: false,
});

register('customStrategies', {
  type: 'drag-grid',
  strategyType: 'dashboard',
  name: 'Drag Grid',
  description: 'Arrange cards with drag and drop. Start empty, or with a copy of a dashboard.',
});
