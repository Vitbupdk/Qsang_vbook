# Gimy愛劇迷 — video extension (aigm.tv)

## Nguồn

- Site: https://aigm.tv — Gimy愛劇迷, kho phim miễn phí, không cần đăng nhập.
  Phim bộ/lẻ, hoạt hình,綜藝, phim Lục/Hàn/Mỹ/Nhật/Thái/Đài Loan/Hồng Kông,
  phụ đề tiếng Trung, nhiều tuyến phát (đổi tuyến khi một tuyến chậm).
- Trang phim: `/play/<id 11 ký tự>` (vd. `MUI3Jvs2zgT`); tập phim:
  `?ep=<mùa>-<tập>` (vd. `?ep=1-6` là mùa 1 tập 6).
- Ảnh bìa: `cdn2.picsu.pics/upload/vod/<ngày>-<n>/<hash>.jpg`.

## Khảo sát thật 05/12/2026

- Trang chủ đọc được qua trình thu thập: ~40 phim mới nhất, mỗi phim có
  tiêu đề, trạng thái (`更新至07`, `已完結`, `HD中字`, `HD國語`, `HD粵語`,
  `HD`, `正片`...), thể loại, vùng, năm, ngày cập nhật, diễn viên, giới thiệu.
- 2 trang `/play/` đọc được: `MUI3Jvs2zgT` (Thiên đường đảo nghi vấn mùa 6,
  cập nhật đến 8 tập, 2026-06-01) và `y2il009nO0j?ep=1-6` (Chung cực phạt
  mộc đạt nhân tập 6, đã hoàn kết); cộng `3Xk4HUqVgRe` (千陽, trọn 6 tập)
  và `I3wO0xc2YxV?ep=1-23` (Đảm tiểu cẩu anh hùng tập 23).
- **Cloudflare chặn mọi fetch từ IP máy chủ** (403 `Attention Required`,
  cả trang HTML lẫn `/api.php/provide/vod/`, cả qua r.jina.ai; Wayback
  không có snapshot). Vì vậy DOM chi tiết của trang `/play/` (nút tuyến
  phát, danh sách tập, player) **chưa đọc được từ HTML thật** — code dùng
  selector theo cấu trúc đã xác minh (link `/play/`, meta `og:*`, JSON-LD,
  `?ep=`, chữ trạng thái) + nhiều lớp fallback, và **bắt buộc kiểm chứng
  trên máy thật (R2.5) trước khi merge**.
- Không có mirror drop-in đã xác minh: `gimytv.io` / `gimytv.st` là giao
  diện maccms khác (`/voddetail2/`) nên không đưa vào `MIRRORS`.

## Những điểm chưa xác minh — device test phải trả lời

1. **Endpoint tìm kiếm**: `search.js` thử lần lượt `/search?wd=`,
   `/search?keyword=`, `/search/<từ>`, `/search?query=` — dạng nào trả
   link `/play/` thật thì thắng. Sau khi biết dạng đúng, rút gọn danh
   sách chỉ còn dạng đó.
2. **Danh sách tập**: trang `/play/` có liệt kê link `?ep=` hay không.
   Nếu không, `toc.js` suy ra tập từ con số `更新至N集` của chính site.
3. **Tuyến phát + host stream**: `chap.js` đọc nút tuyến trên trang xem;
   `track.js` quét `.m3u8`/`.mp4` trong HTML/JSON player, không ra thì
   trả `auto` với trang xem. Bấm Play thật trên Mate20X mới kết luận
   được hình có chạy không (ghi rõ host stream + loại `native`/`auto`).
4. **Genre**: `genre.js` đọc link nav thật trên trang chủ theo nhãn
   (`電影`, `電視劇`, `動漫`, `綜藝`...). Nếu nav dùng nhãn khác thì
   bổ sung nhãn vào danh sách trong `genre.js`.

## Vòng đời

`search` (tìm kiếm + render danh sách cho tab home/genre) → `detail`
(`/play/<id>`) → `toc` (tập, `?ep=`) → `chap` (tuyến phát) → `track`
(`native` `.m3u8`/`.mp4` → `auto` trang xem).

- `home.js` chỉ có 1 tab tĩnh `Mới Cập Nhật` (`/`): trang chủ của Gimy
  chính là trang danh sách mới cập nhật (đã xác minh), không phải trang
  giới thiệu — xem ghi chú trong `home.js` về quy tắc 9.
- Không hỗ trợ: bình luận, phim gợi ý (site không lộ endpoint).
- Pacing: `rateLimitDelay()` trước mỗi request; fetch qua
  `fetch-helpers.js` (tự rơi xuống trình duyệt của app khi gặp trang
  challenge Cloudflare), không xoay User-Agent.

## Mẫu kiểm chứng (test.json)

- Tìm `天堂島疑雲` → Thiên đường đảo nghi vấn mùa 6; tìm `兩京十五日` →
  phim mới nhất 05/12.
- Detail `MUI3Jvs2zgT` / `3Xk4HUqVgRe`; toc `y2il009nO0j` (6 tập),
  `I3wO0xc2YxV` (23 tập).
- `track.js` không có case trong `test.json` vì host stream chưa biết
  trước khi bấm Play thật — kiểm chứng bằng R2.5 trên Mate20X.
