// Tải file PDF từ Google Drive qua Drive API v3 (cần API key trong .env.local).

const API_KEY = import.meta.env.VITE_GDRIVE_API_KEY;

export const driveViewUrl = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

/** Lỗi có `kind` để giao diện hiện lời nhắn dễ hiểu. */
export class DriveError extends Error {
  constructor(kind, message, detail = '') {
    super(message);
    this.kind = kind; // offline | not-found | forbidden | blocked-key | bad-key | quota | no-key | aborted | other
    this.detail = detail;
  }
}

async function errorFromResponse(res) {
  let reason = '';
  let msg = '';
  try {
    const j = await res.json();
    reason = j?.error?.errors?.[0]?.reason ?? j?.error?.status ?? '';
    msg = j?.error?.message ?? '';
  } catch { /* nội dung không phải JSON */ }
  const detail = `HTTP ${res.status}${reason ? ` · ${reason}` : ''}`;
  const blob = `${reason} ${msg}`;

  if (res.status === 404 || reason === 'notFound')
    return new DriveError('not-found', 'Không tìm thấy file trên Google Drive. Có thể Drive ID sai, file đã bị xoá, hoặc file chưa được chia sẻ “Bất kỳ ai có đường liên kết”.', detail);
  if (/referer|referrer|requestBlocked|API_KEY_HTTP/i.test(blob))
    return new DriveError('blocked-key', 'API key không cho phép trang web này tải file. Cần thêm tên miền của webapp vào danh sách cho phép của API key (Google Cloud Console).', detail);
  if (res.status === 400 && /key/i.test(blob))
    return new DriveError('bad-key', 'API key không hợp lệ. Kiểm tra lại VITE_GDRIVE_API_KEY trong file .env.local.', detail);
  if (res.status === 400)
    return new DriveError('not-found', 'Drive ID của tài liệu này không đúng định dạng. Kiểm tra lại dòng tương ứng trong data/drive-ids.json rồi chạy npm run catalog.', detail);
  if (res.status === 429 || /rateLimit|quota/i.test(blob))
    return new DriveError('quota', 'Google Drive đang tạm giới hạn lượt tải file này. Đợi vài phút rồi thử lại.', detail);
  if (res.status === 403)
    return new DriveError('forbidden', 'Google Drive từ chối cho tải file. Kiểm tra file đã chia sẻ “Bất kỳ ai có đường liên kết – Người xem” chưa.', detail);
  return new DriveError('other', 'Google Drive trả về lỗi khi tải file.', detail);
}

async function metadataReachable(id, signal) {
  try {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id&key=${encodeURIComponent(API_KEY)}`, { signal });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Tải toàn bộ nội dung file.
 * @param {string} id  Drive file ID
 * @param {{expectedSize?:number, signal?:AbortSignal, onProgress?:(loaded:number,total:number)=>void}} opt
 * @returns {Promise<Uint8Array>}
 */
export async function downloadFile(id, { expectedSize = 0, signal, onProgress } = {}) {
  if (!API_KEY) throw new DriveError('no-key', 'Chưa có API key. Thêm VITE_GDRIVE_API_KEY vào file .env.local rồi chạy lại npm run dev.');
  if (!id) throw new DriveError('not-found', 'Tài liệu này chưa có Drive ID trong danh mục.');

  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${encodeURIComponent(API_KEY)}`;
  let res;
  try {
    res = await fetch(url, { signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new DriveError('aborted', 'Đã huỷ tải.');
    // Google tạm chặn mạng này ("máy tính hoặc mạng của bạn có thể đang gửi truy vấn tự động"): trả trang lỗi
    // không kèm CORS → trình duyệt chỉ báo "Failed to fetch", giống mất mạng. Phân biệt bằng cách hỏi thông tin
    // file (không tải nội dung): hỏi được nghĩa là mạng vẫn tốt, chỉ lượt tải file đang bị chặn.
    if (navigator.onLine !== false && (await metadataReachable(id, signal)))
      throw new DriveError('quota', 'Google đang tạm chặn tải file từ mạng này (thường do tải nhiều lần trong thời gian ngắn). Thường tự hết sau vài giờ. Trong lúc chờ: dùng mạng khác (vd 4G) hoặc bấm “Mở trên Google Drive”.', e.message);
    throw new DriveError('offline', 'Không kết nối được tới Google Drive. Kiểm tra mạng (Wi-Fi / 4G) rồi bấm Thử lại.', e.message);
  }
  if (!res.ok) throw await errorFromResponse(res);

  const total = Number(res.headers.get('content-length')) || expectedSize || 0;
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onProgress?.(buf.length, buf.length);
    return buf;
  }

  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onProgress?.(loaded, total);
    }
  } catch (e) {
    if (e.name === 'AbortError') throw new DriveError('aborted', 'Đã huỷ tải.');
    throw new DriveError('offline', 'Mất kết nối trong lúc tải file. Kiểm tra mạng rồi bấm Thử lại.', e.message);
  }

  const out = new Uint8Array(loaded);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}
