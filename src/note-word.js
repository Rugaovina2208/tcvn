// Từ danh sách ghi chú đang lọc → nội dung file Word (V03-P5). Thuần dữ liệu, kiểm thử được bằng Node.

import { groupByDoc, COLOR_NAMES, KINDS } from './notebook.js';
import { validityLabel, viDate } from './validity.js';
import { buildDocx } from './docx.js';

const pad = (n) => String(n).padStart(2, '0');
export const wordFileName = (d = new Date()) => `ghi-chu-tcvn-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.docx`;

/** Mô tả bộ lọc để người nhận file biết đây là toàn bộ hay một phần. */
export function filterText(f, cat, names) {
  const out = [];
  if (f.q.trim()) out.push(`có chữ “${f.q.trim()}”`);
  if (f.mau.length) out.push(`màu ${f.mau.map((c) => names[c] || COLOR_NAMES[c]).join(', ')}`);
  if (f.loai.length) out.push(f.loai.map((k) => KINDS.find((x) => x.id === k).name.toLowerCase()).join(', '));
  if (f.doc) out.push(cat.taiLieu.find((d) => d.id === f.doc)?.soHieu ?? f.doc);
  if (f.nhom) out.push(`lĩnh vực ${cat.nhom.find((g) => g.id === f.nhom)?.name ?? f.nhom}`);
  return out.join('; ');
}

export const imageKey = (x) => `${x.doc.id}/${x.id}`;

/**
 * @param {object[]} items danh sách đã lọc (notebook.js)
 * @param {{filter?:string, names?:Record<string,string>, images?:Map<string,{bytes:Uint8Array,w:number,h:number}>, date?:Date}} o
 */
export function notesToDocx(items, { filter = '', names = {}, images = new Map(), date = new Date() } = {}) {
  const groups = groupByDoc(items).map(({ doc, items: list }) => {
    const l = validityLabel(doc);
    return {
      heading: `${doc.soHieu} – ${doc.ten}`,
      warn: l ? `${l.text} (tra ngày ${viDate(doc.hieuLuc.ngayTra)})` : '',
      rows: list.map((x) => ({
        page: x.page,
        color: x.color,
        what: x.kind === 'dau' ? 'Dấu trang' : `Vùng khoanh ở trang ${x.page}`,
        quote: x.quote,
        note: x.text,
        tag: names[x.color] ?? '',
        image: x.kind === 'khoanh' ? images.get(imageKey(x)) : undefined,
      })),
    };
  });
  const lines = [`Xuất ngày ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} · ${items.length} mục, ${groups.length} tài liệu`];
  if (filter) lines.push(`Chỉ gồm: ${filter}`);
  return buildDocx({ title: 'Ghi chú tiêu chuẩn, quy chuẩn', lines, groups, date });
}
