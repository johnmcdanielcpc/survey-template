/* =====================================================================
   THIS APP'S NAMES  —  the one file to change when this template is
   copied for a new form (see HOW-TO-NEW-FORM.md for the full checklist).

   id must be different for every app on johnmcdanielcpc.github.io:
   it names this app's storage on the phone and its offline copy, so two
   apps can never read or erase each other's surveys.
   ===================================================================== */
self.APP_CONFIG = {
  id: 'survey-template',            // lowercase, letters/numbers/dashes, unique per app (use the repo name)
  version: '1.0.0',                 // bump on every change you publish, so phones pick up the update
  name: 'Survey Template',          // title at the top of the app
  fileLabel: 'Survey',              // end of the PDF name:   "Customer Store – City – Date – Survey.pdf"
  excelLabel: 'Data',               // end of the Excel name: "Customer Store – City – Date – Data.xlsx"
  driveFolder: 'Template Surveys',  // for reference: the real folder name is ROOT_FOLDER_NAME in google-apps-script/Code.gs
};
