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

## Kết quả probe live

(Chờ điền sau khi probe — xem các mục dưới.)

## Kế hoạch sửa (v3 -> v4)

- chap.js: thêm server Native HLS từ PhimAPI (primary trước, secondary sau) lên đầu,
  giữ server player.php hiện tại, thêm Webview Trang Nguồn cuối cùng.
- track.js: giữ nguyên đường embed; khi data là URL trang xem và player rỗng thì đã có
  PhimAPI (giữ nguyên). Cân nhắc thêm PhimAPI fallback khi embed không ra stream — chỉ
  làm nếu probe cho thấy cần và không phá hành vi tập 1 đang OK.
- Bump plugin.json version 3 -> 4, build lại plugin.zip bằng scripts/cli.js,
  build-catalog, validate PASS. Device test + install + Anh Play tập 94 do muse-main/Anh
  xác nhận trước merge (muse-1 không có forwarder điện thoại).
