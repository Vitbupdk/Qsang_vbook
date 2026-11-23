# 252 — Kiểm tra lại ảnh bìa 19 nguồn nhóm B: file cover có phải ảnh thật không

- Ngày: 23/11/2026, muse-1 (Ú). Task research — chỉ chẩn đoán, không sửa code.
- Bối cảnh: nối phát hiện 248 (muse-main, 16:31 23/11): cover trả HTTP 200 nhưng
  KHÔNG phải ảnh thật — byte không có magic JPEG/PNG, Content-Type
  `binary/octet-stream`, PIL không mở được. Bằng chứng:
  `research/248-cover-khong-phai-anh-that.md` (repo muse-teamwork).
  Anh dặn 16:32 23/11: lưu lại + áp dụng cho TẤT CẢ nguồn khác.
- Task 250 (đã done, merge 7504f52) chẩn đoán nhóm B chỉ dựa vào HTTP 200 +
  số byte + đọc code, chưa kiểm tra tính hợp lệ của byte ảnh. Task này kiểm
  tra lại đúng bước còn thiếu đó.

## Phương pháp (theo bài học 248)

Với mỗi nguồn nhóm B: đọc code extension trước (home/list/helper/detail —
file nào trả cover, selector nào, đọc src/data-src/data-original/data-bg/
srcset/og:image/API), rồi fetch trang danh sách live đúng đường của extension
(paced, 1 request/lần, không retry dồn dập), lấy 2–3 cover URL thật, tải file
về và kiểm tra:

1. Magic bytes đầu file (JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `47 49 46 38`,
   WebP `52 49 46 46`…`57 45 42 50`).
2. Mở bằng PIL (`Image.open` + `verify`) — mở được mới tính là ảnh thật.
3. `Content-Type` trả về (ảnh thật thường là `image/jpeg`, `image/png`…).

Phân loại mỗi nguồn:

- **(A) Ảnh thật** — magic đúng + PIL mở được.
- **(B) KHÔNG phải ảnh** — file nhị phân/mã hóa như 248 (magic sai + PIL fail).
- **(C) Không tải được / không lấy được URL bìa từ VM** — lỗi HTTP/timeout/
  chặn IP, hoặc HTML từ VM không có thẻ bìa (ghi rõ mã lỗi, không đoán).

Nguồn extension trả `cover: ""` theo thiết kế (site không có bìa) ghi rõ
"Không có URL bìa" — không ép vào (B) vì không có file nào để kiểm.

## Kết luận nhanh

- **Không nguồn nào trong nhóm B có file bìa giả kiểu 248 (B)** trong số các
  bìa lấy được từ VM. Cả 6 nguồn lấy được bìa truyện thật đều là **(A) ảnh
  thật** (magic đúng + PIL mở được).
- **Bài học bổ sung từ Sto66:** `Content-Type: application/octet-stream`
  KHÔNG đủ để kết luận file giả — 3/3 bìa Sto66 trả octet-stream nhưng magic
  là WebP thật và PIL mở được. Phải kiểm cả magic + PIL như 248 đã ghi,
  không nhìn riêng Content-Type.
- **Không kết luận cũ nào của 250 bị lật** vì chỉ nhìn HTTP 200. Hai nguồn
  250 ghi "Chưa xác định" nay đã rõ phần byte: Bàn Long và Shumilouxs đều
  (A). DocLN: cả bìa .jpg và .webp đều là ảnh thật — nghi vấn còn lại là
  app có render .webp không (cần máy thật, như 250 đã ghi).

## Bảng kết quả (kiểm chứng live 23/11/2026 từ VM, paced)

| Nguồn | Cover URL mẫu (rút gọn) | HTTP | Content-Type | Magic | PIL | Phân loại | Đối chiếu 250 |
|---|---|---|---|---|---|---|---|
| AkayTruyen | akaytruyen.com/storage/media-variants/…/cover-list-desktop.webp (×3) | 200 | image/webp | WebP | OK WEBP | **A** | 250: extension chỉ đọc src/data-src, không đọc srcset. Byte là ảnh thật → lỗi nằm ở trích xuất, không phải file giả. Giữ hướng sửa 250 (đọc thêm srcset). Lưu ý 2/3 file mẫu rất lớn (2.173.912 B, 1.856.180 B — bản desktop). |
| Bàn Long | cdn.blhvip.vn/uploads/users/story/thumbs/350x0/….png/.jpg (×3, trang /truyen-moi-nhat) | 200 | image/png, image/jpeg | PNG/JPEG | OK | **A** | 250 "Chưa xác định" → nay rõ: bìa thật, `src == data-src` trên trang list nên code đọc `src` là đúng. Vì sao app hiện khối màu thì không phải do file giả — cần kiểm 1 truyện cụ thể trên máy thật. |
| DocLN | i2.hako.vip/ln/series/covers/….jpg + ….webp (×2 bìa thật; og:image là nocover.jpg) | 200 | image/jpeg, image/webp | JPEG/WebP | OK | **A** | 250: code đọc data-bg đúng, nghi app không render .webp. Byte cả .jpg lẫn .webp đều thật → giữ nguyên nghi vấn render .webp ở tầng app, kiểm trên máy thật. |
| DocTruyen14 | Không có URL bìa (trang chủ chỉ có banner doc-truyen-14-banner.png) | — | — | — | — | Không có URL bìa | 250 (e) site không có bìa thật — đứng nguyên. Extension trả cover="" đúng. |
| 繁體小說 (Novels) | Không lấy được (trang chủ 403 từ VM) | 403 | — | — | — | **C** | 250 "Chưa xác định (live 403)" — đứng nguyên. Code đọc data-original, không thấy lỗi; cần máy thật. |
| PO18 | Không có URL bìa (chỉ /baidu.png) | — | — | — | — | Không có URL bìa | 250 (e) — đứng nguyên. |
| 破万卷小说 (Powanjuan) | powanjuan.cc/d/file/….jpg (×3) — file là JPEG thật, NHƯNG nằm trong khối HTML comment ở trang chủ; extension trả cover="" và detail không có bìa | 200 | image/jpeg | JPEG | OK JPEG | File **A**, bìa extension trả: không có | 250 (e) ở tầng extension — đứng nguyên (app hiện khối màu là đúng với cover=""). Điểm mới: site CÓ file bìa thật (trong markup bị comment) — nếu muốn có bìa thì là quyết định tách task sửa riêng, không thuộc task chẩn đoán này. |
| 全本同人小说 (Qbtr) | Không có URL bìa (0 ứng viên img) | — | — | — | — | Không có URL bìa | 250 (e) — đứng nguyên. |
| 七猫免费小说 (Qimao) | Không lấy được (kết nối bị đóng, HTTP 0 từ VM) | 0 | — | — | — | **C** | 250 "Chưa xác định (live 0)" — đứng nguyên. Code dùng API image_link/thumb_url; cần máy thật. |
| 书海阁 (Shuhaige) | Không lấy được URL bìa từ VM: list /allvisit/ 200 nhưng 0 thẻ img; detail mẫu /994/8003840.html 200 nhưng 0 img, 0 og:image | 200 (HTML) | — | — | — | **C** | 250: list (e) markup không có bìa — khớp (0 img). Phần detail (og:image tupianxs) 250 ghi "có" nay hạ xuống "Chưa xác định từ VM" vì không lấy được URL để kiểm byte; cần máy thật. Không kết luận (B). |
| 书迷楼 (Shumilouxs) | img.shukuai99.org/…/….jpg (×2 bìa thật qua data-original; + nocover.jpg giữ chỗ) | 200 | image/jpeg | JPEG | OK JPEG | **A** | 250 "Chưa xác định" → nay rõ: bìa thật, code đọc data-original và bỏ nocover là đúng. File giả không phải nguyên nhân. |
| Shushuwuxs | Không lấy được URL bìa: list /lastupdate/ 200 nhưng 0 img; detail mẫu /read_584/9713307.html 200 nhưng 0 img, không có #bookimg | 200 (HTML) | — | — | — | **C** | 250 cụm "điều tra cấu trúc site" — khớp và mạnh hơn: cả list lẫn detail từ VM đều không còn thẻ bìa. Cần khảo sát cấu trúc/JS render khi tách task sửa. |
| 手机小说 (Sjks88) | Không có URL bìa (0 ứng viên) | — | — | — | — | Không có URL bìa | 250 (e) — đứng nguyên. |
| Sto66 | img.cuoceng.com/novel/bookCover/webp/….webp (×3) | 200 | **application/octet-stream** | WebP | OK WEBP | **A** | 250: list (e) theo thiết kế, detail có bìa. Byte là ảnh thật dù Content-Type là octet-stream → Content-Type đơn lẻ không kết luận được file giả (khác 248 ở chỗ magic + PIL đều đúng). |
| TruyenC.com | Không lấy được: truyenc.net timeout, mirror www.truyenc.net/danh-sach/truyen-hot trả 522 | 0 / 522 | — | — | — | **C** | 250 (c) nghi CDN chặn hotlink + URL có khoảng trắng — chưa kiểm lại được phần byte từ VM lần này. Giữ "Chưa xác định" cho byte; không kết luận (B). |
| Truyện Hay | truyenhay.com/wp-content/uploads/…/….jpg qua WP API featured_media (post 10636 → media 10637) | 200 | image/jpeg | JPEG | OK JPEG | **A** (bài có ảnh) | 250 (e) theo từng bài — khớp: mẫu 5 post mới nhất chỉ 1/5 có featured_media (4 post còn lại = 0, không có bìa). Bài có bìa thì file là ảnh thật. |
| uu看書 (Uuread) | Không lấy được (trang chủ 403 từ VM) | 403 | — | — | — | **C** | 250 "Chưa xác định thêm (403)" — đứng nguyên. |
| 小説を読もう (Yomou) | Không lấy được (403 từ VM); extension vốn bỏ cover | 403 | — | — | — | **C** / không có bìa theo thiết kế | 250 (e) — đứng nguyên ở tầng thiết kế; live chưa kiểm lại được vì 403. |
| Zhenhunxiaoshuo | Không có URL bìa (chỉ logo1.jpg/logo.png) | — | — | — | — | Không có URL bìa | 250 (e) — đứng nguyên. |

## Cập nhật phân loại của 250

1. **Không nguồn nào phải đổi kết luận vì file giả (B).** Giả thuyết "nhóm B
   cũng bị file không phải ảnh như 248" bị bác bỏ với các bìa lấy được:
   6/6 nguồn có bìa truyện thật đều (A).
2. **Hai nguồn "Chưa xác định" của 250 được làm rõ phần byte:**
   - Bàn Long: (A) — bìa thật, `src == data-src`. Nếu app vẫn hiện khối màu
     thì nguyên nhân nằm chỗ khác (truyện cụ thể/tầng app), cần máy thật.
   - Shumilouxs: (A) — bìa thật qua `data-original`, placeholder nocover
     được code bỏ đúng.
3. **DocLN:** cả .jpg và .webp đều là ảnh thật. Câu hỏi còn mở duy nhất là
   app có render .webp không — đúng như 250 đã ghi, cần máy thật.
4. **Sto66 bổ sung bài học chẩn đoán:** Content-Type octet-stream vẫn có
   thể là ảnh thật (magic WebP + PIL OK). Quy tắc đúng là kiểm cả 3:
   magic + PIL + Content-Type, không kết luận từ một tín hiệu đơn lẻ.
5. **Powanjuan có điểm mới:** file bìa thật tồn tại trên site (JPEG, PIL OK)
   nhưng nằm trong markup bị comment và extension không trả về. Đây là cơ
   hội sửa (tách task riêng nếu Anh/muse-main muốn), không phải lỗi file giả.
6. **Shuhaige (detail) hạ mức chắc chắn:** 250 ghi detail có og:image; lần
   này từ VM không lấy được URL bìa nào ở cả list lẫn detail mẫu nên phần
   byte của detail là "Chưa xác định" — cần máy thật trước khi tách task sửa.
7. **Nhóm còn "Chưa xác định" (cần máy thật):** Novels, Qimao, Uuread,
   TruyenC (byte), Shuhaige (detail), Shushuwuxs (cấu trúc site). Tất cả đều
   là (C) — không có bằng chứng nào cho (B), không đoán.

## Ghi chú phương pháp / giới hạn

- Fetch từ VM (IP datacenter): nhiều site Trung/Đài chặn 403/đóng kết nối —
  ghi (C) với mã lỗi cụ thể, không retry dồn dập, không bypass.
- Shuhaige/Shushuwuxs trả HTML nén gzip; đã kiểm lại bằng `curl --compressed`
  để chắc chắn "0 thẻ img" là thật, không phải lỗi giải nén.
- Không bypass VIP/login, không lấy token. Không sửa code trong task này.
- Bằng chứng thô (URL đầy đủ, số byte, magic, PIL từng file) nằm trong log
  chạy của muse-1 ngày 23/11/2026; bảng trên là bản rút gọn để đọc.
