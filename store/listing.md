# Chrome Web Store listing: text to paste

## Store listing tab

**Name**: SchoolMod (taken from the manifest)

**Summary** (taken from the manifest, 132 characters max):
A home page, themes and upgrades for SEQTA Learn, Mathspace and Education Perfect. No automation, no tracking.

**Category**: Productivity › Education

**Language**: English (Australia)

**Description**:

```
SchoolMod gives SEQTA Learn a whole new look and a home page that's actually useful, and adds themes to Mathspace and Education Perfect.

SEQTA LEARN
• Home page: your current lesson with a live countdown, today's lessons (step back and forward through the days), assessments due soon, your grade average, notices and your own shortcuts. Rearrange or hide any of it.
• Live class countdown in the header, worked out from your own timetable, so it works at any school with no bell times to set up.
• Bottom dock: SEQTA's menu as a bar along the bottom. Reorder it, rename items, hide pages your school doesn't use, or add your own links.
• Every SEQTA page redesigned: Messages, Assessments, Courses, Documents, Notices, Reports, Timetable and Dashboard.
• Five themes (Mocha, Latte, AMOLED, Ocean or SEQTA's own), ten accent colours, glass panels and animated backgrounds, or your own picture.
• A new notification bell, quick search (Ctrl+K), and your profile picture in the dock.
• All settings are inside SEQTA. Pick a theme and watch it change.
• Arcade: 14 quick games for a break (Snake, Merge, Bricks, Rally, Mines, Glide, Stack, Pairs, Echo, Dodge, Climb, Switch, Type Rain and Sprint). High scores stay on your device.

MATHSPACE AND EDUCATION PERFECT
• Themes, dark mode, custom accent colours and backgrounds.
• Education Perfect task summary, focus timer and optional reminders.

ANY SCHOOL
SchoolMod works with Trinity College's SEQTA out of the box. At any other school, open SchoolMod's settings and add your school's SEQTA address. Chrome asks you to allow that one site, and nothing else.

PRIVATE BY DESIGN
• No tracking, no analytics, no ads, no accounts.
• Your SEQTA information is read in your browser only to show it back to you, and is never sent anywhere.
• SchoolMod only changes how pages look. It never answers questions, automates work or changes anything in your school's systems.

SchoolMod is an independent student project, open source on GitHub: https://github.com/ZDStudios/SchoolMod
It isn't affiliated with or endorsed by SEQTA (Education Horizons), Mathspace or Education Perfect.
Much of SchoolMod was written with the help of AI tools.
```

**Website / support URL**: https://github.com/ZDStudios/SchoolMod

## Privacy practices tab

**Single purpose**:
SchoolMod improves the look and usability of the learning websites students use at school (SEQTA Learn, Mathspace and Education Perfect) with themes, a redesigned layout, a home page and a class countdown.

**Permission justifications**:

- **storage**: Saves the student's SchoolMod settings (theme, layout, home page widgets) and game high scores.
- **scripting**: Each school hosts SEQTA Learn on its own domain. When a student adds their school's SEQTA address in settings, SchoolMod registers its content scripts for that one domain with chrome.scripting.registerContentScripts.
- **activeTab**: The toolbar popup reads the current tab's address so it opens the right settings panel (SEQTA, Mathspace or Education Perfect).
- **alarms**: Schedules the optional Education Perfect task reminders.
- **notifications**: Shows those optional Education Perfect reminders.
- **Host permissions** (students.trinity.wa.edu.au, *.mathspace.co, *.educationperfect.com): The content scripts restyle these three learning sites.
- **Optional host permission https://*/***: Never granted all at once. When a student adds their own school's SEQTA address, SchoolMod requests access to that single origin only (chrome.permissions.request), so it can work at any school without asking for every website.

**Remote code**: No, I am not using remote code. (All JavaScript is in the package. The only remote things are optional fonts and wallpaper images in the Education Perfect module, which are not code.)

**Data usage**. Tick what the extension handles:
- ☑ Personally identifiable information (name and student ID, read from SEQTA and shown only in the page)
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
