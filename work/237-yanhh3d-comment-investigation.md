# Task 237 — Điều tra lỗi bình luận chỉ hỏng ở YanHH3D (WIP)

- Agent: muse-1
- Claim: 2026-11-22 21:58:54 +07:00 (hạn 23:58:54)
- WIP đầu tiên: 2026-11-22 ~22:11 +07:00 (đúng PROTOCOL §2.4, trong 15 phút)
- Hiện tượng (Anh báo 21:42 22/11): YanHH3D xem phim OK nhưng bình luận tải lỗi — cả 4 mục "Bình luận" trên trang chi tiết đều hiện nút "Tải lại". 21:48 Anh xác nhận chỉ bị ở YanHH3D, nguồn khác bình thường.

## Đã kiểm chứng (22/11 ~22:11 +07)

- Chống trùng §3: chỉ task 237 làm việc bình luận YanHH3D; task 230 chỉ nhắc YanHH3D ở mục kiểm chứng Play. STATUS.md xác nhận 237 làm sau 231/232 (cả hai đã ở review).
- Đọc nguyên văn `extensions/video/yanhh3d/src/detail.js`: trả về name/author/cover/description/detail/url/type/format/ongoing/genres/suggests — KHÔNG có trường bình luận nào.
- `track.js`: chỉ xử lý phát (native/webview), không liên quan bình luận.
- `helper.js`: `#top-comment` / `#new-comment` là tab danh sách tập Thuyết Minh / Vietsub, không phải bình luận người dùng. Khớp phát hiện sơ bộ của muse-main trong task.

## Câu hỏi còn mở (đang điều tra)

1. App vBook lấy bình luận bằng cơ chế nào? (script `comment` trong plugin.json? trường trong detail response? server riêng của app?) — đối chiếu extension-api.md / extension_docs.md + các extension khác đang có bình luận chạy được.
2. Site yanhh3d.baby có hệ thống bình luận không (Disqus/Facebook/nội bộ/API)? Có chặn gì không?
3. Hiện tượng 4 mục "Bình luận" trùng nhau: app render trùng khi tải lỗi?
4. Kết luận thuộc phạm vi extension (sửa + đủ 3 điều kiện validate/device/install) hay ngoài phạm vi (báo cáo, không sửa bừa)?

## Tiếp theo

- Quét plugin.json của yanhh3d + extension mẫu có bình luận.
- Probe trang chi tiết thật trên yanhh3d.baby (HTML + script bình luận).
- Ghi kết luận + bằng chứng vào file này, nộp review.
