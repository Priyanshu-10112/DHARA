// Generates real (valid, downloadable) one-page gazette PDFs for each public
// notice type, so "Published gazette (PDF)" on the Notifications page is a real
// document instead of a dead '#'. Output: public/notices/<type-key>.pdf
// Run: node scripts/generate-gazettes.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'public', 'notices');

const GAZETTE_HEAD =
  'GOVERNMENT OF INDIA\nTHE GAZETTE OF INDIA: EXTRAORDINARY\nThe Right to Fair Compensation and Transparency in Land Acquisition,\nRehabilitation and Resettlement Act, 2013 (No. 30 of 2013)';

// type-key -> official gazette body
const TYPES = [
  {
    key: 'preliminary-notification',
    title: 'Preliminary Notification — Section 11(1)',
    body:
      'Notice is hereby given under sub-section (1) of Section 11 of the said Act that the\n' +
      'specified land, being required for a public purpose, is proposed to be acquired.\n\n' +
      'Objections, if any, may be filed before the Collector within SIXTY DAYS from the\n' +
      'date of publication of this notification, in accordance with Section 15.\n\n' +
      'Consequent upon this notification, the land stands frozen under Section 11(4) —\n' +
      'no sale, transfer, mortgage or mutation shall be effected without the Collector’s\n' +
      'written permission.',
  },
  {
    key: 'land-freeze-notice',
    title: 'Land Freeze Notice — Section 11(4)',
    body:
      'In consequence of the preliminary notification issued under Section 11(1), notice\n' +
      'is hereby given that with effect from the date of the said notification, no person\n' +
      'shall transfer, sell, mortgage, let or otherwise part with possession of the\n' +
      'notified land, except with the previous written permission of the Collector.\n\n' +
      'Any transaction effected in contravention of this provision shall be void.',
  },
  {
    key: 'declaration',
    title: 'Declaration of Acquisition — Section 19(1)',
    body:
      'WHEREAS the land described in the schedule is needed for a public purpose, the\n' +
      'State Government, being satisfied that the said land is needed for the said\n' +
      'purpose, hereby declares under sub-section (1) of Section 19 of the Act that the\n' +
      'said land is required for a public purpose.\n\n' +
      'The Collector shall thereupon proceed to take order for the acquisition of the\n' +
      'land in accordance with the provisions of the Act. This declaration is conclusive\n' +
      'evidence that the land is needed for a public purpose.',
  },
  {
    key: 'rr-scheme-approval',
    title: 'Approval of Rehabilitation & Resettlement Scheme — Sections 19(2) / 17(2)',
    body:
      'The Rehabilitation and Resettlement Scheme prepared in respect of the affected\n' +
      'families of the notified area has been examined and is hereby APPROVED by the\n' +
      'Commissioner for Rehabilitation and Resettlement under Section 17(2) of the Act.\n\n' +
      'The Scheme provides for the entitlements under the Third and Fourth Schedules,\n' +
      'including land/annuity/job options, monetary allowances and infrastructural\n' +
      'amenities to the affected families.',
  },
  {
    key: 'sia-report',
    title: 'Social Impact Assessment Report & Management Plan — Sections 4 to 7',
    body:
      'The Social Impact Assessment (SIA) Report in respect of the affected area, along\n' +
      'with the Social Impact Management Plan (SIMP), is hereby published for public\n' +
      'information in accordance with Sections 4 to 7 of the Act.\n\n' +
      'A public hearing was conducted, and the views of the affected families have been\n' +
      'recorded. The SIA Report and SIMP are available for inspection at the office of\n' +
      'the Collector and this portal.',
  },
  {
    key: 'award',
    title: 'Land Acquisition Award — Sections 23 & 31',
    body:
      'The Collector hereby declares the award under Section 23 (Land Acquisition Award)\n' +
      'and Section 31 (Rehabilitation and Resettlement Award) in respect of the notified\n' +
      'land and the affected families.\n\n' +
      'The award provides for the market value of the land, value of assets, solatium\n' +
      'at the rate of 100% under Section 30, and interest under Section 34. The\n' +
      'compensation payable to each affected person has been separately published as\n' +
      'required under Section 37(3).',
  },
  {
    key: 'possession-notice',
    title: 'Possession Notice — Section 38',
    body:
      'WHEREAS the compensation and rehabilitation and resettlement amounts have been\n' +
      'determined, tendered and deposited as required under the Act, notice is hereby\n' +
      'given under Section 38 that possession of the notified land shall be taken by\n' +
      'the Collector.\n\n' +
      'Thereupon, the land shall vest absolutely in the Government, free from all\n' +
      'encumbrances, and shall be handed over to the Requiring Body for the public\n' +
      'purpose.',
  },
];

// ── Minimal but fully valid single-page PDF writer ──
function escapePdfText(s) {
  // PDF text strings: escape \ ( ) and drop non-latin1 for safety
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}
// Keep only Latin-1 printable (map ₹ etc. away; use plain ASCII fallback)
function toLatin1(s) {
  return Array.from(s)
    .map((ch) => {
      const code = ch.codePointAt(0);
      return code <= 0xff ? ch : ' ';
    })
    .join('');
}

function makePdf(lines) {
  // lines: array of strings, each rendered as its own text line, wrapped.
  const widthPt = 612; // Letter
  const heightPt = 792;
  const margin = 72;
  const lineHeight = 15;

  const content = lines.map((l) => toLatin1(l));
  // Build content stream: for each line, a Tj with Td positioning.
  let stream = 'BT\n/Helv 10 Tf\n';
  let y = heightPt - margin;
  for (const line of content) {
    stream += `1 0 0 1 ${margin} ${y} Tm\n(${escapePdfText(line)}) Tj\n`;
    y -= lineHeight;
  }
  stream += 'ET';

  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objects[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Resources << /Font << /Helv 5 0 R >> >> /Contents 4 0 R >>`;
  objects[4] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

function buildPdf(type) {
  const lines = [
    GAZETTE_HEAD,
    '',
    '______________________________________________',
    '',
    'GAZETTE OF INDIA (EXTRAORDINARY)',
    '',
    type.title,
    '',
    ...type.body.split('\n'),
    '',
    '______________________________________________',
    '',
    'Issued by the Office of the District Collector.',
    'This is a specimen demonstration document generated by the DHARA portal.',
    'Not a legally binding instrument.',
  ];
  return makePdf(lines);
}

mkdirSync(OUT_DIR, { recursive: true });
let count = 0;
for (const type of TYPES) {
  const file = join(OUT_DIR, `${type.key}.pdf`);
  writeFileSync(file, Buffer.from(buildPdf(type), 'latin1'));
  count++;
  console.log('wrote', file);
}
console.log(`\nGenerated ${count} gazette PDFs -> ${OUT_DIR}`);
