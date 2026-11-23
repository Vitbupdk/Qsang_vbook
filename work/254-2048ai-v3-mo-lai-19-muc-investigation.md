# Task 254 — 2048ai v3: mở lại 19 mục video + điều tra 2 mục bài đăng

Ngày: 23/11/2026. Worker: muse-1. Nguồn: API công khai https://madouai.xyz/api/v1 (kiểm chứng live 23/11 ~18:30).

Quyết định của Anh (16:46 23/11): mở lại hết, chỉ giữ 换妻达人 (id 12, post) loại bỏ.

## 1. Kiểm chứng categories (GET /api/v1/categories, 23/11)

API trả 28 mục. Trạng thái `enabled` quyết định mở hay không:

| id | Tên | type | enabled | Kết luận v3 |
|----|-----|------|---------|-------------|
| 1 | 国产自拍（最新更新） | video | true | MỞ LẠI (tổng 2711) |
| 2 | AV - 中文字幕 | video | true | Đang giữ (1072) |
| 3 | 交友闲谈 | post | true | Bài đăng — không mở trong ext video (mục 2) |
| 4 | 探花大神 | video | true | MỞ LẠI (768) |
| 6 | 麻豆原创AI | video | true | Đang giữ (118) |
| 7 | 91大神 | video | true | MỞ LẠI (484) |
| 8 | AV - 无码流出 | video | true | MỞ LẠI (5363) |
| 9 | 麻豆传媒 | video | true | Đang giữ (218) |
| 10 | 麻豆x性吧联合原创 | video | true | Đang giữ (81) |
| 11 | 清纯少女 | video | **false** | KHÔNG MỞ — đã tắt trên hệ thống (API vẫn trả 113 video cũ, nhưng mục đã tắt) |
| 12 | 换妻达人 | post | false | GIỮ LOẠI BỎ theo chốt của Anh 16:46 |
| 13 | 清纯少女 | video | true | MỞ LẠI — id còn hoạt động của cặp trùng tên (710) |
| 14 | 重口调教 | video | true | MỞ LẠI (584) |
| 15 | 直播大秀 | video | true | MỞ LẠI (422) |
| 16 | 网红主播 | video | true | MỞ LẠI (617) |
| 17 | 媚黑母狗 | video | true | MỞ LẠI (218) |
| 18 | 白虎少女 | video | true | MỞ LẠI (352) |
| 19 | 黑料吃瓜 | video | true | MỞ LẠI (323) |
| 20 | 破解偷拍 | video | true | MỞ LẠI (734) |
| 21 | 反差母狗 | video | true | MỞ LẠI (531) |
| 22 | 白虎嫩妹 | video | true | MỞ LẠI (495) |
| 23 | 家庭乱伦 | video | true | MỞ LẠI (852) |
| 24 | 熟女偷情 | video | true | MỞ LẠI (587) |
| 25 | 网黄原创 | video | true | MỞ LẠI (553) |
| 26 | 每日吃瓜 | post | true | Bài đăng — không mở trong ext video (mục 2) |
| 27 | 每日更新 | video | true | MỞ LẠI (2368) |
| 28 | 世界杯专栏 | video | true | MỞ LẠI (170) |
| 29 | 成人短剧 | video | **false** | KHÔNG MỞ — đã tắt trên hệ thống (đúng như task ghi) |

Đã dò từng mục bằng `GET /api/v1/videos?categoryId=<id>&page=1&size=2`: cả 19 mục mở lại đều trả video có `categoryId` khớp đúng mục đó (không lẫn mục khác), tổng số như cột trên.

Cặp 清纯少女 trùng tên: id 11 `enabled=false`, id 13 `enabled=true` → mở id 13, không mở id 11.

## 2. Điều tra 2 mục bài đăng (3 交友闲谈, 26 每日吃瓜)

- API bài đăng: `GET /api/v1/posts?categoryId=3|26` trả 200, items có `postType` = `image_text` / `image_text_video`, gồm `images[]`, `content` (chữ), `videoUrl` thường `null`.
- API video với `categoryId=3` trả rỗng (`total=0`) — bài đăng không nằm trong luồng video.
- Extension 2048ai là type `video`: luồng detail → toc → chap → track phát HLS qua proxy m3u8. Bài đăng ảnh/chữ không có luồng HLS để phát; đưa vào danh sách video sẽ tạo mục bấm Play không chạy (dead item).

**Kết luận:** không hiện được bài đăng trong extension video này. v3 KHÔNG mở 2 mục bài đăng (ghi rõ trong code helper.js). Phương án nếu Anh muốn xem bài đăng sau này: tách extension riêng type comic/novel đọc `/api/v1/posts` (ảnh + chữ), hoặc bỏ qua hẳn. Cần Anh quyết, không build mù.

## 3. Thay đổi code v3 (version 2 → 3)

- `helper.js`: `ALLOWED_CATS` 4 → 23 mục (thêm 1, 4, 7, 8, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 28); `CAT_NAMES` đủ 23 tên thật; comment đầu file ghi rõ mục KHÔNG mở (11, 29, 3, 12, 26) và lý do — đặc biệt 12 换妻达人 là mục Anh chốt loại bỏ, không ai mở nhầm.
- `home.js`: 23 tab video (4 mục phim trường xếp trước) + tab Phim ngắn.
- `genre.js`: 23 mục, cùng thứ tự.
- `search.js`: không đổi logic — bộ lọc `listItems` tự áp dụng danh sách 23 mục mới (search vẫn lọc đúng danh sách được phép, kể cả khi API search trả mục ngoài danh sách).
- `plugin.json`: version 3, description cập nhật. Regexp URL giữ nguyên (cùng dạng `/media/video/<id>`).
- `test.json`: thêm 3 fixture cho mục mở lại (cat 1, 13, 27; tiêu đề thật trên site 23/11).

Branch: tạo từ `main` (branch `feature/2048ai` đã merge + bị xóa trên remote, v1+v2 đã ở main — registry 139).

## 4. Kiểm chứng còn thiếu (cần muse-main + Anh)

Worker không có forwarder tới điện thoại Anh nên chưa chạy device test / install. Cần muse-main chạy: validate lại + device test (code 0) + install (code 200), rồi Anh bấm Play thật ở vài mục mở lại (ít nhất cat 1, 13, 27) xác nhận trước khi merge — đúng luật vBook.
