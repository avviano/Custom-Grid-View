# Drag and Drop Grid View

A dashboard view for Home Assistant. Drag cards to any place in a grid and change their size.

This is a fork of [zsarnett/Custom-Grid-View](https://github.com/zsarnett/Custom-Grid-View), which was archived in December 2022. It fixes bugs in the original version 0.0.4. Your existing `custom:grid-dnd` dashboards keep working.

* [Install](#install)
* [Get updates](#get-updates)
* [Update from the original version](#update-from-the-original-version)
* [Use the view](#use-the-view)
* [Known issues](#known-issues)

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
3. Under **GitHub link**, enter `https://github.com/avviano/Custom-Grid-View` and select **Add**. If you are asked for a type, choose **Dashboard**.
4. Open the project, select **Install**, and select **Install** again.
5. Reload your browser.

The Marketplace adds the dashboard resource for you and shows when an update is available.

Home Assistant 2026.10 and older have no Marketplace. Use the manual installation below, or add the same link as a custom repository of the type **Dashboard** if you have HACS.

### Manually

1. Download `grid-view.js` from the [latest release](https://github.com/avviano/Custom-Grid-View/releases/latest).
2. Copy the file to the `www` folder in your Home Assistant configuration folder. If you had to create the `www` folder, restart Home Assistant.
3. Go to **Settings** > **Dashboards**, open the three dots menu, and select **Resources**.
4. Add the resource `/local/grid-view.js?v=0.0.7` with the type **JavaScript module**.
5. Reload your browser.

### Resources in YAML

If you manage your dashboard resources in YAML, add the resource yourself:

```yaml
resources:
  # Installed with the Marketplace
  - url: /local/community/Custom-Grid-View/grid-view.js?v=0.0.7
    type: module
```

For a manual installation, use `/local/grid-view.js?v=0.0.7`.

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

The original and this fork use the same folder, so uninstall the original first.

1. Go to **Settings** > **Marketplace** > **Installed** and open the original project from `zsarnett`.
2. Open the three dots menu, select **Uninstall**, and confirm. Your dashboards show an error until you finish the next step. Do not edit them in the meantime.
3. Install this fork [with the Marketplace](#with-the-marketplace-recommended).

### Option B: copied by hand

You can switch to the Marketplace or replace the file.

**Switch to the Marketplace (recommended, you get updates)**

1. Install this fork [with the Marketplace](#with-the-marketplace-recommended).
2. Go to **Settings** > **Dashboards**, open the three dots menu, and select **Resources**.
3. Delete the old resource `/local/grid-view.js`. Keep the one with `/community/` in its path.
4. Reload your browser. When everything works, you can delete the old file from your `www` folder.

**Replace the file**

1. Download `grid-view.js` from the [latest release](https://github.com/avviano/Custom-Grid-View/releases/latest) and overwrite the file in your `www` folder.
2. Change the resource to `/local/grid-view.js?v=0.0.7`. Without a new address, browsers can keep the old file for weeks.
3. Reload your browser.

### After the update

* Check that `grid-view.js` is in the list of resources only once.
* If your phone still shows the old version, close the Home Assistant app completely and open it again. If that does not help, reset the frontend cache in the app settings.
* Cards that never had a saved position can move. Arrange them once and save the layout.

## Use the view

### Change a view to the grid

Try it with a copy of your view first.

1. Open your dashboard, select **Edit dashboard**, and open the settings of the view.
2. Open the three dots menu and select **Edit in YAML**.
3. Set the type of the view and save:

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

1. Open the dashboard in a window that is at least 1200 pixels wide. If you save on a smaller screen, the smaller layout replaces your saved layout.
2. Select **Edit dashboard**.
3. Drag cards to move them. Drag the lower-right corner of a card to change its size.
4. Select **Save Layout** in the upper-right corner of the view, then **Done**. The button pulses as long as you have changes that are not saved.

The view adds a `layout` with the positions to your view, and a `layout` with a key to every card. Keep these entries when you edit the YAML, otherwise cards lose their place.

## Known issues

* You can not have empty space above a card
* The placeholder is not always aligned correctly while you drag
* Some cards do not support resizing
* The grid is made for dashboards that you edit in Home Assistant. Dashboards in YAML mode can not save a layout.

Did you find another bug? [Open an issue](https://github.com/avviano/Custom-Grid-View/issues/new/choose) and fill in the form. The most helpful details are your Home Assistant version, your browser or device, and the YAML of the view, including its `layout` entries. Issues are public, so remove private details first.

## Credits

[Zack Barett (@zsarnett)](https://github.com/zsarnett) created this view and the grid behind it, [Lit-Grid-Layout](https://github.com/zsarnett/Lit-Grid-Layout). If you like the view, you can [sponsor him](https://github.com/sponsors/zsarnett). The project uses the license of the original, see [LICENSE](LICENSE).

This fork is maintained by [@avviano](https://github.com/avviano), with the help of [Claude](https://claude.ai) by Anthropic.
