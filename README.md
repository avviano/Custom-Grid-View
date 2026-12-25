<h1 align="center">
<picture><!-- ha-marketplace:exclude-start -->
<source media="(prefers-color-scheme: dark)" srcset="images/logo-dark.png">
<source media="(prefers-color-scheme: light)" srcset="images/logo-light.png">
<!-- ha-marketplace:exclude-end --><img src="images/logo-neutral.png" alt="Drag Grid" width="360"></picture>
</h1>

<p align="center">Arrange once. Fits every screen.</p>

A drag and drop view for Home Assistant dashboards.

* Drag cards to any place in the grid and change their size
* Arrange your cards once, tablets and phones get a matching layout automatically
* Not happy with the automatic layout? Save a separate one for your phone or tablet
* Saved in your dashboard, no extra integration needed

![Cards are moved and resized with the mouse, then the layout is saved](images/demo.gif)

Based on [zsarnett/Custom-Grid-View](https://github.com/zsarnett/Custom-Grid-View) by Zack Barett, which was archived in December 2022. Until version 0.0.7 this project had the same name. Your existing `custom:grid-dnd` dashboards keep working.

* [Install](#install)
* [Get updates](#get-updates)
* [Update from the original version](#update-from-the-original-version)
* [Use the view](#use-the-view)
* [Known issues](#known-issues)

## Changes in 0.1.1

* Pictures in the readme show how the view works. The view itself is the same as in 0.1.0

## Changes in 0.1.0

* **Convert to Drag Grid**: a card that makes a copy of an existing page, so you do not have to build it again. It also duplicates pages that already use Drag Grid
* **Settings > Dashboards > Add dashboard** has an entry for Drag Grid. Start with an empty page, or with a copy of a dashboard
* The bar with **Save Layout** has another shade of grey as long as you have changes that are not saved. This replaces the pulsing button
* The buttons in the bar have the same shape as the buttons of Home Assistant
* Badges at the top of the page are no longer as wide as the page
* A card that you copy and paste on the same page no longer hides the original

## Changes in 0.0.9

* Saving on a phone or tablet no longer replaces your layout for wide screens. Each screen size can have its own layout
* **Reset** brings back the automatic layout on a phone or tablet

## Changes in 0.0.8

* The project is now called **Drag Grid** and has a logo. The view itself is the same as in 0.0.7, you do not have to change your dashboards.

## Changes in 0.0.7

* You can move cards again after you saved the layout, without reloading the page
* **Add card** is a clear button next to **Save Layout**, it replaces the small plus sign in the lower right corner
* The bar with both buttons stays visible while you scroll, except on low screens like a phone in landscape

## Changes in 0.0.6

* **Save Layout** is a real button again, below the **Done** button of Home Assistant
* The button pulses while you have changes that are not saved
* The place where a card will land is shown in a neutral gray that follows your theme, light or dark

## Changes in 0.0.5

* The view is no longer blank on phones until you rotate them
* Cards stay where you dropped them after you save and reload
* Cards keep their own place when you add or delete another card
* The layout is no longer lost when you reload while editing and save without moving a card
* Cards of different heights no longer overlap on smaller screens
* New cards go to a free place and do not move the others

The fixes for the grid itself are also part of the original [Lit-Grid-Layout](https://github.com/zsarnett/Lit-Grid-Layout), merged by its author in [pull request #28](https://github.com/zsarnett/Lit-Grid-Layout/pull/28).

## Install

Do you already use the original version? Then follow [Update from the original version](#update-from-the-original-version) instead.

### With the Marketplace (recommended)

The Marketplace is part of Home Assistant 2026.11 and newer. To add a project from a link, it needs a connected GitHub account. Home Assistant asks you to connect one if needed.

1. Go to **Settings** > **Marketplace**.
2. Select **Add from link** in the upper-right corner.
3. Under **GitHub link**, enter `https://github.com/avviano/drag-grid` and select **Add**. If you are asked for a type, choose **Dashboard**.
4. Open the project, select **Install**, and select **Install** again.
5. Reload your browser.

The Marketplace adds the dashboard resource for you and shows when an update is available.

Home Assistant 2026.10 and older have no Marketplace. Use the manual installation below, or add the same link as a custom repository of the type **Dashboard** if you have HACS.

### Manually

1. Download `grid-view.js` from the [latest release](https://github.com/avviano/drag-grid/releases/latest).
2. Copy the file to the `www` folder in your Home Assistant configuration folder. If you had to create the `www` folder, restart Home Assistant.
3. Go to **Settings** > **Dashboards**, open the three dots menu, and select **Resources**.
4. Add the resource `/local/grid-view.js?v=0.1.1` with the type **JavaScript module**.
5. Reload your browser.

### Resources in YAML

If you manage your dashboard resources in YAML, add the resource yourself:

```yaml
resources:
  # Installed with the Marketplace
  - url: /local/community/drag-grid/grid-view.js?v=0.1.1
    type: module
```

For a manual installation, use `/local/grid-view.js?v=0.1.1`.

Did you install version 0.0.7 or older with the Marketplace? Then the folder keeps its old name, use `/local/community/Custom-Grid-View/grid-view.js?v=0.1.1`.

## Get updates

New versions appear under **Settings** > **Updates**. For projects added from a link, Home Assistant checks every 48 hours and needs a connected GitHub account. To check right away, open the project in the Marketplace, open the three dots menu, and select **Refresh information**.

## Update from the original version

Your layouts are saved in your dashboards, not in this project. They stay when you replace the original version. Still, make a backup of Home Assistant first.

Not sure how you installed it? Go to **Settings** > **Dashboards**, open the three dots menu, select **Resources**, and look for `grid-view.js`:

| Resource | Installed with | Follow |
|---|---|---|
| `/local/community/Custom-Grid-View/grid-view.js` or `/hacsfiles/Custom-Grid-View/grid-view.js` | Marketplace or HACS | [Option A](#option-a-installed-with-the-marketplace-or-hacs) |
| `/local/grid-view.js` | Copied by hand | [Option B](#option-b-copied-by-hand) |

### Option A: installed with the Marketplace or HACS

The original and Drag Grid provide the same view type, so uninstall the original first.

1. Go to **Settings** > **Marketplace** > **Installed** and open the original project from `zsarnett`.
2. Open the three dots menu, select **Uninstall**, and confirm. Your dashboards show an error until you finish the next step. Do not edit them in the meantime.
3. Install Drag Grid [with the Marketplace](#with-the-marketplace-recommended).

### Option B: copied by hand

You can switch to the Marketplace or replace the file.

**Switch to the Marketplace (recommended, you get updates)**

1. Install Drag Grid [with the Marketplace](#with-the-marketplace-recommended).
2. Go to **Settings** > **Dashboards**, open the three dots menu, and select **Resources**.
3. Delete the old resource `/local/grid-view.js`. Keep the one with `/community/` in its path.
4. Reload your browser. When everything works, you can delete the old file from your `www` folder.

**Replace the file**

1. Download `grid-view.js` from the [latest release](https://github.com/avviano/drag-grid/releases/latest) and overwrite the file in your `www` folder.
2. Change the resource to `/local/grid-view.js?v=0.1.1`. Without a new address, browsers can keep the old file for weeks.
3. Reload your browser.

### After the update

* Check that `grid-view.js` is in the list of resources only once.
* If your phone still shows the old version, close the Home Assistant app completely and open it again. If that does not help, reset the frontend cache in the app settings.
* Cards that never had a saved position can move. Arrange them once and save the layout.

## Use the view

### Convert a page that you already have

You get a copy that you can arrange, the original page stays as it is. This works for the Sections, Masonry, Sidebar and Panel layouts.

1. Open the page and select **Edit dashboard**.
2. Add the card **Convert to Drag Grid**. You find it with the search under **By card**.
3. Select **Save**, then **Done**.
4. Select **Convert this page** on the card. The copy opens after a few seconds, and the card is gone.

Tablets and phones show the cards in the order of the original page. Do you want them to follow your new arrangement? Edit the copy on that device, select **Reset** and then **Save Layout**.

Does the page already use Drag Grid? Then the card offers **Duplicate this page**, and you get an exact copy with all positions and sizes.

Not included are pages and sections that Home Assistant fills automatically, and the background of a section.

### Make a new dashboard

1. Open **Settings > Dashboards** and select **Add dashboard**.
2. Select **Drag Grid** under **Community dashboards** and create the dashboard.
3. Open it, and choose an empty page or a copy of one of your dashboards.

### Change a page in YAML

1. Open your dashboard, select **Edit dashboard**, and open the settings of the view.
2. Open the three dots menu and select **Edit in YAML**.
3. Set the type of the view and save. This changes the page itself, so make a copy of it first.

   ```yaml
   type: custom:grid-dnd
   ```

Example of a new view:

```yaml
title: Home
path: home
type: custom:grid-dnd
cards: []
```

### Arrange cards

1. Open the dashboard in a window that is at least 1200 pixels wide. This is your main layout, all smaller screens are arranged from it.
2. Select **Edit dashboard**.
3. Drag cards to move them. Drag the lower-right corner of a card to change its size.
4. Select **Save Layout** in the upper-right corner of the view, then **Done**. The bar behind the button has another shade of grey as long as you have changes that are not saved.

### Phones and tablets

![The same page on a computer and on a phone](images/screens.png)

You do not have to do anything, smaller screens are arranged automatically. If you want a different order there, edit the dashboard on that device and save the layout. It is used for this screen size only, your main layout stays as it is.

* **Reset** goes back to the automatic layout. Select **Save Layout** afterwards to keep it.
* Cards that you add later are placed at the bottom of a layout that you saved for a phone or tablet.
* A phone in portrait and in landscape are two screen sizes, each can have its own layout.

The view adds a `layout` with the positions to your view, `layouts` if you saved one for a smaller screen, and a `layout` with a key to every card. Keep these entries when you edit the YAML, otherwise cards lose their place.

## Known issues

* You can not have empty space above a card
* The placeholder is not always aligned correctly while you drag
* Some cards do not support resizing
* The grid is made for dashboards that you edit in Home Assistant. Dashboards in YAML mode can not save a layout.

Did you find another bug? [Open an issue](https://github.com/avviano/drag-grid/issues/new/choose) and fill in the form. The most helpful details are your Home Assistant version, your browser or device, and the YAML of the view, including its `layout` entries. Issues are public, so remove private details first.

## Credits

[Zack Barett (@zsarnett)](https://github.com/zsarnett) created this view and the grid behind it, [Lit-Grid-Layout](https://github.com/zsarnett/Lit-Grid-Layout). The project uses the license of the original, see [LICENSE](LICENSE).

Drag Grid is maintained by [@avviano](https://github.com/avviano), with the help of [Claude](https://claude.ai) by Anthropic.

Do you like Drag Grid? You can [buy me a coffee](https://buymeacoffee.com/avviano), or [sponsor Zack](https://github.com/sponsors/zsarnett) for the original work.
