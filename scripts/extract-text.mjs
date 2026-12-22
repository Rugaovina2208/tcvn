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
import { loadOcr, applyOcr } from './ocr-store.mjs';
import { joinItems, tidy, letters, looksTcvn3, fromTcvn3 as fromTcvn3Raw } from '../src/pagetext.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SRC_DIR = arg('--src') ?? 'D:\\TCVN';
const ONLY = arg('--only');
const OUT_DIR = join(ROOT, 'public', 'data', 'text');
const MIN_CHARS = 40;
const ASSETS = join(ROOT, 'node_modules', 'pdfjs-dist');

// Ghép mẩu chữ, đổi font cũ TCVN3: dùng chung với Trình đọc (src/pagetext.js)
const pageText = (content) => tidy(joinItems(content.items).raw);
const fromTcvn3 = (s) => tidy(fromTcvn3Raw(s));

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
    // Trang scan đã nhận dạng chữ (npm run ocr) → điền chữ OCR vào
    const { pages: filled, ocrPages, ocrConf } = applyOcr(pages, scan, await loadOcr(d.id));
    const body = JSON.stringify({ id: d.id, pages: filled });
    const file = join(OUT_DIR, `${d.id}.json`);
    await writeFile(file, body);
    const bytes = (await stat(file)).size;
    index.docs[d.id] = { pages: pages.length, textPages: pages.length - scan.length, scanPages: scan, bytes, ...(tcvn3 ? { tcvn3Pages: tcvn3 } : {}), ...(garbled ? { garbled: true } : {}), ...(ocrPages.length ? { ocrPages, ocrConf } : {}) };
    totalPages += pages.length; totalText += pages.length - scan.length; totalBytes += bytes;
    console.log(`${String(d.stt).padStart(3, '0')}  ${d.soHieu.padEnd(20)} ${String(pages.length).padStart(5)}  ${String(pages.length - scan.length).padStart(6)}  ${String(scan.length).padStart(4)}   ${(bytes / 1024).toFixed(0).padStart(6)} KB${garbled ? '  ← chữ trong file bị mã hoá lạ, không dùng được (cần OCR)' : scan.length === pages.length ? '  ← bản scan (chưa có lớp chữ)' : ''}${tcvn3 ? `  (đã đổi font cũ TCVN3: ${tcvn3} trang)` : ''}${ocrPages.length ? `  (+ ${ocrPages.length} trang chữ OCR)` : ''}`);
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
