/*
 * MathspaceMod: selectors.js
 * ---------------------------------------------------------------------------
 * EVERY DOM selector the extension uses lives in this file.
 *
 * Mathspace is a React SPA with generated (hashed) class names such as
 * "css-1x2y3z", which change between deploys. So this file only uses:
 *   - semantic tags            header, nav, table, button, dialog ...
 *   - ARIA roles / attributes  [role="dialog"], [aria-modal="true"] ...
 *   - test ids                 [data-testid*="leaderboard" i]
 *   - readable class fragments [class*="Card" i]  (the `i` = case-insensitive)
 *   - third-party class names  KaTeX, MathJax and MathQuill keep stable names
 *
 * Most colours are NOT driven by these selectors. content.js reads each
 * element's own computed colours and tags it (white card -> surface, grey
 * text -> muted ...). The selectors below cover the parts where meaning
 * matters more than colour: inputs, menus, nav, maths, the question area,
 * background art and the declutter toggles.
 *
 * HOW TO FIX A BROKEN SELECTOR
 *   1. Turn on "Debug" in the popup.
 *   2. The panel in the bottom-left lists every selector below with a live
 *      match count. A selector that matches 0 elements is shown in red.
 *   3. Click "Inspect" and then click an element on the page. The panel shows
 *      its tag, role, aria-* and data-* attributes and its ancestors. Use
 *      those to write a better selector, edit this file and reload the
 *      extension.
 *   An invalid selector is skipped and listed in red. It never breaks the
 *   rest of the theme.
 */
(function (root) {
  'use strict';
  const M = (root.MSMOD = root.MSMOD || {});

  /**
   * Selector groups.
   *   label:     shown in the debug panel
   *   color:     debug outline colour
   *   selectors: list of CSS selectors (any one may match)
   */
  const groups = {
    nav: {
      label: 'Top bar & navigation',
      color: '#ff4fd8',
      selectors: [
        'header',
        'nav',
        '[role="banner"]',
        '[role="navigation"]',
        '[data-testid*="navbar" i]',
        '[data-testid*="topbar" i]',
      ],
    },

    sidebar: {
      label: 'Sidebars / drawers',
      color: '#c77dff',
      selectors: [
        'aside',
        '[role="complementary"]',
        '[data-testid*="sidebar" i]',
        '[class*="Sidebar" i]',
        '[class*="SideNav" i]',
        '[class*="Drawer" i]',
      ],
    },

    cards: {
      label: 'Cards & panels',
      color: '#00e0a4',
      selectors: [
        '[data-testid*="card" i]',
        '[class*="Card" i]',
        '[class*="Tile" i]',
        '[class*="Widget" i]',
        '[class*="Panel" i]',
        'article',
      ],
    },

    buttons: {
      label: 'Buttons',
      color: '#ffb000',
      selectors: [
        'button',
        '[role="button"]',
        'input[type="button"]',
        'input[type="submit"]',
        'input[type="reset"]',
        'a[class*="Button" i]',
      ],
    },

    inputs: {
      label: 'Text inputs & selects',
      color: '#2ec4ff',
      selectors: [
        'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="hidden"]):not([type="image"])',
        'textarea',
        'select',
        '[role="textbox"]',
        '[role="searchbox"]',
        '[role="spinbutton"]',
        'input[role="combobox"]',
      ],
    },

    mathInput: {
      label: 'Maths answer inputs',
      color: '#7dd3fc',
      selectors: [
        '.mq-editable-field',
        'math-field',
        '[class*="MathInput" i]',
        '[class*="MathField" i]',
        '[class*="AnswerBox" i]',
        '[data-testid*="answer-input" i]',
      ],
    },

    mathCursor: {
      label: 'Maths input cursor',
      color: '#7dd3fc',
      selectors: ['.mq-cursor'],
    },

    dropdowns: {
      label: 'Dropdowns, menus & popovers',
      color: '#ff7b54',
      selectors: [
        '[role="menu"]',
        '[role="listbox"]',
        '[data-radix-popper-content-wrapper] > *',
        '[data-popper-placement]:not([role="tooltip"])',
      ],
    },

    dropdownItems: {
      label: 'Menu / list options',
      color: '#ffa585',
      selectors: [
        '[role="menuitem"]',
        '[role="menuitemcheckbox"]',
        '[role="menuitemradio"]',
        '[role="option"]',
      ],
    },

    modals: {
      label: 'Modals & dialogs',
      color: '#ff3b6b',
      selectors: [
        '[role="dialog"]',
        '[role="alertdialog"]',
        '[aria-modal="true"]',
        'dialog',
        '[data-testid*="modal" i]',
        '[class*="ModalContent" i]',
        '[class*="DialogContent" i]',
      ],
    },

    tooltips: {
      label: 'Tooltips',
      color: '#f9f871',
      selectors: ['[role="tooltip"]', '.tippy-box'],
    },

    tables: {
      label: 'Tables (borders)',
      color: '#a3e635',
      selectors: [
        'table',
        'tr',
        'td',
        'th',
        '[role="table"]',
        '[role="grid"]',
        '[role="row"]',
        '[role="cell"]',
        '[role="gridcell"]',
      ],
    },

    tableHeaders: {
      label: 'Table headers',
      color: '#84cc16',
      selectors: ['th', '[role="columnheader"]', '[role="rowheader"]'],
    },

    links: {
      label: 'Text links',
      color: '#60a5fa',
      selectors: ['a[href]:not([role="button"]):not([class*="Button" i])'],
    },

    progress: {
      label: 'Progress bars',
      color: '#fb7185',
      selectors: ['[role="progressbar"]', 'progress', '[class*="ProgressBar" i]'],
    },

    maths: {
      label: 'Rendered maths',
      color: '#38bdf8',
      selectors: [
        '.katex',
        '.katex-display',
        'mjx-container',
        '.MathJax',
        '.MathJax_Display',
        'math',
        '.mq-math-mode',
        '[class*="MathContent" i]',
        '[class*="MathDisplay" i]',
        '[class*="MathRender" i]',
        '[class*="Latex" i]',
      ],
    },

    questionArea: {
      label: 'Question / lesson area',
      color: '#22d3ee',
      selectors: [
        '[data-testid*="question" i]',
        '[data-testid*="problem" i]',
        '[data-testid*="workspace" i]',
        '[class*="Question" i]',
        '[class*="Problem" i]',
        '[class*="Workspace" i]',
        '[class*="Worksheet" i]',
        '[class*="WorkedExample" i]',
        '[class*="LessonContent" i]',
        '[class*="Textbook" i]',
      ],
    },

    pageArt: {
      label: 'Background art (named)',
      color: '#fde047',
      selectors: [
        '[data-testid*="background" i]',
        '[class*="DashboardBackground" i]',
        '[class*="PageBackground" i]',
        '[class*="BackgroundArt" i]',
        '[class*="Wallpaper" i]',
      ],
    },
  };

  /**
   * Groups whose own background colour is painted directly (not by the heuristic tagger).
   * 'nav' is deliberately NOT here: Mathspace uses <header> for transparent page sections
   * (e.g. behind the dashboard banner), so painting every header made a dark box. The real
   * top bar is found by position instead (content.js → topbarKind).
   */
  const themedBgGroups = ['inputs', 'mathInput', 'dropdowns', 'tooltips', 'tableHeaders'];

  /**
   * "Your character" (content.js → scanMe).
   * shopAvatarList: the shop's grid of avatars to buy. Checked on the live site:
   *   <ul role="listbox" aria-label="Avatars"> with one <li role="option"> per avatar.
   *   A "My character" tile is added at the top of it.
   * avatarExclude: pictures inside these are shop items, never "you", even when they use the
   *   same picture as your current avatar.
   */
  const shopAvatarList = ['ul[role="listbox"][aria-label="Avatars" i]', '[role="listbox"][aria-label*="avatar" i]'];
  const avatarExclude = ['[role="listbox"]', '[role="option"]', '[data-msmod-mytile]'];

  /**
   * Declutter toggles. An element is hidden when it matches one of `selectors`, OR when it is
   * the card that contains a text node exactly equal to one of `titles` (or starting with one
   * of `prefixes`). Titles are fixed widget headings. Nothing is stored or sent anywhere.
   */
  const hideables = [
    { id: 'leaderboard', label: 'Leaderboard', titles: ['Leaderboard'], selectors: ['[data-testid*="leaderboard" i]'] },
    { id: 'shop', label: 'Shop card', titles: ['Shop'], selectors: [] },
    { id: 'challenges', label: 'Challenges card', titles: ['Challenges'], selectors: [] },
    { id: 'expedition', label: 'Expedition card', titles: ['Expedition'], selectors: [] },
    { id: 'recommended', label: 'Recommended practice', titles: ['Your recommended practice'], selectors: [] },
    { id: 'feedback', label: '"What do you think of the dashboard?" bar', prefixes: ['What do you think of'], selectors: [] },
    {
      id: 'mascots',
      label: 'Mascot illustrations',
      selectors: ['img[src*="mascot" i]', 'img[alt*="mascot" i]', '[class*="Mascot" i]', '[data-testid*="mascot" i]'],
    },
  ];

  /** Elements that must keep their own font when a custom font is chosen (maths + icon fonts). */
  const fontExclude = [
    '.katex', '.katex *',
    'mjx-container', 'mjx-container *',
    '.MathJax', '.MathJax *',
    'math', 'math *',
    '.mq-math-mode', '.mq-math-mode *',
    '[class*="MathContent" i] *',
    '[class*="Latex" i] *',
    'i',
    '[class*="icon" i]',
    '.material-icons', '.material-icons-outlined', '.material-symbols-outlined', '.material-symbols-rounded',
    '[class^="fa-"]', '[class*=" fa-"]',
    'code', 'pre', 'kbd', 'samp',
    'svg', 'svg *',
  ];

  /** Tags the colour scanner never looks at (or descends into). */
  const skipTags = [
    'head', 'script', 'style', 'link', 'meta', 'title', 'base', 'noscript', 'template',
    'br', 'wbr', 'source', 'track', 'param', 'iframe', 'object', 'embed', 'audio',
    'map', 'area', 'option', 'optgroup',
  ];

  M.selectors = { groups, themedBgGroups, hideables, fontExclude, skipTags, shopAvatarList, avatarExclude };
})(typeof self !== 'undefined' ? self : globalThis);
