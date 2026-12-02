/* =====================================================================
   SURVEY FORM DEFINITION  —  edit this file to change the questions.
   The phone screens, the missing-info review, the PDF and the Excel
   workbook all follow it.

   Field types
     text | number | textarea | date | person
     choice   tap buttons (options) + Other… yesno   Yes / No (+ Other…)
     multi    pick several buttons + Other… (saved as "A, B")
     check    single checkbox                photo   any number of photos
     video    one or more videos (uploaded to Drive with the photos)
     info     a note shown to the technician (no answer)
     repeat   list of units (RTUs, fans...), each with its own fields

   Field keys
     suggest: [...]        type-ahead suggestions (text)
     options: [...]        buttons (choice)
     showIf: {field, in}   only show when another field in the same unit matches
     hideIf: {field, in}   hide when another field in the same unit matches
     noOther: true         no "Other…" button on this choice
     optional: true        never flagged as missing (notes, "if present" items)
     optionalIf: {field,in} not flagged as missing when another field matches
     initial: value      filled in when the unit is added
     missingIf: [values] these answers still count as not finished (e.g. "Not Identified")
     expect: true          photo field flagged if it has no photos
     optionsFrom: v=>[...]  extra buttons built from this survey (e.g. fan tags)
     format: 'mmyyyy'      number pad; the "/" is put in automatically
     lookup: true          filled in after the visit (model/serial look-up);
                           shown in a collapsed section, never flagged on site
     plate: true           photo is a data plate / summary sheet (PDF prints it sharper)
     xl: '...'             key used by the Excel builder
     measured: 'fieldId'   number field gets a "Field measured" checkbox next to it (saved in fieldId)
   ===================================================================== */

const COND = ['Good', 'Fair', 'Poor'];
const VOLTS = ['115/1', '208/1', '208/3', '230/1', '230/3', '460/3', '480/3', '575/3'];
const CATEGORY = { id: 'category', label: 'Category', type: 'choice', noOther: true,
  options: ['Replace', 'Existing to Remain', 'Remove & Cap', 'Not sure'] };
// every panel in every electrical room, as "Panel (Room)" so same-named panels in two rooms stay distinct
const PANELS = v => ((v.electrical || {}).rooms || []).flatMap((r, ri) => {
  const room = String(r.name || '').trim() || `Electrical Room ${ri + 1}`;
  return (r.panels || []).map((p, pi) => `${String(p.name || '').trim() || `Panel ${pi + 1}`} (${room})`);
});
// Breaker panel: starts at "Not Identified" and stays flagged until the tech picks a real panel
const PANEL = { id: 'panel', label: 'Breaker Panel', type: 'choice', options: ['Not Identified'], optionsFrom: PANELS,
  initial: 'Not Identified', missingIf: ['Not Identified'],
  emptyHint: 'No panels entered yet. Add them under Electrical Rooms and they will show here, or tap Other… to type the panel.' };
const BREAKER = { id: 'breaker', label: 'Breaker Size (amps)', type: 'text', inputmode: 'numeric',
  suggest: ['15', '20', '30', '40', '50', '60', '70', '80', '90', '100', '125', '150', '175', '200', '225'] };

/* SAMPLE FORM — replace the Equipment section (and add your own sections) for a new form.
   Keep the Site Information fields customer, store, city, state, specialist and date:
   the app uses them for the Drive folder name, the file names and the survey list. */
window.SURVEY_FORM = {
  id: 'survey-template',
  version: 1,
  title: 'Sample Field Survey',
  sections: [
    {
      id: 'site', title: 'Site Information', fields: [
        { id: 'customer', label: 'Customer', type: 'text', suggest: ['Whole Foods', 'Stop & Shop', 'Publix', 'Kroger'] },
        { id: 'store', label: 'Store Number / Identifier', type: 'text' },
        { id: 'address', label: 'Street Address', type: 'text' },
        { id: 'city', label: 'City', type: 'text' },
        { id: 'state', label: 'State', type: 'text', hint: 'GA, MA, FL…' },
        { id: 'specialist', label: 'Surveyed By', type: 'person' },
        { id: 'date', label: 'Survey Date', type: 'date', default: 'today' },
        { id: 'storeFront', label: 'Store Front', type: 'photo', expect: true },
      ]
    },
    {
      id: 'equipment', title: 'Equipment', fields: [
        { id: 'units', type: 'repeat', itemName: 'Unit', addLabel: 'Add unit', labelField: 'tag', labelPrefix: 'UNIT-', fields: [
          { id: 'tag', label: 'Tag', type: 'text', hint: 'As labeled on the unit' },
          { id: 'area', label: 'Area Served', type: 'text', suggest: ['Sales floor', 'Back room', 'Offices'] },
          CATEGORY,
          { id: 'mfr', label: 'Manufacturer', type: 'text', suggest: ['Addison', 'Trane', 'Carrier', 'York', 'Lennox'] },
          { id: 'model', label: 'Model Number', type: 'text' },
          { id: 'serial', label: 'Serial Number', type: 'text' },
          { id: 'dataPlate', label: 'Data Plate', type: 'photo', expect: true, plate: true },
          { id: 'mfgDate', label: 'Mfg Date (MM/YYYY)', type: 'text', format: 'mmyyyy', hint: 'MM/YYYY (or just the year)' },
          { id: 'voltage', label: 'Voltage / Phase', type: 'choice', options: VOLTS },
          PANEL,
          BREAKER,
          { id: 'heatType', label: 'Type of Heat', type: 'choice', options: ['Gas', 'Electric', 'None'] },
          { id: 'btuIn', label: 'Heating Input (BTU/hr)', type: 'number', showIf: { field: 'heatType', in: ['Gas'] } },
          { id: 'kw', label: 'Electric Heat (kW)', type: 'number', showIf: { field: 'heatType', in: ['Electric'] } },
          { id: 'supplyCfm', label: 'Supply CFM', type: 'number', measured: 'cfmMeasured' },
          { id: 'condition', label: 'Overall Condition', type: 'choice', options: COND },
          { id: 'notes', label: 'Additional Notes', type: 'textarea', optional: true },
          { id: 'sides', label: 'Unit All 4 Sides', type: 'photo', expect: true },
          { id: 'other', label: 'Other', type: 'photo' },
          { id: 'parts', type: 'repeat', itemName: 'Component', addLabel: 'Add component', labelField: 'name', labelPrefix: 'Component ', fields: [
            { id: 'name', label: 'Component', type: 'text', suggest: ['Compressor', 'Fan motor', 'VFD'] },
            { id: 'model', label: 'Model Number', type: 'text' },
            { id: 'plate', label: 'Data Plate', type: 'photo', plate: true },
          ]},
          { id: 'tons', label: 'Nominal Tons', type: 'number', lookup: true },
          { id: 'weight', label: 'Unit Weight (lbs)', type: 'number', lookup: true },
        ]}
      ]
    },
    {
      id: 'electrical', title: 'Electrical Rooms', fields: [
        { id: 'rooms', type: 'repeat', itemName: 'Electrical Room', addLabel: 'Add electrical room', labelField: 'name', labelPrefix: 'Electrical Room ', fields: [
          { id: 'name', label: 'Room Name', type: 'text', suggest: ['Main Electrical Room', 'Back Room', 'Mezzanine', 'Compressor Room', 'Roof'] },
          { id: 'location', label: 'Where is it? (how to find it)', type: 'text', hint: 'e.g. back of house behind receiving, up the mezzanine stairs' },
          { id: 'panels', type: 'repeat', itemName: 'Panel', addLabel: 'Add panel', labelField: 'name', fields: [
            { id: 'name', label: 'Panel Name', type: 'text', hint: 'As labeled on the panel, e.g. LP-1, HA, MDP' },
            { id: 'voltage', label: 'Panel Voltage', type: 'choice', options: ['120/208V 3Ø', '277/480V 3Ø', '120/240V 1Ø', '120/208V 1Ø', '347/600V 3Ø'] },
            { id: 'dataPlate', label: 'Electrical Panel Data Plate', type: 'photo', expect: true, plate: true },
            { id: 'spares', label: 'Electrical Panel Spare Spaces', type: 'text' },
            { id: 'notes', label: 'Additional Notes', type: 'textarea', optional: true },
            { id: 'other', label: 'Other', type: 'photo' },
          ]},
          { id: 'video', label: 'Electrical Room Video', type: 'video', expect: true,
            hint: 'Walk the room slowly and record EVERY panel: open each panel door so the breakers and the panel schedule show clearly, and say the panel name out loud as you film it.' },
          { id: 'notes', label: 'Room Notes', type: 'textarea', optional: true },
          { id: 'photos', label: 'Room Photos', type: 'photo' },
        ]}
      ]
    },
    {
      id: 'final', title: 'Final Notes', fields: [
        { id: 'notes', label: 'General Notes', type: 'textarea', optional: true },
        { id: 'photos', label: 'Other Photos', type: 'photo' },
      ]
    },
  ]
};
