// Tìm kiếm theo thông tin văn bản (số hiệu, tên, năm, nhóm, loại).
// Không phụ thuộc trình duyệt -> chạy được cả trong Node để kiểm thử (npm run test:search).
//
// Quy tắc:
//  - Bỏ dấu tiếng Việt, không phân biệt hoa/thường: "be tong" = "Bê tông".
//  - Dấu câu coi như khoảng trắng: "4453:1995" = "4453-1995" = "4453 1995".
//  - Mỗi từ gõ vào phải khớp với ĐẦU một từ trong tài liệu (tất cả các từ đều phải khớp).
//    Ví dụ "coc khoan" khớp "Cọc khoan nhồi", "445" khớp "4453".

/** Bỏ dấu 1 ký tự, luôn trả về đúng 1 ký tự (để vị trí chữ giữ nguyên khi tô sáng). */
export function foldChar(ch) {
  if (ch === 'đ' || ch === 'Đ') return 'd';
  const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const c = base.length === 1 ? base : ch.toLowerCase();
  return /[a-z0-9]/.test(c) ? c : ' ';
}

/** Chuẩn hoá chuỗi: cùng độ dài với chuỗi gốc, chỉ còn a-z, 0-9 và khoảng trắng. */
export function fold(s) {
  let out = '';
  for (const ch of String(s ?? '')) out += foldChar(ch);
  return out;
}

/** Tách câu tìm thành các từ đã chuẩn hoá. */
export function tokenize(query) {
  return fold(query.normalize('NFC')).split(' ').filter(Boolean);
}

const startsWord = (text, i) => i === 0 || text[i - 1] === ' ';

function hasWordPrefix(text, token) {
  let i = text.indexOf(token);
  while (i !== -1) {
    if (startsWord(text, i)) return true;
    i = text.indexOf(token, i + 1);
  }
  return false;
}

/** Mọi từ trong `tokens` đều khớp đầu một từ của đoạn chữ ĐÃ qua fold(). */
export const matchFolded = (folded, tokens) => tokens.every((t) => hasWordPrefix(folded, t));

/** Chuỗi để tìm của một tài liệu (tính một lần rồi lưu lại). */
const haystacks = new WeakMap();
function haystack(doc) {
  let h = haystacks.get(doc);
  if (!h) {
    h = ' ' + fold([doc.soHieu, doc.loai, doc.loaiTen, doc.nam, doc.ten, doc.nhomTen].join(' ')).replace(/ +/g, ' ');
    haystacks.set(doc, h);
  }
  return h;
}

/** Tài liệu có khớp câu tìm không. Câu tìm rỗng = khớp tất cả. */
export function matches(doc, tokens) {
  if (!tokens.length) return true;
  const h = haystack(doc);
  return tokens.every((t) => hasWordPrefix(h, t));
}

export function search(docs, query) {
  const tokens = tokenize(query);
  return docs.filter((d) => matches(d, tokens));
}

/**
 * Tô sáng các đoạn khớp. Trả về HTML đã chống chèn mã.
 * @param {string} text  chữ gốc (có dấu)
 * @param {string[]} tokens  kết quả tokenize()
 * @param {(s:string)=>string} esc  hàm chống chèn HTML
 */
export function highlight(text, tokens, esc) {
  text = String(text ?? '');
  if (!tokens.length) return esc(text);
  const chars = [...text];
  const f = fold(text);
  const marked = new Array(chars.length).fill(false);
  for (const t of tokens) {
    let i = f.indexOf(t);
    while (i !== -1) {
      if (startsWord(f, i)) for (let k = i; k < i + t.length; k++) marked[k] = true;
      i = f.indexOf(t, i + 1);
    }
  }
  let html = '';
  let open = false;
  chars.forEach((ch, k) => {
    if (marked[k] && !open) { html += '<mark>'; open = true; }
    if (!marked[k] && open) { html += '</mark>'; open = false; }
    html += esc(ch);
  });
  return open ? html + '</mark>' : html;
}
