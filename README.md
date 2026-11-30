<div align="center">

<img src="brand/png/banner.png" alt="SchoolMod — themes and upgrades for SEQTA Learn, Mathspace and Education Perfect" width="100%">

<br>

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-89b4fa?style=flat-square&labelColor=1e1e2e)](extension/manifest.json)
[![Chrome & Edge](https://img.shields.io/badge/Chrome%20%26%20Edge-supported-a6e3a1?style=flat-square&labelColor=1e1e2e)](#install)
[![No build step](https://img.shields.io/badge/build%20step-none-b4befe?style=flat-square&labelColor=1e1e2e)](CONTRIBUTING.md#-development-setup)
[![MIT](https://img.shields.io/badge/license-MIT-fab387?style=flat-square&labelColor=1e1e2e)](LICENSE)

</div>

SchoolMod is a browser extension that makes the sites you use every school day nicer to look at and easier to use. One install covers **SEQTA Learn**, **Mathspace** and **Education Perfect**.

It only changes how pages look. It never reads or touches your schoolwork, and it doesn't track you.

## SEQTA Learn, before and after

<table>
<tr>
<td width="50%"><img src="brand/screenshots/seqta-before.png" alt="SEQTA Learn dashboard as it normally looks"></td>
<td width="50%"><img src="brand/screenshots/seqta-dashboard.png" alt="The same dashboard with SchoolMod's Mocha theme"></td>
</tr>
<tr>
<td align="center"><sub>SEQTA as it comes</sub></td>
<td align="center"><sub>With SchoolMod (Mocha theme)</sub></td>
</tr>
</table>

<img src="brand/screenshots/seqta-timetable.png" alt="SEQTA timetable with SchoolMod: dark theme, subject colours unchanged, bell countdown in the header">

<sub>Your subject colours stay exactly as you picked them. Names in these screenshots have been replaced.</sub>

## What it does

### SEQTA Learn

- **Five themes:** Mocha, Latte, AMOLED, Ocean, or SEQTA's own look. Plus ten accent colours.
- **Bell countdown:** a live pill in the header showing the current period and time left (`Period 3 · 12:34`). Built in for Trinity College; [other schools can be added](extension/sites/seqta/bells.js).
- **Compact menu** and **rounded cards**.
- **Hide clutter:** turn off the Message of the Day and Sentence Generator cards.
- Themes work by re-pointing SEQTA's own colour variables, so they keep working when SEQTA updates its pages.

### Mathspace

Powered by **MathspaceMod**:

- 8 themes, or build your own from a colour you like
- background fades, top bar styles, and your own background picture
- up to 12 characters of your own that replace your avatar on the page (only you see them)
- confetti when you get a question right

### Education Perfect

Powered by **BetterEP+**:

- dark mode, themes and wallpapers
- a focus timer and task summary panel
- custom profile picture and compact mode
- `Alt+D` dark mode, `Alt+F` focus mode

## Install

SchoolMod isn't on the Chrome Web Store yet, so for now you load it yourself. It takes a minute:

1. [Download this repository](https://github.com/ZDStudios/SchoolMod/archive/refs/heads/v3-extension.zip) and unzip it.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `extension` folder.
5. Pin SchoolMod from the puzzle-piece menu, then open SEQTA.

### Using SEQTA at a different school?

Every school runs SEQTA on its own web address. Open SchoolMod's settings, type your school's SEQTA address (for example `learn.myschool.edu.au`) and click **Add**. Chrome asks you to allow that one site.

SchoolMod never asks for access to every website. It only works on the sites listed in its settings.

## Privacy

- **Visual changes only.** No reading, filling in or submitting answers, and no automation.
- **No tracking.** No analytics, and nothing about you is sent anywhere. (The one thing that loads from the internet is a wallpaper you pick from Education Perfect's presets, which comes from Unsplash.)
- **Your settings stay with you**, in your browser (synced between your own devices if Chrome sync is on).

## What's in this repo

| Folder | What it is |
|---|---|
| [`extension/`](extension) | **The browser extension**, the main project right now |
| [`brand/`](brand) | Logo source, the script that renders every icon, the banner and screenshots |
| [`desktop/`](desktop) | SchoolMod's desktop app (Electron). On pause while the extension comes first |
| [`docs/`](docs) | The website, including the school bell timer pages |
| [`tools/seqta-api/`](tools/seqta-api) | Notes on SEQTA's API, plus Python helpers |
| [`archive/`](archive) | Earlier projects, kept exactly as they were |

## Contributing

Bug reports, school bell times and themes are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). The extension has no build step: edit a file, reload it in `chrome://extensions`, and refresh the page.

## Credits

- SEQTA theming inspired by [BetterSEQTA+](https://github.com/BetterSEQTA/BetterSEQTA-Plus) (MIT).
- Colours from [Catppuccin](https://github.com/catppuccin/catppuccin) (MIT).
- SchoolMod isn't affiliated with SEQTA Software, Mathspace or Education Perfect.

## License

[MIT](LICENSE) © ZDStudios
