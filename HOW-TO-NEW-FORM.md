# Making a new form app from this template

Each form is its own app: its own GitHub repo, web address, home-screen icon,
Google Apps Script upload link, Drive folder and setup link. Nothing done to a new
form can affect another form or the original **field-survey** app.

Start from a GoCanvas example PDF (or any list of questions) for the new form.

## 1. Copy the template into a new repo
1. On GitHub, create a new **public** repo named for the form, e.g. `rtu-startup`
   (lowercase, dashes). The repo name becomes the web address:
   `https://johnmcdanielcpc.github.io/rtu-startup/`
2. Copy every file from `survey-template` into it (same folders: `js/`, `lib/`,
   `google-apps-script/`).
3. Settings → Pages → Build from branch `main`, folder `/ (root)` → Save.

## 2. Give it its own names (4 files)
| File | Change |
|---|---|
| `app-config.js` | `id` = the repo name (must be unique), `version` = `1.0.0`, `name`, `fileLabel`, `excelLabel`, `driveFolder` |
| `manifest.webmanifest` | `name` and `short_name` (what shows under the home-screen icon) |
| `index.html` | the two `Survey Template` titles near the top, and the `<h1 id="title">` |
| `google-apps-script/Code.gs` | `ROOT_FOLDER_NAME` (the Drive folder, e.g. `RTU Startups`) and `UPLOAD_KEY` (new long random secret) |

Optional: new `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` so techs can
tell the apps apart on their home screen.

## 3. Build the form
* Edit `form.js`. Keep the **Site Information** fields `customer`, `store`, `city`,
  `state`, `specialist`, `date` — the app uses them for folder/file names.
* Replace the sample Equipment section with the new form's sections.
  The field types and keys are listed at the top of `form.js`.
* House conventions (use them unless the form says otherwise):
  * Every unit has a **Category** (Replace / Existing to Remain / Remove & Cap / Not sure).
  * Breaker panel uses `PANEL` (starts at *Not Identified*, stays flagged until picked)
    plus `BREAKER`, fed from the Electrical Rooms section.
  * Data plates are `type: 'photo', expect: true, plate: true` (printed sharper in the PDF).
  * Values a tech might measure get `measured: '<flagFieldId>'` (adds a *Field measured* checkbox).
  * Values looked up after the visit (tons, CFM, weight) get `lookup: true`.
  * Notes and "if present" items get `optional: true`; everything else is flagged if blank.
  * Things that belong to a unit (condensing units, components) are a `repeat` inside the unit.
* The Excel follows the form automatically (Summary + one sheet per list).
  If the form needs a special layout (like field-survey's Replace list / Air Balance),
  add it in `js/excel.js`.

## 4. Test before publishing
Run it on a test phone or the local mock server: add a few units, take photos,
check the missing-info review, build the PDF and Excel, and do a test upload.

## 5. Set up the upload link (once per app)
Claude does this in the browser on John's laptop (signed in to his Google account):
1. script.google.com → New project → paste `google-apps-script/Code.gs`, name the project after the form.
2. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone** → Deploy, copy the Web app URL.
   (If Google shows a permission screen, John approves it.)
3. Open the new app → Settings → paste the URL and the `UPLOAD_KEY` → Test connection.
   Then Settings → Set up another phone → Copy setup link, and give that to John for his phone and the techs.

## 6. Publishing changes later
Edit files, bump `version` in `app-config.js` (1.0.0 → 1.0.1…), upload to the repo.
Phones pick it up the next time the app is opened with signal
(Settings → Check for updates → Reload).
