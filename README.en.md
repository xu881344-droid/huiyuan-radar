<div align="center">

<img src="app-store-assets/AppIcon-1024.png" width="104" alt="Huiyuan Radar icon" />

# Huiyuan Radar · 会员雷达

**See the real price of every Chinese membership.**

A local-first, self-hostable price tracker and watchlist for Chinese app subscriptions.

[![apps](https://img.shields.io/badge/apps-266-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![plans](https://img.shields.io/badge/plans-1,286-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![categories](https://img.shields.io/badge/categories-16-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![CI](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-2EA44F)](LICENSE)

[简体中文](README.md) | English

[Live demo](https://xu881344-droid.github.io/huiyuan-radar/) · [Download Android APK](https://github.com/xu881344-droid/huiyuan-radar/releases/latest) · [Coverage & gaps](docs/COVERAGE_AND_GAPS.md) · [Live updates](docs/LIVE_UPDATE.md)

</div>

![Home](app-store-assets/screenshots-captioned/01-home.png)

## What is this?

Huiyuan Radar puts membership plans from **266 Chinese apps** into one clean interface: **1,286 plans**, **16 categories**, **7 plan types** (personal, student, family, TV, bundle, new-user, other).

- **No account, no ads, no in-app purchases, no checkout.** Watchlist, target prices, combos and searches stay on your device.
- **Automatic App Store price checks:** a self-hosted Node service polls the China App Store IAP API, updates only high-confidence matches, and labels manual / promo / low-confidence prices honestly.
- **Local-first and self-hostable:** PWA + Node live server; Android APK; Capacitor iOS project source.

> The GitHub Pages demo is a **static snapshot** (no backend, no auto-refresh). Run `pnpm live` locally or on your own server for automatic price checks. GitHub Releases provides installable Android APKs and a static web bundle.

## Features

- **Today:** 16-category hero, deals, category filters, 266 apps, search, target-price banner, live status.
- **App detail:** all plans; personal/student/family/TV/bundle/new-user filters; monthly equivalent; price history & promo notes; source, verification date and confidence; watch / switch plan / target price.
- **Watchlist:** snapshot price at watch time, price delta, target price, annual & monthly total, status filters.
- **Compare:** per-category comparison with 7 modes; lowest/average/highest and the six cheapest plans.
- **Combos:** 11 presets (video, music & reading, cloud & office, AI creation, exam prep, shopping, travel, fitness, parenting, game boosters, investing) with annual/monthly totals and category breakdown.
- **Search:** app names, aliases (~160 brand abbreviations/English names), developers, tags, plan names.
- **Live updates:** App Store checks every 30 minutes; SSE + 90s polling + ETag/304; retry after 10 minutes; 3600s timeout.

More screenshots (safe brand mode with monogram icons):

<table>
<tr>
<td width="33%"><img src="app-store-assets/screenshots-captioned/02-watchlist.png" alt="Watchlist" /></td>
<td width="33%"><img src="app-store-assets/screenshots-captioned/04-compare-ai.png" alt="Compare" /></td>
<td width="33%"><img src="app-store-assets/screenshots-captioned/06-coverage.png" alt="Coverage" /></td>
</tr>
</table>

## Try it / Download

### Online demo

Open **https://xu881344-droid.github.io/huiyuan-radar/** — static snapshot, no install. Data as of **2026-12-18**.

### Android APK

Download from **[Releases](https://github.com/xu881344-droid/huiyuan-radar/releases/latest)**:

| File | Size | Notes |
|---|---|---|
| `huiyuan-radar-0.3.0-debug.apk` | 10.41 MB | Recommended test build; no R8 |
| `huiyuan-radar-0.3.0-release.apk` | 6.48 MB | Smaller R8 build |
| `huiyuan-radar-0.3.0-web.zip` | 2.47 MB | Static web bundle (`dist/`) for self-hosting |

- Package `com.huiyuan.radar`; Android 8.0+ (minSdk 26) / targetSdk 37; versionName `0.3.0` / versionCode `3`.
- Both APKs are **debug-signed test builds** — not for store submission; install only one per device.
- The APK bundles the 2026-12-18 snapshot. For automatic mobile updates, deploy your own HTTPS live server and rebuild with `VITE_CATALOG_URL` (see below).
- iOS: Capacitor project in `ios/` (0.3.0 Build 3); **no prebuilt IPA and not submitted to the App Store**; build with Xcode on a Mac ([docs/IOS_BUILD.md](docs/IOS_BUILD.md)).

### Run locally (live mode)

Requires Node.js 22+ (tested on Node 24) and pnpm 10+.

```bash
git clone https://github.com/xu881344-droid/huiyuan-radar.git
cd huiyuan-radar
pnpm install
pnpm build
pnpm live          # http://127.0.0.1:4173/ — auto refresh + SSE/polling + APK downloads
```

First start seeds `live-data/` from `dist/data/catalog.json` and runs a full App Store check in the background (~24 minutes for 266 apps); the app keeps working with the previous snapshot until it finishes.

```bash
pnpm dev              # dev server on 5173
pnpm serve            # static server on 4173 (no auto refresh)
pnpm refresh:prices   # manual full App Store refresh
pnpm qa               # 78 product checks
pnpm qa:live          # 85 live-pipeline checks
```

## How prices stay fresh

- Only **App Store channel** plans are auto-verified. Promo prices, student/bundle/first-month offers and many lifestyle/e-commerce/travel memberships remain manually reviewed.
- Matching uses name, duration, subscription family, price and period guards; promo/COHORT offers are down-ranked; ambiguous cases keep the previous price.
- **V0.3 snapshot (2026-12-18):** 216 App Store apps checked, 0 failed; **897/988 eligible plans matched (90.8%)**; 91 unmatched kept at manual prices; overall auto coverage **69.8% (897/1,286)**; 295 manual plans; 24 price changes adopted (3 mismatches rejected).
- 91 unmatched reasons: low-confidence 49, ambiguous 18, cycle-mismatch 9, price-multiple 6, auto-renew-mismatch 5, promo-plan 2, manual-skip 1, no-confident-match 1.
- Known limits: no system push (in-app alerts only); no official public backend; mobile remote updates require your own HTTPS deployment + `VITE_CATALOG_URL`; prices can be promo/cohort offers — always check the official checkout page.
- Details: [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md).

## Coverage

| Category | Apps | Category | Apps |
|---|---:|---|---:|
| AI & creation | 22 | Health & medical | 21 |
| Video & live | 24 | Food & local services | 9 |
| Sports | 8 | E-commerce | 13 |
| Music & audio | 20 | Travel & mobility | 16 |
| Reading & community | 24 | Social & dating | 13 |
| Cloud & office | 27 | Games & boosters | 9 |
| Design & editing | 15 | Parenting | 13 |
| Learning & exams | 23 | Finance & investing | 9 |
| **Total** | **266 apps / 1,286 plans / 16 categories** | | |

- Confidence: apps high 153 / medium 105 / low 8; plans high 873 / medium 370 / low 43.
- Scope: mainland China apps with public, recurring paid memberships; excludes one-off purchases, course packs, in-game purchases, enterprise plans and bank points.
- Gaps and exclusions: [docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md).

## Project structure

```
src/               React + TypeScript app (Today/Detail/Watchlist/Compare/Search/Me)
src/state/         local watchlist/alerts/history + auto-sync (SSE/polling/ETag)
src/data/          editorial (taxonomy/aliases/combos), catalog.json, app-meta.json
scripts/           merge / refresh-prices / live-server / qa* / assets / android* / ios*
research/          research JSON, notes, schema and batch briefs
public/            PWA icons, app icons, legal templates, favicon
android/ ios/      Capacitor native projects
app-store-assets/  App icon, safe/captioned screenshots
docs/              coverage, live updates, legal templates, release notes
release/           checksum manifest and packaging notes (APKs live in Releases)
```

## Development & tests

```bash
pnpm exec tsc --noEmit
pnpm build
pnpm qa              # 78/78 (needs server on 4173)
pnpm qa:live         # 85/85 (mock API + 4188 live-server + browser; 5 real fetches)
pnpm qa:appstore     # 46/46 (safe store bundle checks; needs 4180)
pnpm android:build   # JDK 21 + Android SDK; scripts/android-setup.ps1 helps on Windows
```

CI runs type-check + build on every push/PR (`.github/workflows/ci.yml`); GitHub Pages is deployed automatically from `master` (`.github/workflows/deploy-pages.yml`). See [CONTRIBUTING.md](CONTRIBUTING.md).

## Privacy

- No accounts, ads, analytics/crash SDKs or cross-app tracking. Watchlist, target prices, combos and searches stay in local storage.
- A self-hosted live server logs standard request metadata (IP, time, UA, path) for security and debugging; this repository operates no official backend.
- Legal templates live in [docs/legal/](docs/legal/). Replace operator, contact and filing details before offering a public service.

## Disclaimer & third-party rights

- Independent third-party project; **not affiliated with, endorsed by, or authorized by** Apple, Google, any app developer or app store.
- App names, icons, trademarks and screenshots come from public App Store information and belong to their respective owners; they are used for identification, comparison and information only. README screenshots use safe brand mode (monogram icons). Rights holders may open an Issue for adjustment/removal.
- Prices are for reference only, not purchase or investment advice; official checkout pages prevail. This project does not sell memberships, top up accounts or provide payment links.
- Provided “as is”, without warranty of continued accuracy or availability.

## Contributing

Issues and PRs are welcome — especially price corrections with official sources, new apps with public recurring memberships, bug fixes, docs and CI improvements. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. For security issues, follow [SECURITY.md](SECURITY.md).

## License

- Code and documentation: **[MIT License](LICENSE)**.
- Third-party app names, icons, trademarks, screenshots and price data are **not** covered by MIT; all rights remain with their owners.

## Acknowledgements

Manrope & Noto Sans SC (OFL), Lucide (ISC), React, Vite, TypeScript, Capacitor, Playwright, sharp. Data from official public pages and China App Store public information. See [CHANGELOG.md](CHANGELOG.md) for version history.
