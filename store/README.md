# Publishing SchoolMod on the Chrome Web Store

Everything the store asks for is in this folder:

| What | File | Store's rule |
| --- | --- | --- |
| The extension | `schoolmod-extension-<version>.zip` (build it with the command below) | `manifest.json` at the top of the zip |
| Store icon | `promo/store-icon-128.png` | 128 × 128 |
| Screenshots | `screenshots/*.png` | 1280 × 800, 1 to 5 of them |
| Small promo tile | `promo/promo-small-440x280.png` | 440 × 280, needed |
| Marquee tile | `promo/promo-marquee-1400x560.png` | 1400 × 560, optional |
| Listing text and privacy answers | [`listing.md`](listing.md) | copy and paste |
| Privacy policy URL | https://github.com/ZDStudios/SchoolMod/blob/v3-extension/PRIVACY.md | |

Names and IDs are hidden in the screenshots ("Alex" is a stand-in).

## Build the zip

From the repository root (PowerShell):

```powershell
python store/pack.py
```

This writes `store/schoolmod-extension-<version>.zip`. It contains only the `extension/` folder, without its README files or the Mathspace dev pages, which is the same set of files CI packages for GitHub releases. Each tag like `v3.5.0` also attaches the same zip to a GitHub release.

## Every later update

1. Raise `version` in `extension/manifest.json`. The store refuses a version it has already seen.
2. Run `python store/pack.py`.
3. In the dashboard, open SchoolMod, go to **Package**, click **Upload new package** and choose the new zip. Then **Submit for review**.
