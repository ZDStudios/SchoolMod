# MathspaceMod

A Chrome extension (Manifest V3) that restyles [Mathspace](https://mathspace.co) with switchable themes, in the spirit of BetterSEQTA+.
It's plain JS and CSS with no build step.

**Visual changes only.** MathspaceMod doesn't read or change questions or answers, doesn't automate anything, doesn't collect or send data and makes no network requests. Its only permission is `storage`, for your settings.

## Install (developer mode)

1. Download or clone this folder.
2. Open `chrome://extensions` in Chrome (Edge: `edge://extensions`).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select this folder (the one containing `manifest.json`).
5. Pin MathspaceMod from the puzzle-piece menu, open Mathspace and pick a theme from the popup.

After editing any file, click the ↻ reload button on the extension's card in `chrome://extensions`, then refresh the Mathspace tab.

## Features

Everything is click-to-pick by default: no colour codes and no JSON. Turning on **Advanced mode** (bottom of the settings page) adds the tinkering tools.

| Where | Simple (default) | Advanced mode adds |
|---|---|---|
| Popup | On/off, light/dark, 8 themes, background fade + strength, top bar style, highlight colour dots, writing style, roundness, "My character" button | Recolour-purple and debug switches |
| Settings page | Pick a look, **Make your own theme** (light/dark + favourite colour + how colourful), background fade (presets, style, direction, your own two colours), **top bar** style and colour, **your character**, background picture (upload), hide things | Exact colour codes with contrast checks, picture links, theme import/export (JSON), contrast guard, diagram mode, debug |
| Themes | Light, Dark, AMOLED Black, Midnight Blue, Forest, Sunset, Pastel, My theme | |
| Fades | Accent, Aurora, Sunset, Ocean, Forest, Candy, Ember or your own two colours, on top of any theme | |
| Top bar | Match theme, See-through (frosted), Accent, Gradient, or any colour. Text and icons on it always stay readable | |
| Characters | Up to 12 **named characters**, each built from parts (skin, face, eyes, mouth, hair and hats, extras, clothes, background) or **your own picture** (centre-cropped to a circle, with a zoom slider). Make, rename, copy, delete. Switch between them in the popup, the settings page or the Mathspace shop | |

**Your character** replaces your Mathspace avatar on the page:
- the round picture at the right of the top bar
- the leaderboard "You" row and the coin pill in the shop window. Both are round `<div>`s with a background picture on the live site.
- anywhere else the same avatar picture appears

Shop items are never replaced, even the one for your current avatar. Instead, each saved character gets a tile at the top of the shop's Avatars list, showing "Active" or "Use":
- Clicking a tile switches that character on.
- Clicking the active tile switches back to your Mathspace avatar.
- These tiles only change MathspaceMod's own setting. Nothing on Mathspace is equipped or bought.

While one of your characters is showing, Mathspace's own active tile has its label hidden, so only one tile says "Active".

If you equip a different Mathspace avatar, MathspaceMod notices the top-bar picture changed and switches your custom character off, so you see the avatar you picked. Pick your character again any time.
- To notice the change, it keeps the last-seen avatar's file path in `chrome.storage.local` (`msmodRealAvatar`).
- Pictures are compared by file path only, because Mathspace serves the same avatar from a CDN and from the main site.

The selectors for this, checked on the live site, are in `selectors.js` (`shopAvatarList`, `avatarExclude`). The picture is drawn locally as an SVG (or is your uploaded picture) and only you can see it.

Changes apply instantly, with no page reload. The content script listens to `chrome.storage.onChanged`.

## Extras

- **Confetti:** a short burst when Mathspace shows "Correct!" (or "That's correct"). Turn it off in the popup or under Hide things.
  - It only notices that text appearing on the page; it never reads or changes your answer.
  - The confetti layer can't be clicked.
  - It's skipped when your computer asks for reduced motion, and for answers already on screen when the page loads.
- **Your Mathspace background** (the jungle, or ones bought with coins): choose in the popup or under Background picture.
  - **Hide:** the theme colour or fade shows instead.
  - **Show:** left exactly as it is.
  - **Show + fade:** your fade is laid over it (or a light theme-coloured dim, if no fade is picked).

## How it works

Mathspace is a React app with generated class names (`css-1x2y3z`) that change between deploys, so MathspaceMod never targets them. It uses two layers:

1. **Colour tagging (automatic).** `content.js` reads each element's *original* computed colours and tags it:
   - a white card gets `data-msmod-bg="surface"`
   - grey text gets `data-msmod-fg="muted"`
   - Mathspace purple gets `data-msmod-bg="brand"`, and so on.

   The stylesheet maps those tags to the theme's CSS variables. Coloured backgrounds, images and gradients are left alone, and so is the text on top of them. That keeps green/red feedback and illustrations intact. A `MutationObserver` tags new content before it's painted.
2. **Stable selectors (`src/selectors.js`).** Semantic parts are styled through tags, ARIA roles, `data-testid` and partial class names:
   - inputs, menus, dialogs, tooltips and tables
   - the maths input cursor
   - the question area (diagrams get a light backing in dark themes so black lines stay visible)
   - background art and the declutter cards

Switching themes only swaps CSS variables. Nothing is re-scanned.

### Contrast

`deriveTheme()` in `src/themes.js` adjusts colours before they reach the page:
- It pushes text to at least 7:1 against the page, card and chip backgrounds.
- It pushes muted text and links to at least 4.5:1.
- It picks black or white for text on the accent colour.

All built-in themes pass without adjustment, except Pastel's link colour, which is nudged slightly darker. Custom themes are corrected the same way, and the options page shows each ratio.

**Gradients** are laid over the theme's page colour at the chosen strength. The strength is capped per theme so the blended page stays on the theme's light or dark side and the theme's own text keeps 7:1 on it. If it's capped, the popup tells you.

**Contrast guard** (on by default) is a final check on the real page:
- After theming, every piece of text is compared with the colour actually behind it. Translucent layers are blended in.
- Anything under 4.5:1 (3:1 for large text) is pushed lighter or darker until it passes, keeping its hue. That's why orange or red text stays orange or red, just readable.
- Text over photos or unknown gradients is skipped.

**Bars and washes.**
- Full-width bars and full-height side rails, such as the "Submit step" bar and the task page's right rail, become frosted glass when a fade or picture is on, so it runs edge to edge.
- Faint see-through white washes across the whole width are removed. On the dashboard, one sat behind the banner and turned into a dark box.

**Top bar.** It's found by position and shape, not class names: full width, 36–130px tall, at the very top of the page, with either a background of its own or a `<nav>`/`<header>` tag. Mathspace's dashboard bar is see-through. Its text is re-tagged so it follows the chosen bar style.

**Fades.** White fade bands are repainted with theme colours. This covers the sticky question header, the bottom "Submit step" bar and any white glow, whether it's done with gradients, white box-shadows or `::before`/`::after` overlays.

**Diagrams.** In dark themes, SVG diagrams get their dark lines and labels recoloured and large white panels darkened. Coloured shapes and white labels on them are kept. Options → Advanced can switch this to "keep original colours on a light panel" instead.

## Files

```
manifest.json
src/
  selectors.js     ← every DOM selector, in one place
  themes.js        ← theme JSON, colour maths, settings schema + validation, theme builder, top bar styles
  character.js     ← "make your own character" parts and SVG renderer
  override-css.js  ← builds the override stylesheet from the selectors
  content.js       ← engine: style injection, colour tagging, observer, declutter, debug panel
  store.js         ← popup/options storage helpers
popup/             ← toolbar popup
options/           ← full settings page
icons/
```

## Fixing broken selectors (debug mode)

When Mathspace changes its markup, a selector may stop matching. To find and fix it:

1. Turn on **Advanced mode** (bottom of the settings page), then **Debug** in the popup. A panel appears in the bottom-left of Mathspace.
2. Each selector group has a coloured dashed outline on the page and a match count in the panel. Expand a group to see the count for every individual selector. **0 matches is shown in red.**
3. Hover a group's row to flash its matches yellow. Use the checkboxes to show or hide outlines per group. The *Colour tags* checkbox outlines everything the automatic tagger touched.
4. Click **Inspect**, then click any element. The panel shows:
   - its tag, `role`, `aria-*` and `data-*` attributes and classes
   - which groups it matched and which colour tags it got
   - its ancestors

   Use these to write a better selector in `src/selectors.js`. Inspect mode blocks the click, so nothing on the page is triggered.
5. **Copy report** copies the per-selector counts, plus the picked element's structure if you picked one. Paste it into an issue or chat. The report never includes page text, and numbers in the URL path are masked.

The tagger itself may be the problem: a card might stay white, or text might be the wrong colour. In that case, Inspect the element and look at `tags` and `original bg class`, which shows what the tagger decided from the original colours.

Invalid selectors are skipped and listed in red at the top of the panel, so one typo can't break the whole theme.

## Theme JSON format

```json
{
  "format": "mathspace-mod-theme",
  "version": 1,
  "name": "Ocean",
  "mode": "dark",
  "bg": "#0b1a2a",
  "surface": "#12263a",
  "surface2": "#1a3149",
  "text": "#e6f1ff",
  "muted": "#9db4cc",
  "accent": "#4fd1c5",
  "border": "#264563",
  "radius": 12,
  "font": "",
  "shadow": "0 1px 2px rgba(0,0,0,.45), 0 8px 24px rgba(0,0,0,.35)"
}
```

- Colours can be hex or `rgb()`.
- `mode` is worked out from `bg` on import.
- `font` must be a plain font-family list. `""` means Mathspace's own font.
- `shadow` must be a plain `box-shadow` value: no `url()` and no `var()`.
- Unknown keys are ignored. Invalid values fall back to defaults, and you get a note explaining why.

## Storage and privacy

- Settings live in `chrome.storage.sync`, so they follow your Chrome profile.
- An uploaded background image is compressed to WebP and kept in `chrome.storage.local`. It's too big for sync and never leaves your computer.
- Character pictures are also kept in `chrome.storage.local`, keyed by character id, in two libraries:
  - `msmodAvatarLib`: 256px cropped circles, around 5–20 KB each
  - `msmodAvatarSrcLib`: 640px copies, so zoom can be changed later

  The character list itself (names and parts) is in sync settings. Deleting a character removes its pictures. "Start over" removes them all.
- While you drag a colour picker or slider, a short-lived preview goes to `chrome.storage.local`, so Chrome's sync write limit isn't hit. It's committed to sync when you let go.
- If you use a background image **URL**, your browser loads that image from that website, like any web image. Uploading avoids this.
- Declutter finds cards by their fixed headings ("Leaderboard", "Shop" …). Matching happens on the page and nothing is stored.

## Troubleshooting

- **Nothing changes.**
  - Check the switch in the popup and refresh the tab.
  - With Debug on, the first line of the panel says whether the stylesheet is active.
  - If it says *NOT applied*, the page is blocking injected styles. Please report it.
- **A background URL doesn't show.** Mathspace's security policy may block images from other sites. Upload the image instead.
- **A card didn't hide.** Turn on Debug and check *Declutter matches*. If the count is 0, the heading text probably changed. Update `titles` in `selectors.js`.
- **Maths looks wrong with a custom font.** Maths and icon fonts are excluded through `fontExclude` in `selectors.js`. Add the offending element's selector there.

## Developing without the live site

Two rough stand-ins run the real engine through a `chrome.storage` stub. Their control bars let you switch themes, gradients, debug and declutter.
- `dev/mock-dashboard.html` copies the dashboard: hashed class names, a jungle art layer, white cards, the purple brand colour and a question with a diagram.
- `dev/mock-task.html` copies a task page:
  - a white sticky question header with a `::after` fade
  - a bottom bar that fades in with a white glow
  - a map SVG with a grey label and a navy scale bar
  - deliberately faint hint text

```powershell
python dev/serve.py
```

Then open http://127.0.0.1:8765/dev/mock-dashboard.html or http://127.0.0.1:8765/dev/mock-task.html. The server disables caching, so a refresh always picks up edits. The `dev/` folder isn't used by the extension.

## Status

Built against the dashboard layout and refined from screenshots. Dark is the first tuned theme. Selectors for the question workspace, textbook and modals are informed guesses until checked on the live site with debug mode.
