# 246 — HHTQ Vietsub lỗi mở tập 94 (Tru Tiên): hồ sơ điều tra

- Ngày: 2026-11-23. Người làm: muse-1 (Ú). Task: muse-teamwork 246-sua-hhtqvietsub-loi-mo-tap-94-tru-tien.
- Báo lỗi: Anh báo 07:36 23/11 — HHTQ Vietsub v3 mở tập 94 Tru Tiên lỗi, tập 1 OK.

## Khảo sát code (trước khi probe live)

- hhtqvietsub v3 `chap.js`: chỉ trả 1 server từ player.php (stream trực tiếp nếu có,
  ngược lại URL embed trong iframe, ngược lại URL trang xem). Không có PhimAPI ở bước chap.
- hhtqvietsub v3 `track.js`: nếu data là URL embed thì đi đường embed (bóc stream ->
  bootstrap -> browser -> webview) và KHÔNG thử PhimAPI. PhimAPI chỉ được thử khi data là
  URL trang xem VÀ player.php trả rỗng. Hệ quả: tập nào player.php trả embed nhưng embed
  không phát được (host khác, VIP/webview-only, bootstrap niêm phong/Turnstile) thì kẹt ở
  webview, không có đường dự phòng native.
- `helper.js` của hhtqvietsub ĐÃ có sẵn `resolvePhimApiTracks` (giống hhkungfu) nhưng
  chap.js chưa dùng.
- Đối chứng hhkungfu v8 `chap.js`: PhimAPI native lên đầu, rồi stream hhtq.press
  (`resolveHhtqPressStream`: player.php -> embed -> bootstrap), rồi 4 server player.php,
  cuối cùng Webview Trang Nguồn. `track.js` cũng thử hhtq/PhimAPI trước player.php.
- Fixture `test.json` của hhtqvietsub (khảo sát 20/11): Tru Tiên post 103, 94 tập.
  Tập 1 embed: embed1.streamc.xyz/embed.php. Tập 94 embed: tenmienphu68.lol/mediav2/tap-94-sv1.
  Hai tập dùng HAI host embed khác nhau — khớp triệu chứng "tập 1 OK, tập 94 lỗi".
  Từ VM, tenmienphu68 trả 403 nên chỉ kiểm chứng phát thật được trên điện thoại.

## Giả thuyết cần kiểm chứng bằng probe live

1. player.php tập 94 vẫn trả embed tenmienphu68 (khác host tập 1) — đường embed này gãy trên máy Anh.
2. PhimAPI có tập 94 Tru Tiên với link_m3u8 hợp lệ — nếu có, sửa v4 = đưa PhimAPI native
   lên đầu chap.js (như hhkungfu) + track.js thử PhimAPI khi đường embed thất bại.
   Không bypass VIP: chỉ dùng API công khai khớp đúng tập + xếp tầng dự phòng.

## Kết quả probe live (23/11/2026, từ VM, paced 1 request/lần)

- GET https://hhtq.press/tru-tien -> 200 (92.911B), post_id=103, h1 "Tru Tiên".
- GET /-tru-tien/tap-1-sv1.html -> 200, episode_slug=tap-1; tap-94 -> 200, episode_slug=tap-94.
- player.php tập 1 -> 200, sources iframe embed1.streamc.xyz/embed.php?hash=d6774c3b... (trùng fixture 20/11).
- player.php tập 94 -> 200, sources iframe tenmienphu68.lol/mediav2/tap-94-sv1?skip_intro=2-21.
  => Hai tập dùng hai host embed khác nhau, xác nhận live.
- GET embed tập 1 (streamc) từ VM -> 200 (7.123B), có khối stream-bootstrap, không có .m3u8 dạng chữ
  (đúng đường bootstrap mà track v3 đã xử lý, Anh xác nhận tập 1 OK).
- GET embed tập 94 (tenmienphu68) từ VM -> 403 (25B): host chặn IP datacenter như đã biết,
  không đọc được HTML thật từ VM nên không kết luận được bên trong có .m3u8 dạng chữ hay
  stream-bootstrap — chỉ kiểm chứng được trên điện thoại (IP di động).
- PhimAPI GET /phim/tru-tien -> 200 nhưng là bản lẻ (type single, 1 tập) — bị
  isValidPhimApiMovie loại đúng cho series.
- PhimAPI search "Tru Tiên" -> 4 kết quả; bản hoạt hình là slug tru-tien-hoat-hinh
  (type hoathinh, 78 tập tap-01..tap-78, có link_m3u8). Tập 94 KHÔNG có trên PhimAPI.
  => PhimAPI-first giúp tập 1-78 nhưng không tự sửa được tập 94.
- Đối chứng hhkungfu v8 (fixture 21/11): "Tập mới ngoài PhimAPI (vd. Tập 94) tự động lấy
  Native stream từ hhtq.press -> tenmienphu68.lol" — hhkungfu lấy được native từ chính
  embed tenmienphu68. Hai khác biệt code so với hhtqvietsub v3:
  (a) extractMediaFromEmbedHtml gỡ escape "\/" trên toàn text trước khi regex .m3u8/.mp4,
      còn streamFromText của hhtqvietsub chỉ gỡ escape trên URL đã bóc được (regex
      https?:\/\/ không khớp dạng https:\/\/...);
  (b) fallback webview của hhkungfu là HTML iframe động (createPlayerHtml, giữ
      window.self !== window.top + Referer hợp lệ), còn v3 mở thẳng URL embed ở cấp top-level.

## Đã sửa (v3 -> v4, branch feature/246-...)

- chap.js: thêm server Native HLS từ PhimAPI (primary trước, secondary sau) lên đầu
  (helper resolvePhimApiTracks đã có sẵn), giữ Server player.php, thêm Webview Trang Nguồn.
- track.js: streamFromText gỡ escape "\/" toàn text trước khi regex (khớp hhkungfu);
  fallback cuối đường embed đổi sang webview iframe động createPlayerHtml/embedWebviewResult
  thay vì mở thẳng URL embed. Đường bootstrap/browser/watch-URL giữ nguyên.
- plugin.json version 3 -> 4; test.json thêm case chap tập 1 (Native HLS + Server 1) và ghi chú v4.
- Không bypass VIP: chỉ dùng PhimAPI công khai khớp đúng tập + player.php của site + webview iframe.
- Còn thiếu để merge: validate PASS (đang chạy), build plugin.zip + build-catalog,
  device test + install code 200 + Anh bấm Play thật tập 94 (muse-main chạy forwarder,
  muse-1 không có đường tới điện thoại Anh).
