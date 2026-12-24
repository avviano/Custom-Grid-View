# Drag and Drop Grid Custom View

> This is a fork of [zsarnett/Custom-Grid-View](https://github.com/zsarnett/Custom-Grid-View) by [@zsarnett](https://github.com/sponsors/zsarnett), who created this view and archived it in December 2022. The fork fixes bugs, the way you use the view is the same.

## Changes in 0.0.5

* The view is no longer blank on phones until you rotate them
* Cards stay where you dropped them after you save and reload
* Cards keep their own place when you add or delete another card
* The layout is no longer lost when you reload while editing and save without moving a card
* Cards of different heights no longer overlap on smaller screens
* New cards go to a free place and do not move the others

## Arrange cards

1. Open the dashboard in a window that is at least 1200 pixels wide. If you save on a smaller screen, the smaller layout replaces your saved layout.
2. Choose **Edit dashboard** and drag the cards.
3. Select **Save Layout** at the top of the view, then **Done**.

## Installation
### Installation with `hacs`

1. Make sure the [HACS](https://github.com/custom-components/hacs) component is installed and working.
2. Add https://github.com/avviano/Custom-Grid-View as a custom repository
3. Add the configuration to your `ui-lovelace.yaml`

   ```yaml
   resources:
     - url: /hacsfiles/Custom-Grid-View/grid-view.js
       type: module
   ```

4. Refresh home-assistant.  

### Manual Installation

1. Download the `grid-view.js` file [Custom Drag and Drop Grid View](https://github.com/avviano/Custom-Grid-View/releases)
2. Place the file in your `config/www` folder
3. Add a resource to your Lovelace Dashboard

   ```yaml
   title: Home
   resources:
     - url: /local/grid-view.js
       type: module
   ``` 

## How to use

To change the view to use Drag and Drop Grid, update the Lovelace YAML for that view and add

```yaml
type: custom:grid-dnd
```

### Example

```yaml
path: default_view
type: 'custom:grid-dnd'
title: Home
cards: []
```

> :warning: **I recommend copying your view and modifying the copy instead of modifying your existing dashboard**

> :warning: **Users using YAML mode only will not have a good time :)**

### Notes

* This is not the finished version
* This version is not the best version
* This view is bound to change and have breaking changes
* This will add a large amount of YAML to your view. `layout: {}`
* This will add a key to every card.
* Again its not perfect and I will try to update this version as I find better ways.


* I have built the everything that this code is using. ie. Lit-Grid-Layout
   * This means I have complete control over the changes which is good
   * This also means it may not be the best yet. I am still learning even after 2 years of working with Home Assistant. I will try to perfect the code as you all and myself test this view
 


** PLEASE BE PATIENT WITH ME ON THIS :smile: **

Add any bugs that you find as issues in this repo. 

THANK YOU!

Consider Sponsoring me as this helps me find the time to develop this! Thank you: https://github.com/sponsors/zsarnett


Known Issues:

* You can not have empty space above a card
* Sometimes the place holder isn't aligned correctly
* Some Cards do not support resizing
