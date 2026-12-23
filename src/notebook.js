// Sổ ghi chú chung (V03-P4): gom tô sáng, vùng khoanh, dấu trang của mọi tài liệu; tìm và lọc.
// Phần dữ liệu thuần (không đụng DOM) để kiểm thử bằng Node; xuất Word (P5) dùng lại đúng danh sách đã lọc.

import { getNotes, getProgress, getColorNames, NOTE_COLORS } from './progress.js';
import { tokenize, fold, matchFolded } from './search.js';

export const COLOR_NAMES = { yellow: 'vàng', green: 'xanh lá', blue: 'xanh dương', pink: 'hồng' };

/** "vàng – cần hỏi TVGS" nếu người dùng đã đặt tên cho màu, không thì "vàng". */
export const colorLabel = (c, names = getColorNames()) => (names[c] ? `${COLOR_NAMES[c]} – ${names[c]}` : COLOR_NAMES[c]);

export const KINDS = [
  { id: 'to', name: 'Tô chữ' },
  { id: 'khoanh', name: 'Vùng khoanh' },
  { id: 'dau', name: 'Dấu trang' },
];

export const emptyFilter = () => ({ q: '', mau: [], loai: [], doc: '', nhom: '' });
export const hasFilter = (f) => Boolean(f.q.trim() || f.mau.length || f.loai.length || f.doc || f.nhom);

/**
 * Mọi ghi chú và dấu trang, xếp theo tài liệu → trang → vị trí trên trang.
 * @returns {{doc:object, kind:'to'|'khoanh'|'dau', page:number, id?:string, color?:string, quote:string, text:string, rects?:number[][]}[]}
 */
export function collect(docs) {
  const out = [];
  for (const doc of [...docs].sort((a, b) => a.stt.localeCompare(b.stt))) {
    const items = [
      ...getProgress(doc).bookmarks.map((b) => ({ doc, kind: 'dau', page: b.page, quote: '', text: b.label || '', y: -1 })),
      ...getNotes(doc.id).map((n) => ({
        doc, kind: n.quote ? 'to' : 'khoanh', page: n.page, id: n.id, color: n.color, quote: n.quote || '', text: n.text || '', rects: n.rects, y: n.rects[0][1],
      })),
    ];
    out.push(...items.sort((a, b) => a.page - b.page || a.y - b.y));
  }
  return out;
}

/** Lọc theo mọi điều kiện, trừ nhóm `skip` (để đếm số cạnh từng mục lọc). */
export function filterItems(items, f, skip = null) {
  const tokens = tokenize(f.q);
  return items.filter((x) => {
    if (skip !== 'mau' && f.mau.length && !f.mau.includes(x.color)) return false; // dấu trang không có màu
    if (skip !== 'loai' && f.loai.length && !f.loai.includes(x.kind)) return false;
    if (skip !== 'doc' && f.doc && x.doc.id !== f.doc) return false;
    if (skip !== 'nhom' && f.nhom && x.doc.nhom !== f.nhom) return false;
    if (!tokens.length) return true;
    x.folded ??= fold(`${x.text} ${x.quote} ${x.doc.soHieu} ${x.doc.ten}`.normalize('NFC')); // bỏ dấu một lần rồi giữ lại
    return matchFolded(x.folded, tokens);
  });
}

/** Gom danh sách đã xếp thành từng tài liệu. */
export function groupByDoc(items) {
  const groups = [];
  for (const x of items) {
    if (groups.at(-1)?.doc !== x.doc) groups.push({ doc: x.doc, items: [] });
    groups.at(-1).items.push(x);
  }
  return groups;
}

export function filterFromHash(hash) {
  const p = new URLSearchParams(hash.split('?')[1] ?? '');
  const list = (k, ok) => (p.get(k) ?? '').split(',').filter((v) => ok.includes(v));
  return { q: p.get('q') ?? '', mau: list('mau', NOTE_COLORS), loai: list('loai', KINDS.map((k) => k.id)), doc: p.get('doc') ?? '', nhom: p.get('nhom') ?? '' };
}

export function hashFromFilter(f) {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.mau.length) p.set('mau', f.mau.join(','));
  if (f.loai.length) p.set('loai', f.loai.join(','));
  if (f.doc) p.set('doc', f.doc);
  if (f.nhom) p.set('nhom', f.nhom);
  const qs = p.toString().replace(/%2C/gi, ',');
  return qs ? `#/ghi-chu?${qs}` : '#/ghi-chu';
}

/** Mở đúng trang, đúng vùng. */
export const itemHref = (x) => `#/doc/${encodeURIComponent(x.doc.id)}?p=${x.page}${x.id ? `&n=${encodeURIComponent(x.id)}` : ''}`;
