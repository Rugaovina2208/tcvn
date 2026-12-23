// Tạo file Word (.docx) ngay trên máy (V03-P5). Không dùng thư viện ngoài, không gửi gì ra mạng.
// .docx là một file zip gồm vài file XML. Ảnh JPEG đã nén sẵn nên zip chỉ xếp file, không nén thêm.

// ---------- zip ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** @param {[string, string|Uint8Array][]} files  tên file chỉ dùng chữ ASCII */
export function zip(files, date = new Date()) {
  const enc = new TextEncoder();
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = [];
  const dir = [];
  let pos = 0;
  for (const [name, content] of files) {
    const n = enc.encode(name);
    const data = typeof content === 'string' ? enc.encode(content) : content;
    const common = new DataView(new ArrayBuffer(26));
    common.setUint16(0, 20, true); // cần bản 2.0
    common.setUint16(6, time, true);
    common.setUint16(8, day, true);
    common.setUint32(10, crc32(data), true);
    common.setUint32(14, data.length, true);
    common.setUint32(18, data.length, true);
    common.setUint16(22, n.length, true);
    const c = new Uint8Array(common.buffer);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), c, n, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, pos, true);
    dir.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), c, new Uint8Array(tail.buffer), n);
    pos += 30 + n.length + data.length;
  }
  const dirSize = dir.reduce((s, x) => s + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, pos, true);
  const out = new Uint8Array(pos + dirSize + 22);
  let at = 0;
  for (const p of [...parts, ...dir, new Uint8Array(end.buffer)]) { out.set(p, at); at += p.length; }
  return out;
}

// ---------- XML ----------
/** Chống hỏng XML: bỏ ký tự điều khiển và nửa ký tự lẻ mà Word không chấp nhận. */
export const xml = (s) => String(s ?? '').normalize('NFC')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const run = (text, props = '') => String(text ?? '').split(/\r\n|\r|\n/)
  .map((l, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(l)}</w:t></w:r>`).join('');
const para = (runs, props = '') => `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ''}${runs}</w:p>`;

const GRAY = '<w:color w:val="595959"/><w:sz w:val="20"/>';
const RED = '<w:b/><w:color w:val="A40E26"/><w:sz w:val="22"/>';
const FILL = { yellow: 'FFE98A', green: 'BFE8C8', blue: 'BFD9F7', pink: 'F8C4DB' };
const W = [964, 4932, 3176]; // độ rộng 3 cột (1/20 điểm); tổng 9072 = khổ A4 trừ lề 3 cm và 2 cm
const MAX_IMG = { w: 390, h: 480 }; // điểm (1/72 inch)

const cell = (w, content, { fill, span } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span ? `<w:gridSpan w:val="${span}"/>` : ''}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr>${content}</w:tc>`;

function drawing(img, id, alt) {
  const k = Math.min(1, MAX_IMG.w / img.w, MAX_IMG.h / img.h);
  const cx = Math.max(1, Math.round(img.w * k * 12700));
  const cy = Math.max(1, Math.round(img.h * k * 12700));
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Hinh ${id}" descr="${xml(alt)}"/>
<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Hinh ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
</w:styles>`;

// Không có dòng này Word mở ở "Compatibility Mode"
const SETTINGS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;

const BORDERS = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="8C8C8C"/>`).join('');

/**
 * @param {{title:string, lines:string[], date?:Date, groups:{heading:string, warn?:string,
 *   rows:{page:number, color?:string, what:string, quote:string, note:string, tag:string, image?:{bytes:Uint8Array,w:number,h:number}}[]}[]}} m
 *   image.w, image.h: kích thước thật trên trang giấy, tính bằng điểm (1/72 inch)
 * @returns {Uint8Array}
 */
export function buildDocx(m) {
  const images = [];
  const row = (r, g) => {
    const tag = r.tag ? para(run(r.tag, `<w:i/>${GRAY}`)) : '';
    const page = cell(W[0], para(run(String(r.page), '<w:b/>'), '<w:jc w:val="center"/>'), { fill: FILL[r.color] });
    let rest;
    if (r.image) {
      images.push(r.image);
      rest = cell(W[1] + W[2], para(drawing(r.image, images.length, `${g.heading}, trang ${r.page}`)) + (r.note ? para(run(r.note)) : '') + tag, { span: 2 });
    } else {
      const left = r.quote ? run(`“${r.quote}”`) : run(r.what, `<w:i/>${GRAY}`);
      rest = cell(W[1], para(left)) + cell(W[2], (r.note ? para(run(r.note)) : '') + tag || para(''));
    }
    return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${page}${rest}</w:tr>`;
  };
  const head = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${['Trang', 'Trích dẫn', 'Ghi chú'].map((t, i) => cell(W[i], para(run(t, '<w:b/>'), `<w:keepNext/>${i ? '' : '<w:jc w:val="center"/>'}`), { fill: 'EDEDED' })).join('')}</w:tr>`;
  const body = m.groups.map((g) => para(run(g.heading), '<w:pStyle w:val="Heading1"/>')
    + (g.warn ? para(run(g.warn, RED), '<w:keepNext/>') : '')
    + `<w:tbl><w:tblPr><w:tblW w:w="9072" w:type="dxa"/><w:tblBorders>${BORDERS}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${W.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${head}${g.rows.map((r) => row(r, g)).join('')}</w:tbl>`
    + para('')).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${para(run(m.title), '<w:pStyle w:val="Title"/>')}${m.lines.map((l) => para(run(l, GRAY))).join('')}${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rels = (list) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`).join('')}</Relationships>`;
  const date = m.date ?? new Date();
  const iso = `${date.toISOString().slice(0, 19)}Z`;
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ['_rels/.rels', rels([['rId1', `${REL}/officeDocument`, 'word/document.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']])],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(m.title)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created></cp:coreProperties>`],
    ['word/document.xml', doc],
    ['word/styles.xml', STYLES],
    ['word/settings.xml', SETTINGS],
    ['word/_rels/document.xml.rels', rels([['rIdS', `${REL}/styles`, 'styles.xml'], ['rIdC', `${REL}/settings`, 'settings.xml'], ...images.map((_, i) => [`rImg${i + 1}`, `${REL}/image`, `media/img${i + 1}.jpg`])])],
    ...images.map((im, i) => [`word/media/img${i + 1}.jpg`, im.bytes]),
  ], date);
}
