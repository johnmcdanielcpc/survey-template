/* Excel workbook — general layout that follows form.js:
   SUMMARY        site info + every one-off question, by section
   one sheet per list in the form (units, components, panels…): one row per item, one column per question
   MISSING INFO, LOOK-UP REVIEW   (helpers)
   For a form that needs a special layout (like the HVAC equipment list / air balance),
   replace or add sheets here — see field-survey's js/excel.js for a worked example. */
(function () {
  const FS = window.FS;
  const FILL = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } });
  const C_TITLE = 'FFFF00', C_NOTSURE = 'FFF2CC', C_LOOKUP = 'DDEBF7', C_MISSING = 'FCE4D6', C_HEAD = 'F2F2F2';
  const THIN = { style: 'thin', color: { argb: 'FF999999' } };
  const BOX = { top: THIN, left: THIN, bottom: THIN, right: THIN };

  const num = v => {
    if (v == null || v === '') return null;
    let s = String(v).trim().toLowerCase().replace(/,/g, '');
    let mult = 1;
    if (/k$/.test(s)) { mult = 1000; s = s.slice(0, -1); }
    const n = parseFloat(s);
    return isNaN(n) ? null : n * mult;
  };
  const mbh = v => { const n = num(v); return n == null ? null : (n >= 5000 ? Math.round(n / 1000) : n); };
  const year = v => { const m = String(v || '').match(/(19|20)\d{2}/); return m ? +m[0] : null; };
  const driveUrl = id => `https://drive.google.com/file/d/${id}/view`;

  FS.buildExcel = async function (survey) {
    const ExcelJS = window.ExcelJS;
    const wb = new ExcelJS.Workbook();
    wb.creator = window.APP_CONFIG.name;
    const site = survey.values.site || {};
    const project = FS.surveyTitle(survey);
    const missing = FS.missingList(survey);
    const missSet = new Set(missing.map(m => FS.metaKey(m.route, m.field.id)));
    const photoDrive = {};
    for (const rec of await FS.DB.photosFor(survey.id)) photoDrive[rec.id] = rec.driveId;
    const folderUrl = survey.sync.folderUrl || '';
    const isLook = (route, f) => { const m = survey.meta[FS.metaKey(route, f)]; return m && m.src === 'lookup' && !m.reviewed && m.suggested === undefined; };
    const skip = f => f.type === 'info' || f.type === 'repeat';
    const head = (ws, row, labels) => labels.forEach((h, k) => {
      const c = ws.getCell(row, k + 1); c.value = h; c.font = { bold: true, size: 10 }; c.border = BOX; c.fill = FILL(C_HEAD);
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    });
    // one answer -> cell value (photos/videos become a link to the first one in Drive)
    function cellFor(f, obj) {
      const v = obj[f.id];
      if (FS.isMedia(f)) {
        const ids = v || [];
        if (!ids.length) return '';
        const first = ids.find(id => photoDrive[id]);
        const text = `${ids.length} ${f.type === 'video' ? 'video' : 'photo'}${ids.length > 1 ? 's' : ''}`;
        return first ? { text, hyperlink: driveUrl(photoDrive[first]) } : (folderUrl ? { text, hyperlink: folderUrl } : text);
      }
      if (v === true) return 'Yes';
      if (v === false || v == null) return '';
      let out = f.type === 'number' && num(v) != null ? num(v) : v;
      if (f.measured) out = `${v}${obj[f.measured] ? ' (field measured)' : ' (not field measured)'}`;
      return out;
    }
    function styleCell(c, route, f, wrap) {
      c.border = BOX; c.font = { size: 10 }; c.alignment = { vertical: 'top', wrapText: !!wrap };
      if (c.value && c.value.hyperlink) c.font = { size: 10, color: { argb: 'FF1155CC' }, underline: true };
      if (missSet.has(FS.metaKey(route, f.id))) c.fill = FILL(C_MISSING);
      else if (isLook(route, f.id)) c.fill = FILL(C_LOOKUP);
    }

    /* --------- SUMMARY */
    const sm = wb.addWorksheet('SUMMARY', { pageSetup: { fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    sm.columns = [{ width: 26 }, { width: 34 }, { width: 50 }];
    sm.getCell('A1').value = project; sm.getCell('A1').font = { bold: true, size: 14 };
    sm.getCell('A2').value = [FS.fullAddress(site), site.specialist ? 'Surveyed by ' + site.specialist : '', site.date || ''].filter(Boolean).join('   ·   ');
    if (folderUrl) { sm.getCell('A3').value = { text: 'Open the Google Drive folder', hyperlink: folderUrl }; sm.getCell('A3').font = { color: { argb: 'FF1155CC' }, underline: true }; }
    let r = 5;
    head(sm, r++, ['Section', 'Question', 'Answer']);
    for (const sec of window.SURVEY_FORM.sections) {
      for (const f of sec.fields) {
        if (skip(f)) continue;
        if (FS.visible(f, survey.values[sec.id])) {
          sm.getCell(r, 1).value = sec.title; sm.getCell(r, 2).value = f.label; sm.getCell(r, 3).value = cellFor(f, survey.values[sec.id]);
          [1, 2].forEach(k => { const c = sm.getCell(r, k); c.border = BOX; c.font = { size: 10 }; c.alignment = { vertical: 'top', wrapText: true }; });
          styleCell(sm.getCell(r, 3), sec.id, f, true);
          r++;
        }
      }
    }

    /* --------- one sheet per list (repeat), nested lists included */
    const used = new Set(['SUMMARY', 'MISSING INFO', 'LOOK-UP REVIEW']);
    const sheetName = base => {
      let n = String(base).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 28).trim().toUpperCase() || 'LIST';
      let k = 2, out = n; while (used.has(out)) out = `${n} ${k++}`; used.add(out); return out;
    };
    function listSheet(def, title, parentLabel, rows) {
      const cols = def.fields.filter(f => !skip(f) && f.id !== def.labelField);   // the label is already column A
      const ws = wb.addWorksheet(sheetName(title), { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      const labels = [def.itemName || 'Item', ...(parentLabel ? [parentLabel] : []), ...cols.map(f => f.label)];
      ws.columns = labels.map((h, k) => ({ width: k === 0 ? 18 : Math.min(40, Math.max(12, h.length + 2)) }));
      ws.getCell('A1').value = 'Project:'; ws.getCell('B1').value = project; ws.getCell('B1').font = { bold: true };
      head(ws, 3, labels);
      ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 3 }];
      let rr = 4;
      for (const row of rows) {
        let k = 1;
        const put = (v, f) => { const c = ws.getCell(rr, k++); c.value = v; if (f) styleCell(c, row.route, f, f.type === 'textarea'); else { c.border = BOX; c.font = { size: 10, bold: true }; c.alignment = { vertical: 'top' }; } };
        put(row.label);
        if (parentLabel) put(row.parent);
        for (const f of cols) put(cellFor(f, row.it), f);
        rr++;
      }
      if (rr === 4) ws.getCell(4, 1).value = 'None recorded';
    }
    // collect rows for every repeat definition, wherever it sits in the form
    const lists = new Map();   // def -> { title, parentLabel, rows: [] }
    function walk(fields, obj, route, parentLabel, parentName) {
      for (const f of fields) {
        if (f.type !== 'repeat') continue;
        if (!lists.has(f)) lists.set(f, { title: parentName ? `${f.itemName || f.id}s` : null, parentLabel: parentName, rows: [] });
        FS.sortedItems(f, obj[f.id]).forEach(({ it, label }) => {
          const r2 = `${route}/${f.id}/${it._id}`;
          lists.get(f).rows.push({ it, route: r2, label, parent: parentLabel });
          walk(f.fields, it, r2, label, f.itemName || 'Item');
        });
      }
    }
    for (const sec of window.SURVEY_FORM.sections) {
      // make sure empty lists still get a sheet, in form order
      const reg = (fields, parentName, secTitle) => fields.forEach(f => {
        if (f.type !== 'repeat') return;
        if (!lists.has(f)) lists.set(f, { title: parentName ? `${f.itemName || f.id}s` : secTitle, parentLabel: parentName, rows: [] });
        reg(f.fields, f.itemName || 'Item');
      });
      reg(sec.fields, null, sec.title);
      walk(sec.fields, survey.values[sec.id], sec.id, null, null);
    }
    for (const [def, L] of lists) listSheet(def, L.title, L.parentLabel, L.rows);

    /* --------- MISSING INFO */
    const mi = wb.addWorksheet('MISSING INFO');
    mi.columns = [{ header: 'Section', width: 24 }, { header: 'Unit', width: 28 }, { header: 'Missing', width: 50 }];
    mi.getRow(1).font = { bold: true };
    for (const m of missing) mi.addRow([m.sec.title, m.labels.join(' - '), m.what]);
    if (!missing.length) mi.addRow(['', '', 'Nothing missing']);

    /* --------- LOOK-UP REVIEW */
    const lu = wb.addWorksheet('LOOK-UP REVIEW');
    lu.columns = [{ header: 'Unit', width: 18 }, { header: 'Field', width: 22 }, { header: 'Value', width: 14 }, { header: 'Source', width: 40 },
      { header: 'Link', width: 12 }, { header: 'Confidence', width: 12 }, { header: 'Reviewed', width: 10 }];
    lu.getRow(1).font = { bold: true };
    const labelOf = {};
    FS.walk(survey, ({ field, obj, route, labels }) => { labelOf[FS.metaKey(route, field.id)] = { unit: labels.join(' - '), field: field.label, value: obj[field.id] }; });
    let any = false;
    for (const [k, m] of Object.entries(survey.meta)) {
      if (m.src !== 'lookup' || !labelOf[k]) continue;
      any = true;
      const L = labelOf[k];
      const row = lu.addRow([L.unit, L.field, m.suggested !== undefined ? `Kept field value ${L.value}; look-up found ${m.suggested}` : (num(L.value) ?? L.value), m.source || '', m.url ? { text: 'Open', hyperlink: m.url } : '', m.confidence || '', m.reviewed ? 'Yes' : 'No']);
      if (!m.reviewed && m.suggested === undefined) row.eachCell(c => { c.fill = FILL(C_LOOKUP); });
    }
    if (!any) lu.addRow(['', '', '', 'No look-up values yet. Ask Claude to run the model/serial look-up after the survey is uploaded.']);

    const buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
})();
