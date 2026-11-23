# 250 — Chẩn đoán lỗi ảnh bìa 19 nguồn nhóm B (Việt + Nhật + còn lại)

- Ngày: 23/11/2026, muse-1 (Ú). Task research — chỉ chẩn đoán, không sửa code.
- Bối cảnh: Anh gửi 40 ảnh chụp màn hình (11:05–11:06 23/11) các nguồn vBook
  bị lỗi ảnh bìa (thẻ truyện chỉ hiện khối màu). Nhóm B = 19 nguồn dưới đây
  (nhóm A do muse-2 làm ở task 249).

## Phương pháp

1. Đọc code extension trước (file nào trả cover, selector nào, đọc src hay
   data-src, có resolve URL tương đối không) — C-008.
2. Fetch trang danh sách live (paced, 1 request/lần), xem thẻ img thật.
3. Test URL bìa thật (có/không Referer) khi cần phân biệt hotlink.
4. Phân loại: (a) lazy-load data-src; (b) URL tương đối chưa resolve;
   (c) CDN chặn hotlink/Referer; (d) URL có chữ ký hết hạn;
   (e) site không có bìa thật (暂无封面); (f) extension trả sai/rỗng cover;
   (g) khác (ghi rõ).

Lưu ý giới hạn: nhiều site Trung/Đài không tải được từ VM (HTTP 0/timeout
hoặc 403 — IP datacenter bị chặn). Với các nguồn đó, kết luận dựa trên đọc
code và ghi rõ "Chưa xác định" ở phần live, không đoán.

## Bảng chẩn đoán

| Nguồn | Thư mục | Cover URL lấy được? | Nguyên nhân | Gợi ý sửa |
|---|---|---|---|---|
| AkayTruyen | novel/akaytruyen | Có trong HTML nhưng ở srcset/picture (`cover-list-mobile.webp`, `cover-list-desktop.webp`) | (g) extension chỉ đọc `img src \|\| data-src`, không đọc srcset → dễ trả placeholder/rỗng; bìa là .webp | Đọc thêm srcset (lấy URL đầu) trong helper.js; kiểm chứng app render .webp |
| Bàn Long | novel/blhvip | Có (src == data-src trên trang chủ; CDN trả 200 cả 2 cách) | (g) chưa tìm thấy lỗi ở code + trang chủ từ VM — Chưa xác định | Kiểm chứng trên máy thật 1 truyện cụ thể; có thể bìa truyện dùng lazy khác trang chủ |
| DocLN | novel/docln | Có (`data-bg` URL thật i2.hako.vip, test 200) | (g) code đọc data-bg đúng; một số bìa là .webp — nghi app không render .webp | Kiểm chứng trên máy thật: truyện bìa .jpg có hiện không, .webp có hiện không |
| DocTruyen14 | novel/doctruyen14 | Không — site không có bìa ở đâu cả (chỉ banner) | (e) site không có bìa thật | Không sửa code; khối màu là đúng |
| 繁體小說 | novel/novels | Chưa xác định (live 403 từ VM) | Code đọc đúng `data-original` (list dùng img.lazy, src là nocover.jpg placeholder) — không thấy lỗi code | Kiểm chứng trên máy thật |
| PO18 | chinese_novel/po18me | Không — trang chi tiết không có cover thật (chỉ /baidu.png) | (e) site không có bìa thật | Không sửa code |
| 破万卷小说 | chinese_novel/powanjuan | Không — trang chi tiết không có ảnh bìa (chỉ logo) | (e) site không có bìa thật | Không sửa code |
| 全本同人小说 | chinese_novel/qbtr | Không — img src="" rỗng + cover.js trả 0 byte | (e) site không có bìa thật | Không sửa code |
| 七猫免费小说 | novel/qimao | Chưa xác định (live 0 từ VM) | Code dùng API (`image_link`/`thumb_url`) + fallback data-src, bỏ ảnh mặc định — không thấy lỗi code rõ ràng | Kiểm chứng trên máy thật |
| 书海阁 | novel/shuhaige | Detail: có (og:image, host tupianxs.com). List (book.js): markup `div.novelslist` không có img → cover "" | (e) ở tầng list (markup list không có bìa) | Nếu muốn có bìa ở list: phải lấy từ detail từng truyện (tốn request) — cân nhắc, không bắt buộc |
| 书迷楼 | chinese_novel/shumilouxs | Chưa xác định (live 0 từ VM) | Code đọc đúng `data-original` (src là nocover.jpg giữ chỗ), bỏ nocover — không thấy lỗi code | Kiểm chứng trên máy thật |
| Shushuwuxs | chinese_novel/shushuwuxs | Chưa xác định — HTML trang chủ (www) không có thẻ img/link truyện nào | (g) site có thể đã đổi cấu trúc/JS render; extension đọc `img src` ở #bookimg | Kiểm chứng cấu trúc site hiện tại khi sửa (fetch trang list thật của extension) |
| 手机小说 | chinese_novel/sjks88 | Không — trang chi tiết không có ảnh bìa | (e) site không có bìa thật | Không sửa code |
| Sto66 | chinese_novel/sto66 | List: không (theo thiết kế). Detail: có `.bookcover img` | (e) ở tầng list; site qua Cloudflare (cdn-cgi) | Không sửa list; detail giữ nguyên |
| TruyenC.com | novel/truyenc | Có URL nhưng CDN i.truyenc.com trả 403 từ VM (kể cả kèm Referer); URL có khoảng trắng chưa encode | (c) nghi CDN chặn hotlink/IP + (g) URL chứa khoảng trắng | Encode URL (space → %20); kiểm chứng hotlink trên máy thật (app có gửi Referer không) |
| Truyện Hay | novel/truyenhay | Có qua WP API featured_media (bài nào featured_media=0 thì không có bìa) | (e) theo từng bài (bài không có ảnh đại diện); code fetchCovers đúng | Không sửa code |
| uu看書 | chinese_novel/uuread | Thẻ cover: có (srcset, code tách đúng). List chính: markup không có bìa → "" | (e) ở tầng list chính; code thẻ cover đúng. Live 403 từ VM — Chưa xác định thêm | Không sửa code list; kiểm chứng thẻ cover trên máy thật |
| 小説を読もう | novel/yomou | Không — site không có ảnh bìa (chỉ logo) | (e) site không có bìa thật | Không sửa code |
| Zhenhunxiaoshuo | chinese_novel/zhenhunxiaoshuo | Không — detail không có img nào ngoài logo | (e) site không có bìa thật | Không sửa code |

## Kế hoạch sửa theo cụm nguyên nhân

1. **Cụm (e) — không sửa code (11 nguồn/list):** DocTruyen14, PO18, Powanjuan,
   Qbtr, Sjks88, Yomou, Zhenhunxiaoshuo + list của Sto66/Shuhaige/Uuread +
   bài không ảnh của TruyenHay. Khối màu là hành vi đúng vì site không có bìa.
   Nếu Anh muốn đẹp hơn thì đó là quyết định chính sách placeholder ở tầng
   app, không phải lỗi extension.
2. **Cụm cần kiểm chứng trên máy thật trước khi sửa (6 nguồn):** Novels,
   Qimao, Shumilouxs, Ban Long, DocLN (nghi .webp), Uuread (thẻ cover).
   Code đọc đúng theo khảo sát; VM không tải được site nên chưa kết luận
   được nguyên nhân thật — muse-main/Anh kiểm chứng 1 truyện mẫu trên điện
   thoại rồi mới tách task sửa.
3. **Cụm sửa được ngay (2 nguồn):**
   - AkayTruyen: helper đọc thêm `srcset` (URL đầu tiên) khi src/data-src
     rỗng hoặc là placeholder; kiểm chứng .webp trên máy thật.
   - TruyenC: encode khoảng trắng trong URL bìa; kiểm chứng CDN hotlink
     trên máy thật (nếu app không gửi Referer và CDN bắt Referer thì cần
     hướng khác — ghi rõ sau khi test).
4. **Cụm điều tra cấu trúc site (1 nguồn):** Shushuwuxs — HTML trang chủ
   không còn img/link truyện; cần khảo sát lại cấu trúc list/detail hiện
   tại của site trước khi sửa (có thể site đã chuyển JS render).

Không bypass VIP/login, không lấy token. Không sửa code trong task này.
