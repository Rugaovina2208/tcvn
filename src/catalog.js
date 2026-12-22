// Đọc danh mục tài liệu (sinh bởi: npm run catalog).

let cache = null;

/** @returns {Promise<{nhom:{id,name}[], loai:{id,name}[], taiLieu:object[]}>} */
export async function loadCatalog() {
  if (cache) return cache;
  const res = await fetch(`${import.meta.env.BASE_URL}data/documents.json`);
  if (!res.ok) throw new Error(`Không tải được danh mục (HTTP ${res.status})`);
  cache = await res.json();
  cache.byId = new Map(cache.taiLieu.map((d) => [d.id, d]));
  return cache;
}
