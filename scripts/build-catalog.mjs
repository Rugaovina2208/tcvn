// Sinh danh mục public/data/documents.json từ thư mục PDF + các file cấu hình trong data/.
//
// Cách chạy:   npm run catalog
//              npm run catalog -- --src "E:\Khac\TCVN"     (đổi thư mục PDF)
//
// Đầu vào:
//   - Thư mục PDF (mặc định D:\TCVN): tên file dạng "001. TCVN 4055-2012 - TÊN TÀI LIỆU.pdf"
//   - data/groups.json     : gán nhóm lĩnh vực theo STT
//   - data/drive-ids.json  : Drive file ID theo tên file
//   - data/overrides.json  : sửa tay một vài trường theo STT (vd năm của văn bản hợp nhất)
//   - data/hieu-luc.json   : tình trạng hiệu lực; chỉ dòng duyet = true được đưa vào danh mục
// Đầu ra:
//   - public/data/documents.json
//   - Báo cáo lỗi in ra màn hình. Có lỗi thì thoát với mã 1.
//
// Script chỉ đọc cấu trúc PDF để đếm trang, không đọc nội dung chữ.

import { readdir, readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { attachValidity } from './validity-check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const argSrc = process.argv.indexOf('--src');
const SRC_DIR = argSrc > 0 ? process.argv[argSrc + 1] : 'D:\\TCVN';
const OUT_FILE = join(ROOT, 'public', 'data', 'documents.json');

const TYPES = {
  TCVN: 'Tiêu chuẩn quốc gia',
  QCVN: 'Quy chuẩn kỹ thuật quốc gia',
  'NĐ': 'Nghị định',
  VBHN: 'Văn bản hợp nhất',
};

const errors = [];
const warnings = [];
const nfc = (s) => s.normalize('NFC');

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(join(ROOT, file), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw new Error(`Không đọc được ${file}: ${e.message}`);
  }
}

// "TỔ CHỨC THI CÔNG" -> "Tổ chức thi công"; giữ nguyên mã viết hoa (TCVN, BTCT...) nếu có.
function sentenceCase(upper) {
  const keep = new Set(['TCVN', 'QCVN', 'BTCT', 'BXD', 'CP']);
  const lower = upper
    .split(' ')
    .map((w) => (keep.has(w) ? w : w.toLocaleLowerCase('vi')))
    .join(' ');
  // Viết hoa chữ đầu câu và chữ đầu sau " - "
  return lower.replace(/(^|\s-\s)(\p{L})/gu, (m, p, c) => p + c.toLocaleUpperCase('vi'));
}

function slug(s) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Tách tên file. Trả về null nếu sai quy ước.
function parseFileName(file) {
  const m = nfc(file).match(/^(\d{3})\.\s+(TCVN|QCVN|NĐ|VBHN)\s+(\S+)\s+-\s+(.+)\.pdf$/i);
  if (!m) return null;
  const [, stt, loaiRaw, code, tenGoc] = m;
  const loai = loaiRaw.toUpperCase();
  let soHieu, nam = null;

  if (loai === 'TCVN' || loai === 'QCVN') {
    // 4055-2012 | 12705-5-2019 | 18-2021
    const c = code.match(/^(\d+(?:-\d+)?)-(\d{4})$/);
    if (!c) return { error: `số hiệu "${code}" không đúng dạng <số>[-<phần>]-<năm>` };
    nam = Number(c[2]);
    soHieu = `${loai} ${c[1]}:${c[2]}`;
  } else if (loai === 'NĐ') {
    // 207-2026-NĐ-CP
    const c = code.match(/^(\d+)-(\d{4})-(.+)$/);
    if (!c) return { error: `số hiệu "${code}" không đúng dạng <số>-<năm>-NĐ-CP` };
    nam = Number(c[2]);
    soHieu = `${c[1]}/${c[2]}/${c[3]}`;
  } else {
    // VBHN 03-BXD (tên file không có năm -> lấy từ overrides.json)
    const c = code.match(/^(\d+)-(.+)$/);
    if (!c) return { error: `số hiệu "${code}" không đúng dạng <số>-<cơ quan>` };
    soHieu = `${c[1]}/VBHN-${c[2]}`;
  }

  return {
    stt,
    loai,
    soHieu,
    maTep: `${loai} ${code}`,
    nam,
    tenGoc: tenGoc.trim(),
    ten: sentenceCase(tenGoc.trim()),
  };
}

async function countPages(path) {
  const bytes = await readFile(path);
  const pdf = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
    throwOnInvalidObject: false,
  });
  return pdf.getPageCount();
}

async function main() {
  const groupsCfg = await readJson('data/groups.json');
  const driveCfg = await readJson('data/drive-ids.json');
  const overridesCfg = await readJson('data/overrides.json', { docs: {} });

  // STT -> nhóm
  const groupOf = new Map();
  for (const g of groupsCfg.groups) {
    for (const s of g.stt) {
      if (groupOf.has(s)) errors.push(`STT ${s} nằm trong 2 nhóm: "${groupOf.get(s).name}" và "${g.name}"`);
      else groupOf.set(s, g);
    }
  }

  const driveIds = new Map(Object.entries(driveCfg.files).map(([k, v]) => [nfc(k), v]));
  const usedDriveKeys = new Set();

  let files;
  try {
    files = (await readdir(SRC_DIR)).map(nfc).filter((f) => f.toLowerCase().endsWith('.pdf')).sort();
  } catch (e) {
    console.error(`Không mở được thư mục PDF "${SRC_DIR}": ${e.message}`);
    process.exit(1);
  }

  const docs = [];
  for (const file of files) {
    const p = parseFileName(file);
    if (!p) {
      errors.push(`Tên sai quy ước: "${file}" (cần dạng "001. TCVN 4055-2012 - TÊN.pdf")`);
      continue;
    }
    if (p.error) {
      errors.push(`Tên sai quy ước: "${file}" — ${p.error}`);
      continue;
    }

    const ov = overridesCfg.docs?.[p.stt] ?? {};
    Object.assign(p, Object.fromEntries(Object.entries(ov).filter(([k]) => !k.startsWith('_'))));

    const group = groupOf.get(p.stt);
    if (!group) errors.push(`${p.stt} ${p.maTep}: chưa gán nhóm trong data/groups.json`);

    const driveId = driveIds.get(file) ?? null;
    if (driveId) usedDriveKeys.add(file);
    else errors.push(`${p.stt} ${p.maTep}: thiếu Drive ID trong data/drive-ids.json`);

    if (p.nam == null) errors.push(`${p.stt} ${p.maTep}: chưa có năm ban hành (thêm vào data/overrides.json)`);

    const full = join(SRC_DIR, file);
    let soTrang = null;
    try {
      soTrang = await countPages(full);
    } catch (e) {
      errors.push(`${p.stt} ${p.maTep}: không đếm được số trang (${e.message})`);
    }
    const { size } = await stat(full);

    docs.push({
      id: slug(p.maTep),
      stt: p.stt,
      loai: p.loai,
      loaiTen: TYPES[p.loai],
      soHieu: p.soHieu,
      nam: p.nam,
      ...(p.ngayBanHanh ? { ngayBanHanh: p.ngayBanHanh } : {}),
      ten: p.ten,
      tenGoc: p.tenGoc,
      nhom: group?.id ?? null,
      nhomTen: group?.name ?? null,
      soTrang,
      dungLuong: size,
      driveId,
      tenFile: file,
    });
    process.stdout.write('.');
  }
  process.stdout.write('\n');

  // Trùng lặp
  for (const key of ['stt', 'id', 'soHieu', 'driveId']) {
    const seen = new Map();
    for (const d of docs) {
      if (d[key] == null) continue;
      if (seen.has(d[key])) errors.push(`Trùng ${key} "${d[key]}": ${seen.get(d[key])} và ${d.tenFile}`);
      else seen.set(d[key], d.tenFile);
    }
  }
  // Tình trạng hiệu lực
  const validity = attachValidity(docs, await readJson('data/hieu-luc.json', { docs: {} }));
  errors.push(...validity.errors);
  warnings.push(...validity.warnings);

  // Cấu hình thừa (không ảnh hưởng dữ liệu, chỉ cảnh báo)
  for (const k of driveIds.keys()) {
    if (!usedDriveKeys.has(k)) warnings.push(`drive-ids.json có tên file không còn trong thư mục PDF: "${k}"`);
  }
  const sttSet = new Set(docs.map((d) => d.stt));
  for (const s of groupOf.keys()) {
    if (!sttSet.has(s)) warnings.push(`groups.json có STT ${s} nhưng không có file PDF tương ứng`);
  }

  const out = {
    phienBan: 1,
    taoLuc: new Date().toISOString(),
    soTaiLieu: docs.length,
    loai: Object.entries(TYPES).map(([id, name]) => ({ id, name })),
    nhom: groupsCfg.groups.map(({ id, name }) => ({ id, name })),
    taiLieu: docs,
  };
  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(out, null, 2) + '\n', 'utf8');

  const tongTrang = docs.reduce((s, d) => s + (d.soTrang ?? 0), 0);
  console.log(`\nĐã ghi ${docs.length} tài liệu (${tongTrang} trang) vào public/data/documents.json`);
  console.log(`Tình trạng hiệu lực: ${validity.approved}/${docs.length} tài liệu đã duyệt`);
  console.log('\n=== BÁO CÁO DANH MỤC ===');
  if (errors.length === 0) console.log('Lỗi: không có ✔');
  else {
    console.log(`Lỗi (${errors.length}):`);
    errors.forEach((e) => console.log('  ✘ ' + e));
  }
  if (warnings.length) {
    console.log(`Cảnh báo (${warnings.length}):`);
    warnings.forEach((w) => console.log('  ! ' + w));
  }
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
