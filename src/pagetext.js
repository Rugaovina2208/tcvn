// Chữ của 1 trang PDF: ghép các mẩu chữ, đổi font cũ TCVN3, tìm cụm từ (V02-P3, P4).
// Dùng chung cho script `npm run text` (Node) và Trình đọc (trình duyệt).

import { foldChar } from './search.js';

/**
 * Ghép các mẩu chữ (textContent.items của PDF.js) thành chữ của trang.
 * Nhiều PDF xuất từng ký tự thành 1 mẩu riêng → chỉ chèn khoảng trắng khi giữa 2 mẩu có khoảng hở thật
 * (theo toạ độ), nếu không "bê tông" sẽ thành "b ê t ô n g".
 * @returns {{ raw: string, starts: number[] }} starts[i] = vị trí bắt đầu của mẩu thứ i (chỉ tính mẩu có `str`)
 */
export function joinItems(items) {
  let raw = '';
  const starts = [];
  let prev = null; // { x2, y, size }
  for (const it of items) {
    if (!('str' in it)) continue;
    const [a, b, , d, x, y] = it.transform;
    const size = Math.hypot(a, b) || Math.abs(d) || it.height || 10;
    if (prev) {
      const sameLine = Math.abs(y - prev.y) < Math.max(size, prev.size) * 0.5;
      if (!sameLine) raw += '\n';
      else if (x - prev.x2 > Math.min(size, prev.size) * 0.15 && !/\s$/.test(raw) && !/^\s/.test(it.str)) raw += ' ';
    }
    starts.push(raw.length);
    raw += it.str;
    if (it.hasEOL) { raw += '\n'; prev = null; continue; }
    prev = { x2: x + (it.width || 0), y, size };
  }
  return { raw, starts };
}

/** Gộp khoảng trắng, chuẩn Unicode — dùng để lưu file chữ (không giữ vị trí). */
export const tidy = (s) => s
  .normalize('NFC')
  .replace(/[ \t\u00a0]+/g, ' ')
  .replace(/ *\n */g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

export const letters = (s) => (s.match(/[\p{L}\p{N}]/gu) || []).length;

// ---------- Font tiếng Việt cũ (bảng mã TCVN3 / ABC, vd .VnTime) ----------
// PDF làm từ văn bản gõ bằng font .Vn… lưu chữ theo bảng mã TCVN3 → chữ trích ra bị "lạ" (vd "Bª t«ng").
const TCVN3 = {
  'µ': 'à', '¸': 'á', '¶': 'ả', '·': 'ã', '¹': 'ạ',
  '¨': 'ă', '»': 'ằ', '¾': 'ắ', '¼': 'ẳ', '½': 'ẵ', 'Æ': 'ặ',
  '©': 'â', 'Ç': 'ầ', 'Ê': 'ấ', 'È': 'ẩ', 'É': 'ẫ', 'Ë': 'ậ',
  '®': 'đ', 'Ì': 'è', 'Ð': 'é', 'Î': 'ẻ', 'Ï': 'ẽ', 'Ñ': 'ẹ',
  'ª': 'ê', 'Ò': 'ề', 'Õ': 'ế', 'Ó': 'ể', 'Ô': 'ễ', 'Ö': 'ệ',
  '×': 'ì', 'Ý': 'í', 'Ø': 'ỉ', 'Ü': 'ĩ', 'Þ': 'ị',
  'ß': 'ò', 'ã': 'ó', 'á': 'ỏ', 'â': 'õ', 'ä': 'ọ',
  '«': 'ô', 'å': 'ồ', 'è': 'ố', 'æ': 'ổ', 'ç': 'ỗ', 'é': 'ộ',
  '¬': 'ơ', 'ê': 'ờ', 'í': 'ớ', 'ë': 'ở', 'ì': 'ỡ', 'î': 'ợ',
  'ï': 'ù', 'ó': 'ú', 'ñ': 'ủ', 'ò': 'ũ', 'ô': 'ụ',
  '\u00ad': 'ư', 'õ': 'ừ', 'ø': 'ứ', 'ö': 'ử', '÷': 'ữ', 'ù': 'ự',
  'ú': 'ỳ', 'ý': 'ý', 'û': 'ỷ', 'ü': 'ỹ', 'þ': 'ỵ',
  '¡': 'Ă', '¢': 'Â', '§': 'Đ', '£': 'Ê', '¤': 'Ô', '¥': 'Ơ', '¦': 'Ư',
};
// Ký tự chỉ hay gặp trong chữ TCVN3 (hầu như không có trong chữ Unicode tiếng Việt bình thường)
const TCVN3_MARK = /[µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉËÐÎÏÑªÒÕÓÖ×ÝØÜÞß«åæç¬îïñøö÷ûüþ®]/g;
export function looksTcvn3(s) {
  const n = (s.match(TCVN3_MARK) || []).length;
  return n >= 5 && n / Math.max(1, letters(s)) > 0.03;
}
/** Đổi chữ TCVN3 → Unicode, giữ nguyên độ dài (mỗi ký tự đổi thành đúng 1 ký tự). */
export const fromTcvn3 = (s) => s.replace(/[\u00a0-\u00ff]/g, (c) => TCVN3[c] ?? c);

// ---------- Tìm trong 1 trang ----------

/**
 * Chuẩn bị chữ của trang để tìm: bỏ dấu, thường hoá; giữ bảng vị trí để tô sáng đúng chữ gốc.
 * @returns {{ f: string, pos: Int32Array, tcvn3: boolean }} f[k] ứng với raw[pos[k]]
 */
export function indexPage(raw) {
  const tcvn3 = looksTcvn3(raw);
  const s = tcvn3 ? fromTcvn3(raw) : raw;
  let f = '';
  const pos = new Int32Array(s.length + 1);
  let k = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0x300 && code <= 0x36f) continue; // dấu rời (chữ dạng NFD) → bỏ, không thành khoảng trắng
    if (code >= 0xd800 && code <= 0xdbff) { f += ' '; pos[k++] = i; i++; continue; } // ký tự ngoài BMP
    f += foldChar(s[i]);
    pos[k++] = i;
  }
  pos[k] = s.length;
  return { f, pos: pos.subarray(0, k + 1), tcvn3 };
}

const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Biểu thức tìm cụm: các từ liền nhau, mỗi từ khớp ĐẦU một từ trên trang. */
export function phraseRegex(tokens) {
  if (!tokens.length) return null;
  const body = tokens.map(reEsc).join('[a-z0-9]*[^a-z0-9]+');
  return new RegExp(`(?:^|[^a-z0-9])(${body})`, 'g');
}

/**
 * Các chỗ khớp trên 1 trang, theo vị trí trong chữ gốc `raw`.
 * @returns {{s:number, e:number}[]}
 */
export function findInPage(idx, re) {
  const out = [];
  if (!re) return out;
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(idx.f))) {
    const a = m.index + m[0].length - m[1].length;
    const b = a + m[1].length;
    out.push({ s: idx.pos[a], e: idx.pos[b - 1] + 1 });
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}
