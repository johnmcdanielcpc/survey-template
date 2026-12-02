/**
 * Survey Template – Google Drive upload link
 * ---------------------------------------------------------------
 * Paste this whole file into a new Apps Script project (script.google.com),
 * change UPLOAD_KEY below, then Deploy > New deployment > Web app:
 *     Execute as: Me        Who has access: Anyone
 * Copy the Web app URL into the app (Settings > set up), or make a setup link from it.
 *
 * Surveys are saved in:  My Drive / Template Surveys / <Customer> / <Store – Date> /
 * Techs never sign in to Google and cannot browse your Drive; the app can only
 * add files to this app's folder and read back what it uploaded.
 */

const UPLOAD_KEY = 'CHANGE-THIS-TO-A-LONG-SECRET';   // anything long and random; techs never type it (it's in the setup link)
const ROOT_FOLDER_NAME = 'Template Surveys';   // must match driveFolder in app-config.js; different for every app

function doGet() {
  return ContentService.createTextOutput(ROOT_FOLDER_NAME + ' upload link is working.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (!req || req.key !== UPLOAD_KEY) return out_({ ok: false, error: 'Wrong upload key' });
  try {
    return out_(Object.assign({ ok: true }, handle_(req)));
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

function handle_(req) {
  switch (req.action) {
    case 'ping':
      return { root: 'My Drive / ' + root_().getName() };

    case 'folder': {
      const lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        let f = req.parentId ? inRoot_(DriveApp.getFolderById(req.parentId)) : root_();
        (req.path || []).forEach(function (name) { f = child_(f, String(name)); });
        return { id: f.getId(), url: f.getUrl() };
      } finally { lock.releaseLock(); }
    }

    case 'upload': {
      const folder = inRoot_(DriveApp.getFolderById(req.folderId));
      const ex = existing_(folder, req.name);
      if (ex) { if (!req.overwrite) return { id: ex.getId(), skipped: true }; ex.setTrashed(true); }
      const blob = Utilities.newBlob(Utilities.base64Decode(req.b64), req.mimeType, req.name);
      return { id: folder.createFile(blob).getId() };
    }

    case 'start': {   // large file: open a Drive resumable upload session
      const folder = inRoot_(DriveApp.getFolderById(req.folderId));
      const ex = existing_(folder, req.name);
      if (ex) { if (!req.overwrite) return { id: ex.getId(), skipped: true }; ex.setTrashed(true); }
      const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
        method: 'post',
        contentType: 'application/json; charset=UTF-8',
        headers: {
          Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
          'X-Upload-Content-Type': req.mimeType,
          'X-Upload-Content-Length': String(req.size),
        },
        payload: JSON.stringify({ name: req.name, parents: [req.folderId], mimeType: req.mimeType }),
        muteHttpExceptions: true,
      });
      if (res.getResponseCode() !== 200) throw new Error('Could not start upload: ' + res.getContentText().slice(0, 300));
      const h = res.getAllHeaders();
      return { session: h.Location || h.location };
    }

    case 'chunk': {
      if (String(req.session).indexOf('https://www.googleapis.com/upload/drive/') !== 0) throw new Error('Bad upload session');
      const bytes = Utilities.base64Decode(req.b64);
      const end = req.start + bytes.length - 1;
      const res = UrlFetchApp.fetch(req.session, {
        method: 'put',
        contentType: 'application/octet-stream',
        headers: { 'Content-Range': 'bytes ' + req.start + '-' + end + '/' + req.total },
        payload: bytes,
        muteHttpExceptions: true,
      });
      const code = res.getResponseCode();
      if (code === 308) return { done: false };
      if (code === 200 || code === 201) return { done: true, id: JSON.parse(res.getContentText()).id };
      throw new Error('Upload chunk failed (' + code + '): ' + res.getContentText().slice(0, 200));
    }

    case 'list': {   // uploaded surveys (for opening on a computer)
      const items = [];
      const it = DriveApp.searchFiles("title = 'survey-data.json' and trashed = false");
      while (it.hasNext() && items.length < 300) {
        const f = it.next();
        const p = f.getParents();
        if (!p.hasNext()) continue;
        const folder = p.next();
        if (!isInRoot_(folder)) continue;
        const cp = folder.getParents();
        const customer = cp.hasNext() ? cp.next().getName() : '';
        items.push({ id: f.getId(), title: customer + ' – ' + folder.getName(), updated: f.getLastUpdated().getTime() });
      }
      items.sort(function (a, b) { return b.updated - a.updated; });
      return { items: items };
    }

    case 'get': {
      const f = DriveApp.getFileById(req.id);
      if (!isInRoot_(firstParent_(f))) throw new Error('Not a survey file');
      const b = f.getBlob();
      return { b64: Utilities.base64Encode(b.getBytes()), mimeType: b.getContentType(), name: f.getName() };
    }

    case 'thumb': {
      const f = DriveApp.getFileById(req.id);
      if (!isInRoot_(firstParent_(f))) throw new Error('Not a survey file');
      const t = f.getThumbnail();
      if (!t) throw new Error('No thumbnail yet');
      return { b64: Utilities.base64Encode(t.getBytes()), mimeType: t.getContentType() || 'image/png' };
    }
  }
  throw new Error('Unknown action');
}

/* ---------- helpers ---------- */
function root_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_ID');
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { }
  }
  const it = DriveApp.getRootFolder().getFoldersByName(ROOT_FOLDER_NAME);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
  props.setProperty('ROOT_ID', f.getId());
  return f;
}
function child_(parent, name) {
  const it = parent.getFoldersByName(name);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; }
  return parent.createFolder(name);
}
function existing_(folder, name) {
  const it = folder.getFilesByName(name);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; }
  return null;
}
function firstParent_(file) { const p = file.getParents(); return p.hasNext() ? p.next() : null; }
function isInRoot_(folder) {
  const rootId = root_().getId();
  for (let f = folder, depth = 0; f && depth < 8; depth++) {
    if (f.getId() === rootId) return true;
    const p = f.getParents();
    f = p.hasNext() ? p.next() : null;
  }
  return false;
}
function inRoot_(folder) {
  if (!isInRoot_(folder)) throw new Error('Folder is outside ' + ROOT_FOLDER_NAME);
  return folder;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor (select "authorize" and press Run) to grant Drive access before deploying. */
function authorize() {
  root_();
  UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/about?fields=user', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  Logger.log('Authorized. Uploads will go to: My Drive / ' + root_().getName());
}
