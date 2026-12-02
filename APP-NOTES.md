# How the survey app is built (notes for whoever changes it next)

Offline web app (PWA) for iPhone field surveys that replaces GoCanvas. Plain
HTML/JS, no build step, hosted on GitHub Pages. Photos and answers are kept on the
phone until upload; uploads go to the owner's Google Drive through a Google Apps
Script web app, so techs never sign in to Google.

## Files
| File | What it does |
|---|---|
| `app-config.js` | This app's id, version and names (one place). Loaded by the page and the service worker. |
| `form.js` | The form: sections, fields, lists. Screens, missing-info review, PDF and Excel all follow it. |
| `index.html` | Page shell and all CSS. |
| `sw.js` | Service worker: keeps the app on the phone for offline use; clears only its own old copies (`<id>-*`). |
| `js/db.js` | IndexedDB (database named after `APP_CONFIG.id`): surveys, photos, key/value settings. `DB.patch` updates a record without re-writing its photo. |
| `js/core.js` | Survey model: new survey, walk/visibility, missing list, labels, folder and file names. |
| `js/ui.js` | All screens: home, survey, sections/units, fields, review, settings, setup link, name list. |
| `js/photos.js` | Camera/library photos and videos, thumbnails, markup, Drive-copy repair. |
| `js/pdf.js` | PDF report (jsPDF): every answer, photos with sizes kept, data plates sharper, links to Drive. |
| `js/excel.js` | Excel workbook (ExcelJS). Template: Summary + one sheet per list + Missing Info + Look-up Review. |
| `js/sync.js` | Upload queue: Drive folders → photos (2400px copies, 2 at a time, screen kept awake) → PDF → Excel → `survey-data.json`. Videos can wait for Wi-Fi. |
| `js/backup.js` | Backup .zip (survey data + Photos/ + Videos/), restore, Save to Photos. |
| `js/app.js` | Startup, service-worker registration, "update ready" notice. |
| `google-apps-script/Code.gs` | Drive side: ping, folders, resumable uploads, list/get for re-opening surveys. |
| `lib/` | jsPDF and ExcelJS (vendored, no internet needed). |

## Drive layout
`My Drive / <ROOT_FOLDER_NAME> / <Customer> / <Store – City, ST – Date> /`
containing the PDF, the Excel, `survey-data.json` and `Photos/`.
Photos are uploaded as 2400px copies (originals stay on the phone and in the backup);
Settings has "Upload full-size photos" for when originals are needed.

## Behaviours worth keeping
* Everything works with no signal; uploads wait in a queue and resume.
* Missing answers are flagged per section and unit; `missingIf` keeps placeholder
  answers like "Not Identified" flagged.
* "Who is surveying?" is remembered per phone; the name list is in `FS.DEFAULT_NAMES`
  (`js/ui.js`) — bump `FS.NAMES_VER` to push a new list to phones that already have one.
* iOS limits: uploads pause if the screen locks or the app is left (wake lock + notice
  mitigate it); `navigator.share` (Save to Photos) needs a direct tap.
* If a phone's stored photo becomes unreadable, the PDF/backup fall back to the Drive
  copy, and an uploaded survey offers "Rebuild PDF & Excel in Drive".

## Publishing a change
1. Edit files; bump `version` in `app-config.js`.
2. Test (see below).
3. Upload the changed files to the repo on GitHub (Add file → Upload files, in the right folder) and commit.
4. Check the live site serves the new version, then on the phone: Settings → Check for updates → Reload.

## Testing
`tools/mockserver.py` (run: `python3 tools/mockserver.py <app folder> <drive folder> 8765`) is a local
stand-in for the Apps Script/Drive API that also serves the app; it plus Playwright (Chromium, iPhone 13 profile)
was used for every release: add units, take photos (library input), build the PDF and
Excel, run an upload, and inspect the files written to the mock Drive.
