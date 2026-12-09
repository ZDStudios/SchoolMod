<div align="center">

<img src="brand/png/banner.png" alt="SchoolMod: themes and upgrades for SEQTA Learn and Mathspace" width="100%">

<br>

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-89b4fa?style=flat-square&labelColor=1e1e2e)](extension/manifest.json)
[![Chrome & Edge](https://img.shields.io/badge/Chrome%20%26%20Edge-supported-a6e3a1?style=flat-square&labelColor=1e1e2e)](#install)
[![No build step](https://img.shields.io/badge/build%20step-none-b4befe?style=flat-square&labelColor=1e1e2e)](CONTRIBUTING.md#-development-setup)
[![MIT](https://img.shields.io/badge/license-MIT-fab387?style=flat-square&labelColor=1e1e2e)](LICENSE)

</div>

SchoolMod is a browser extension that makes the sites you use every school day nicer to look at and easier to use. One install covers **SEQTA Learn** and **Mathspace**, at any school. (Education Perfect support is in the code but switched off until it's ready.)

It never fills in, submits or changes anything, doesn't automate tasks, and doesn't track you.

> [!NOTE]
> **Made with AI.** Most of SchoolMod's code, design and documentation was written with the help of AI (Anthropic's Claude), guided and tested by a student developer. It's checked against the real sites, but it can still have mistakes, so please [report anything that looks wrong](../../issues).

## A new SEQTA

<img src="brand/screenshots/seqta-home.png" alt="SchoolMod Home inside SEQTA: a live countdown to the next class, today's lessons in subject colours, assessments due soon, a grade average ring, notices, shortcuts, and the navigation dock along the bottom">

SchoolMod rebuilds how SEQTA is laid out, not just its colours. Navigation moves to a **dock along the bottom of the screen**, you get a **Home page** with your whole day on one screen, and there's an **arcade** for your breaks. It's all built from your own SEQTA data, so it works at any school.

<table>
<tr>
<td width="50%"><img src="brand/screenshots/seqta-games.png" alt="The SchoolMod arcade inside SEQTA"></td>
<td width="50%"><img src="brand/screenshots/seqta-timetable.png" alt="SEQTA timetable with the SchoolMod dock and class countdown"></td>
</tr>
<tr>
<td align="center"><sub>Games: 14 quick games, high scores saved</sub></td>
<td align="center"><sub>Your timetable, full width, with the dock below</sub></td>
</tr>
</table>

## SEQTA Learn, before and after

<table>
<tr>
<td width="50%"><img src="brand/screenshots/seqta-before.png" alt="SEQTA Learn dashboard as it normally looks"></td>
<td width="50%"><img src="brand/screenshots/seqta-dashboard.png" alt="The same dashboard with SchoolMod: dock along the bottom, glass cards over the Aurora background"></td>
</tr>
<tr>
<td align="center"><sub>SEQTA as it comes</sub></td>
<td align="center"><sub>With SchoolMod (dock, Glass look, Aurora background)</sub></td>
</tr>
</table>

<sub>Your subject colours stay exactly as you picked them. The screenshots show a made-up student and school.</sub>

## What it does

### SEQTA Learn

- **Dock navigation:** SEQTA's menu moves to a bar along the bottom of the screen, so pages get the full width. The dock is built from **your school's own menu**, so a school without Direqt Messages never sees it and extra pages your school adds show up by themselves. Drag items to reorder them, rename them, switch them off (they move under **More**) or add your own links. Pages with sub-pages (Assessments, Courses) open a list of your subjects in their colours. Prefer the old way? Switch back to the sidebar.
- **Every SEQTA page redesigned**, not just recoloured: Direqt Messages as three floating panels like a mail app, Assessments with subject groups and a tidy marking rubric, Courses with a lesson list of chips and cards, Documents as cards, Notices as a card grid (teacher-written text follows your theme), Reports as tiles, plus the Timetable, Dashboard and Settings pages. Turn it off to keep SEQTA's own layout with SchoolMod's colours.
- **SchoolMod notifications:** a new bell and panel in place of SEQTA's, grouped by day, with dismiss and clear all.
- **SchoolMod logo** in the browser tab, the sidebar and next to the page title.
- **Settings inside SEQTA:** the **SchoolMod** button in the dock opens every setting right there in SEQTA. Pick a theme and SEQTA changes behind it as you click.
- **Student IDs in the dock**, blurred until your mouse comes close, so they aren't on show when your screen is shared. Click one to copy it.
- **Profile picture:** show your initials, your SEQTA photo, or a picture of your own in the dock. Your picture stays on your computer.
- **SchoolMod Home**, with six widgets you can hide and reorder right on the page ("Customise"):
  - **Now & next:** your current lesson with a big live countdown, or how long until the next one
  - **Today's lessons**, in the colours you picked in SEQTA, with arrows to step back to yesterday or forward to tomorrow and beyond
  - **Due soon:** upcoming assessments across all your subjects
  - **Grade average:** an overall ring plus a bar for every subject
  - **Notices** for today, and your own **shortcuts**
- **Games:** an arcade with 14 quick games: Snake, Merge, Bricks, Rally, Mines, Glide, Stack, Pairs, Echo, Dodge, Climb, Switch, Type Rain and Sprint. High scores stay on your device, and everything stops the moment you leave the page.
- **Class countdown:** a pill in the header (`Science · ends 11:50 am  12:34`), worked out from **your own timetable**, with each lesson's period and start and end times on Home. Breaks like recess and lunch come from the gaps between lessons, so there are no bell times to set up, at any school. It shows on Home; switch on "Countdown and bell on every page" to keep it in the header everywhere (the notification bell otherwise sits in the dock).
- **People:** everyone you can message in SEQTA, with your year first, then all students and the staff. Search by name, roll group or house. It uses the same list as SEQTA's "New message" window, shows initials rather than photos, and keeps it in the tab.
- **Assessments with averages:** your average for each subject at the top of its assessments, next to the class average, and your overall average on Upcoming. Subject averages are **weighted**: each task's weighting is read from its printable coversheet and shown on the task, and you can click it to set your own. Notifications about an assessment open that exact assessment.
- **Quick search:** press `Ctrl+K` or `/` to jump to any page, subject or assessment.
- **Glass look:** see-through cards and dock over a background (Aurora, Dusk, Lagoon or your own picture), with a slow drift you can turn off.
- **Five themes** (Mocha, Latte, AMOLED, Ocean or SEQTA's own) and ten accent colours.
- **Tidy up:** hide pages you never use, a compact menu, and switches to hide the Message of the Day and Sentence Generator cards.
- SchoolMod never changes SEQTA's own code or data. It re-points SEQTA's colour variables and moves its menu, so it keeps working when SEQTA updates.

### Mathspace

Powered by **MathspaceMod**:

- 8 themes, or build your own from a colour you like
- background fades, top bar styles, and your own background picture
- up to 12 characters of your own that replace your avatar on the page (only you see them)
- confetti when you get a question right

### Education Perfect (coming later)

Powered by **BetterEP+**. It's in the code, but switched off in the published extension until it's ready (`SM.FEATURES` in `extension/shared/settings.js`):

- dark mode, themes and wallpapers
- a focus timer and task summary panel
- custom profile picture and compact mode
- `Alt+D` dark mode, `Alt+F` focus mode

## Install

**[Add SchoolMod from the Chrome Web Store](https://chromewebstore.google.com/detail/schoolmod/aoahflboekgagkeohcghjdlebinpnhib)**. It works in Chrome and Edge.

To run the latest code instead (for testing changes), load it yourself:

1. [Download this repository](https://github.com/ZDStudios/SchoolMod/archive/refs/heads/v3-extension.zip) and unzip it.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `extension` folder.

### Turning it on for your school

Every school runs SEQTA on its own web address, so SchoolMod starts switched off everywhere. Open your school's SEQTA, click the SchoolMod icon and press **Use SchoolMod on this site**. Chrome asks you to allow that one site, and SEQTA reloads with SchoolMod. (You can also type the address in SchoolMod's settings, for example `learn.myschool.edu.au`.)

SchoolMod never asks for access to every website. It only works on the sites you turn it on for.

## Privacy

- **Nothing is changed or automated.** SchoolMod never fills in, submits or changes anything.
- **It reads your own SEQTA data, and keeps it in the tab.** To show Home and the countdown, it reads your timetable, assessments, grades and notices from your school's SEQTA, the same way SEQTA's own pages do. That's held in the SEQTA tab for a few minutes and dropped when you close it.
- **No tracking.** No analytics, and nothing about you is sent anywhere. The [privacy policy](PRIVACY.md) has the details.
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

- Several SEQTA features (a home page, quick search, grade averages, backgrounds, hiding menu items) follow ideas from [BetterSEQTA+](https://github.com/BetterSEQTA/BetterSEQTA-Plus) (MIT). SchoolMod's code and design are its own (the dock, the arcade and the timetable-driven countdown are SchoolMod originals). None of BetterSEQTA+'s code is used.
- Colours from [Catppuccin](https://github.com/catppuccin/catppuccin) (MIT).
- SchoolMod isn't affiliated with SEQTA Software, Mathspace or Education Perfect.

## License

SchoolMod's code is under the [MIT License](LICENSE) © ZDStudios. Colours, fonts and other outside material are credited in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and the [privacy policy](PRIVACY.md) explains what SchoolMod does with your information (in short: nothing leaves your browser).

SchoolMod is an independent student project. It isn't affiliated with or endorsed by SEQTA (Education Horizons), Mathspace or Education Perfect.
