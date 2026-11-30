# Contributing to SchoolMod

First off — thank you for taking the time to contribute! 🎉

SchoolMod is a community-driven project and every contribution, no matter how small, makes a difference. Whether you're fixing a typo, reporting a bug, or building out a whole new integration, you're helping make school tools better for everyone.

---

## 📋 Table of Contents

- [Code of Conduct](#-code-of-conduct)
- [How Can I Contribute?](#-how-can-i-contribute)
  - [Reporting Bugs](#-reporting-bugs)
  - [Suggesting Features](#-suggesting-features)
  - [Contributing Code](#-contributing-code)
- [Development Setup](#-development-setup)
- [Pull Request Guidelines](#-pull-request-guidelines)
- [Style Guidelines](#-style-guidelines)
- [What SchoolMod accepts](#-what-schoolmod-accepts)
- [Project Structure](#-project-structure)

---

## 📜 Code of Conduct

By participating in this project, you agree to keep things respectful and constructive. We're all here to build something cool together.

- Be kind and inclusive
- Welcome newcomers and help them get started
- Accept constructive feedback gracefully
- Focus on what's best for the community

---

## 🤝 How Can I Contribute?

### 🐛 Reporting Bugs

Found something broken? Please [open an issue](../../issues/new) and include:

- **A clear title** describing the problem
- **Steps to reproduce** the bug
- **Expected vs actual behaviour**
- **Your browser and OS**
- **Screenshots or console errors** if applicable

> Please check [existing issues](../../issues) first to avoid duplicates.

### 💡 Suggesting Features

Have an idea for a new feature or platform integration? [Open a feature request](../../issues/new) and tell us:

- What platform or area it relates to
- What problem it solves
- Any examples or mockups if you have them

### 🧑‍💻 Contributing Code

Ready to write some code? Great! Here's the general flow:

1. Check the [open issues](../../issues) for something to work on, or open one yourself
2. Comment on the issue to let others know you're working on it
3. Fork the repo and create your branch (see below)
4. Write your code and test it
5. Submit a Pull Request

---

## 🛠️ Development Setup

The extension is plain JavaScript and CSS with **no build step**, so you can edit a file and reload.

```bash
# 1. Fork the repository on GitHub, then clone your fork
git clone https://github.com/YOUR_USERNAME/SchoolMod.git
cd SchoolMod

# 2. Create a branch for your work
git checkout -b feature/your-feature-name   # or fix/your-bug-name
```

3. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
4. Click **Load unpacked** and pick the `extension/` folder.
5. After changing a file, click ↻ on the SchoolMod card, then refresh the school site's tab.

**Mathspace** has mock pages for working without an account: open `extension/sites/mathspace/dev/mock-dashboard.html` (see that folder's README).

**Logo or icons changed?** Regenerate every PNG from `brand/logo.svg` with `npx electron brand/render.cjs`.

The paused desktop app lives in `desktop/` and has its own setup in [`desktop/README.md`](desktop/README.md).

---

## 🧭 What SchoolMod accepts

SchoolMod changes how school sites **look and feel**. To keep it safe to install (and eligible for the Chrome Web Store), pull requests must not:

- read, fill in, submit or change answers, or reveal anything a site hides on purpose
- automate tasks, skip learning steps, or fake activity (tab focus, timers, progress)
- send data anywhere or add analytics

Themes, layout, readability, shortcuts, timers and reminders are all welcome.

---

## ✅ Pull Request Guidelines

Before submitting a PR, please make sure:

- [ ] Your branch is up to date with `main`
- [ ] Your code follows the [style guidelines](#style-guidelines) below
- [ ] You've tested your changes in a supported browser
- [ ] Your PR has a clear title and description explaining *what* and *why*
- [ ] You've linked any related issues (e.g. `Closes #42`)

**Keep PRs focused.** One feature or fix per PR makes reviews faster and easier. Large, unrelated changes will be asked to be split up.

---

## 🎨 Style Guidelines

- Use clear, descriptive variable and function names
- Comment your code where the logic isn't immediately obvious
- Keep functions small and single-purpose
- Avoid committing commented-out code
- Use consistent indentation (2 spaces preferred)

---

## 📁 Project Structure

```
SchoolMod/
├── extension/            # The browser extension (Chrome + Edge, Manifest V3)
│   ├── manifest.json
│   ├── background.js     # Per-school SEQTA access + EP reminders
│   ├── popup/ options/   # SchoolMod's own UI
│   ├── shared/           # Settings + UI shared by popup and options
│   └── sites/
│       ├── seqta/        # Themes, bell countdown, dashboard tweaks
│       ├── mathspace/    # MathspaceMod (themes, top bar, characters)
│       └── educationperfect/  # BetterEP+ (dark mode, wallpapers, focus timer)
├── brand/                # Logo source, render script, banner, screenshots
├── desktop/              # SchoolMod desktop app (Electron) — paused for now
├── docs/                 # Website (GitHub Pages), incl. the school bell pages
├── tools/seqta-api/      # SEQTA API notes and Python helpers
└── archive/              # Earlier projects, kept as they were
```

---

## 🙏 Thank You

Every contribution helps. Even starring the repo or sharing it with a friend makes SchoolMod reach more people. We appreciate you! ⭐
