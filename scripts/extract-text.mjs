// Trích chữ từng trang của các PDF trong danh mục → public/data/text/ (V02-P3, V-20).
//
// Cách chạy:   npm run text
//              npm run text -- --src "E:\Khac\TCVN"   (đổi thư mục PDF)
//              npm run text -- --only tcvn-5574-2018  (chỉ 1 tài liệu)
//
// Đầu vào:  public/data/documents.json (danh sách + tên file) và thư mục PDF (mặc định D:\TCVN).
// Đầu ra:
//   - public/data/text/<id>.json : { id, pages: ["chữ trang 1", "chữ trang 2", …] }
//   - public/data/text/index.json: số trang có chữ / trang scan của từng tài liệu
//   - Báo cáo tổng hợp in ra màn hình (CHỈ số liệu, không in nội dung chữ).
//
// Trang có ít hơn MIN_CHARS chữ cái/chữ số được coi là "trang scan / không có lớp chữ"
// (thường là ảnh chụp) — cần OCR ở P5 mới tìm được.

import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SRC_DIR = arg('--src') ?? 'D:\\TCVN';
const ONLY = arg('--only');
const OUT_DIR = join(ROOT, 'public', 'data', 'text');
const MIN_CHARS = 40;
const ASSETS = join(ROOT, 'node_modules', 'pdfjs-dist');

/**
 * Ghép các mẩu chữ của 1 trang thành dòng; gộp khoảng trắng.
 * Nhiều PDF xuất từng ký tự thành 1 mẩu riêng → chỉ chèn khoảng trắng khi giữa 2 mẩu có khoảng hở thật
 * (theo toạ độ), nếu không "bê tông" sẽ thành "b ê t ô n g" và không tìm được.
 */
function pageText(content) {
  let out = '';
  let prev = null; // { x2, y, size }
  for (const it of content.items) {
    if (!('str' in it)) continue;
    const [a, b, , d, x, y] = it.transform;
    const size = Math.hypot(a, b) || Math.abs(d) || it.height || 10;
    if (prev) {
      const sameLine = Math.abs(y - prev.y) < Math.max(size, prev.size) * 0.5;
      if (!sameLine) out += '\n';
      else if (x - prev.x2 > Math.min(size, prev.size) * 0.15 && !/\s$/.test(out) && !/^\s/.test(it.str)) out += ' ';
    }
    out += it.str;
    if (it.hasEOL) { out += '\n'; prev = null; continue; }
    prev = { x2: x + (it.width || 0), y, size };
  }
  return out
    .normalize('NFC')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------- Font tiếng Việt cũ (bảng mã TCVN3 / ABC, vd .VnTime) ----------
// PDF làm từ văn bản gõ bằng font .Vn… lưu chữ theo bảng mã TCVN3 → chữ trích ra bị "lạ" (vd "Bª t«ng").
// Đổi lại sang Unicode theo bảng mã TCVN3.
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
function looksTcvn3(s) {
  const n = (s.match(TCVN3_MARK) || []).length;
  return n >= 5 && n / Math.max(1, letters(s)) > 0.03;
}
const fromTcvn3 = (s) => s.replace(/[\u00a0-\u00ff]/g, (c) => TCVN3[c] ?? c).normalize('NFC');

// ---------- Chữ trích ra có dùng được không ----------
// Một số PDF dùng font tự mã hoá (không có bảng đổi sang Unicode) → chữ trích ra là ký tự vô nghĩa.
// Nhận biết bằng thống kê: tỉ lệ từ có dấu tiếng Việt + số cụm từ thông dụng của văn bản xây dựng.
const VN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
const COMMON = ['cua', 'va', 'cac', 'duoc', 'trong', 'khong', 'theo', 'phai', 'cho', 'voi', 'nhu', 'mot', 'nay', 'khi', 'thi', 'cong', 'tieu', 'chuan'];
function usable(text) {
  const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (words.length < 20) return true; // quá ít chữ để đánh giá
  const vnRatio = words.filter((w) => VN.test(w)).length / words.length;
  const f = new Set(fold(text).split(' '));
  const hits = COMMON.filter((c) => f.has(c)).length;
  return vnRatio > 0.15 && hits >= 4;
}

const letters = (s) => (s.match(/[\p{L}\p{N}]/gu) || []).length;

async function extract(file) {
  const data = new Uint8Array(await readFile(file));
  const task = pdfjs.getDocument({
    data,
    cMapUrl: join(ASSETS, 'cmaps') + '/',
    cMapPacked: true,
    standardFontDataUrl: join(ASSETS, 'standard_fonts') + '/',
    useSystemFonts: false,
    isEvalSupported: false,
    verbosity: 0,
  });
  const pdf = await task.promise;
  let pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    pages.push(pageText(await page.getTextContent()));
    page.cleanup();
  }
  await task.destroy();
  // Font cũ TCVN3: đổi từng trang (có tài liệu chỉ vài trang dùng font cũ)
  let tcvn3 = 0;
  pages = pages.map((p) => (looksTcvn3(p) ? (tcvn3++, fromTcvn3(p)) : p));
  // Cả tài liệu ra chữ vô nghĩa → bỏ chữ, coi như bản scan (cần OCR)
  const garbled = !usable(pages.join('\n'));
  if (garbled) pages = pages.map(() => '');
  return { pages, tcvn3, garbled };
}

const cat = JSON.parse(await readFile(join(ROOT, 'public', 'data', 'documents.json'), 'utf8'));
await mkdir(OUT_DIR, { recursive: true });
let index = { phienBan: 1, taoLuc: null, minChars: MIN_CHARS, docs: {} };
try { index = { ...index, ...JSON.parse(await readFile(join(OUT_DIR, 'index.json'), 'utf8')) }; } catch { /* lần đầu */ }

const docs = cat.taiLieu.filter((d) => !ONLY || d.id === ONLY);
const errors = [];
const t0 = Date.now();
let totalPages = 0, totalText = 0, totalBytes = 0;
console.log(`Trích chữ ${docs.length} tài liệu từ ${SRC_DIR} …\n`);
console.log('STT  Số hiệu              Trang  Có chữ  Scan   Dung lượng');
for (const d of docs) {
  try {
    const { pages, tcvn3, garbled } = await extract(join(SRC_DIR, d.tenFile));
    const scan = pages.map((p, i) => (letters(p) < MIN_CHARS ? i + 1 : 0)).filter(Boolean);
    const body = JSON.stringify({ id: d.id, pages });
    const file = join(OUT_DIR, `${d.id}.json`);
    await writeFile(file, body);
    const bytes = (await stat(file)).size;
    index.docs[d.id] = { pages: pages.length, textPages: pages.length - scan.length, scanPages: scan, bytes, ...(tcvn3 ? { tcvn3Pages: tcvn3 } : {}), ...(garbled ? { garbled: true } : {}) };
    totalPages += pages.length; totalText += pages.length - scan.length; totalBytes += bytes;
    console.log(`${String(d.stt).padStart(3, '0')}  ${d.soHieu.padEnd(20)} ${String(pages.length).padStart(5)}  ${String(pages.length - scan.length).padStart(6)}  ${String(scan.length).padStart(4)}   ${(bytes / 1024).toFixed(0).padStart(6)} KB${garbled ? '  ← chữ trong file bị mã hoá lạ, không dùng được (cần OCR)' : scan.length === pages.length ? '  ← bản scan (chưa có lớp chữ)' : ''}${tcvn3 ? `  (đã đổi font cũ TCVN3: ${tcvn3} trang)` : ''}`);
  } catch (e) {
    errors.push(`${d.soHieu} (${d.tenFile}): ${e.message}`);
    console.log(`${String(d.stt).padStart(3, '0')}  ${d.soHieu.padEnd(20)} LỖI`);
  }
}
index.taoLuc = new Date().toISOString();
await writeFile(join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 1));

const all = Object.values(index.docs);
const scanDocs = cat.taiLieu.filter((d) => index.docs[d.id] && index.docs[d.id].textPages === 0 && !index.docs[d.id].garbled);
const garbledDocs = cat.taiLieu.filter((d) => index.docs[d.id]?.garbled);
const partial = cat.taiLieu.filter((d) => index.docs[d.id] && index.docs[d.id].textPages > 0 && index.docs[d.id].scanPages.length > 0);
console.log(`\n— Tổng hợp (lần chạy này: ${docs.length} tài liệu, ${((Date.now() - t0) / 1000).toFixed(0)} giây) —`);
console.log(`Trang: ${totalPages} · có chữ: ${totalText} · scan/không có chữ: ${totalPages - totalText} · dung lượng: ${(totalBytes / 1048576).toFixed(2)} MB`);
console.log(`Toàn bộ danh mục: ${all.length}/${cat.taiLieu.length} tài liệu đã có dữ liệu chữ.`);
console.log(`Tài liệu hoàn toàn là bản scan: ${scanDocs.length}${scanDocs.length ? ' → ' + scanDocs.map((d) => d.soHieu).join(', ') : ''}`);
console.log(`Tài liệu chữ bị mã hoá lạ (coi như scan): ${garbledDocs.length}${garbledDocs.length ? ' → ' + garbledDocs.map((d) => d.soHieu).join(', ') : ''}`);
console.log(`Tài liệu có một số trang scan: ${partial.length}${partial.length ? ' → ' + partial.map((d) => `${d.soHieu} (${index.docs[d.id].scanPages.length} trang)`).join(', ') : ''}`);
console.log(errors.length ? `\nLỗi (${errors.length}):\n  - ${errors.join('\n  - ')}` : '\nLỗi: không có');
process.exit(errors.length ? 1 : 0);
