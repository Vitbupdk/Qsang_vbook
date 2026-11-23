# MangaDex (mangadex.org)

Extension truyện tranh vBook đọc manga/manhwa/manhua từ API JSON công khai
của MangaDex (`https://api.mangadex.org`, không cần đăng nhập, rate limit
5 request/giây). Nội dung là bản dịch fan (scanlation) do các nhóm dịch
đăng trên MangaDex.

## Cách hoạt động

- Danh sách/tìm kiếm chỉ lấy truyện có bản dịch tiếng Việt và có chương
  đọc được, mức nội dung `safe` + `suggestive` (không đưa nội dung NSFW
  vào danh sách chung).
- Mục lục ưu tiên bản dịch tiếng Việt; truyện chưa có bản Việt thì dùng
  bản tiếng Anh. Nhiều nhóm dịch cùng một số chương thì giữ bản nhiều
  trang nhất.
- Chương trỏ ra nguồn ngoài (`externalUrl`, vd MangaPlus) và chương
  `pages = 0` bị bỏ qua vì không đọc trực tiếp được trong app.
- Ảnh chương lấy qua API at-home (`/at-home/server/<id>`): bản đầy đủ
  (`data`) làm link chính, bản nhẹ (`data-saver`) làm fallback.
- Mọi request API gửi User-Agent trung tính `vBook-MangaDex/1.0` (UA
  trình duyệt bị đẩy sang trang xác minh, UA trống bị từ chối) và đi qua
  pacing/retry của `pacedFetch` (file rate-limit.js).

## Kiểm chứng (2026-11-22)

Chuỗi live đã kiểm chứng trên máy muse-1: search → detail → toc (Chainsaw
Man: 233 chương tiếng Việt) → at-home → ảnh thật (JPEG 1000×500). Golden
fixture ở `test.json`, fixture sức khỏe ở `health.json`.
