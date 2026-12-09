# Chrome Web Store listing: text to paste

## Store listing tab

**Name**: SchoolMod (taken from the manifest)

**Summary** (taken from the manifest, 132 characters max):
A home page, a new look and upgrades for SEQTA Learn and Mathspace. No automation, no tracking.

**Category**: Productivity › Education

**Language**: English (Australia)

**Description**:

```
SchoolMod gives SEQTA Learn a whole new look and a home page that's actually useful, and adds themes to Mathspace.

SEQTA LEARN
• Home page: your current lesson with a live countdown, today's lessons (step back and forward through the days), assessments due soon, your grade average, notices and your own shortcuts. Rearrange or hide any of it.
• Live class countdown in the header, worked out from your own timetable, so it works at any school with no bell times to set up.
• Bottom dock: SEQTA's menu as a bar along the bottom. Reorder it, rename items, hide pages your school doesn't use, or add your own links.
• Every SEQTA page redesigned: Messages, Assessments, Courses, Documents, Notices, Reports, Timetable and Dashboard.
• Five themes (Mocha, Latte, AMOLED, Ocean or SEQTA's own), ten accent colours, glass panels and animated backgrounds, or your own picture.
• A new notification bell, quick search (Ctrl+K), and your SEQTA photo (or your own picture) in the dock.
• People: everyone you can message, with your year first. Search by name, roll group or house.
• Weighted subject averages on the Assessments page, with each task's weighting read from its coversheet. Set your own weighting with a click.
• All settings are inside SEQTA. Pick a theme and watch it change.
• Arcade: 14 quick games for a break (Snake, Merge, Bricks, Rally, Mines, Glide, Stack, Pairs, Echo, Dodge, Climb, Switch, Type Rain and Sprint). High scores stay on your device.

MATHSPACE
• Eight themes, background fades, top bar styles and your own characters.

WORKS AT ANY SCHOOL
Open your school's SEQTA, click the SchoolMod icon and press "Use SchoolMod on this site". Chrome asks you to allow that one site, and nothing else. SchoolMod never asks for access to every website.

PRIVATE BY DESIGN
• No tracking, no analytics, no ads, no accounts.
• Your SEQTA information is read in your browser only to show it back to you, and is never sent anywhere.
• SchoolMod only changes how pages look. It never answers questions, automates work or changes anything in your school's systems.

SchoolMod is an independent student project, open source on GitHub: https://github.com/ZDStudios/SchoolMod
It isn't affiliated with or endorsed by SEQTA (Education Horizons) or Mathspace.
Much of SchoolMod was written with the help of AI tools.
```

**Website / support URL**: https://github.com/ZDStudios/SchoolMod

## Privacy practices tab

**Single purpose**:
SchoolMod improves the look and usability of the learning websites students use at school (SEQTA Learn and Mathspace) with themes, a redesigned layout, a home page and a class countdown.

**Permission justifications**:

- **storage**: Saves the student's SchoolMod settings (theme, layout, home page widgets) and game high scores.
- **scripting**: Each school hosts SEQTA Learn on its own domain, so no school is built in. When a student turns SchoolMod on for their school, it registers its content scripts for that one domain with chrome.scripting.registerContentScripts.
- **activeTab**: When the student opens the popup on their school's SEQTA, it reads that tab's address and title to offer "Use SchoolMod on this site", and to open the right settings panel (SEQTA or Mathspace).
- **Host permission** (*.mathspace.co): The content script restyles Mathspace.
- **Optional host permission https://*/***: Never granted all at once. When a student turns SchoolMod on for their school's SEQTA, it requests access to that single origin only (chrome.permissions.request), so it can work at any school without asking for every website.

**Remote code**: No, I am not using remote code. (All JavaScript and CSS is in the package, and it loads nothing from other servers.)

**Data usage**. Tick what the extension handles:
- ☑ Personally identifiable information (the student's name and ID, and the names, years, roll groups and houses of the people they can message, read from SEQTA and shown only in the page)
- ☑ Personal communications (titles of new SEQTA messages, shown in the notification bell)
- ☑ Website content (reads the student's own timetable, assessments and notices from SEQTA to display them)
- Leave everything else unticked.

Then tick all three certifications:
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL**: https://github.com/ZDStudios/SchoolMod/blob/v3-extension/PRIVACY.md

## Distribution tab

- **Payments**: Free of charge
- **Visibility**: Public (or Unlisted, so only people with the link can find it while you test)
- **Regions**: All regions, or just Australia
