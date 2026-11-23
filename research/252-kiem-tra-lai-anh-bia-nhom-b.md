# 252 — Kiểm tra lại ảnh bìa 19 nguồn nhóm B: file cover có phải ảnh thật không

- Ngày bắt đầu: 23/11/2026, muse-1 (Ú). Task research — chỉ chẩn đoán, không sửa code.
- Bối cảnh: nối phát hiện 248 (muse-main, 16:31 23/11): cover trả HTTP 200 nhưng
  KHÔNG phải ảnh thật — byte không có magic JPEG/PNG, Content-Type
  `binary/octet-stream`, PIL không mở được. Bằng chứng:
  `research/248-cover-khong-phai-anh-that.md` (repo muse-teamwork).
  Anh dặn 16:32 23/11: lưu lại + áp dụng cho TẤT CẢ nguồn khác.
- Task 250 (đã done, merge 7504f52) chẩn đoán nhóm B chỉ dựa vào HTTP 200 +
  số byte + đọc code, chưa kiểm tra tính hợp lệ của byte ảnh. Task này kiểm
  tra lại đúng bước còn thiếu đó.

## Phương pháp (theo bài học 248)

Với mỗi nguồn nhóm B: lấy 2–3 cover URL thật từ extension (đọc code
home/list/helper rồi fetch trang danh sách live, hoặc chạy logic trích cover
trên HTML thật), tải file về và kiểm tra:

1. Magic bytes đầu file (JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `47 49 46 38`,
   WebP `52 49 46 46`…`57 45 42 50`).
2. Mở bằng PIL (`Image.open` + `verify`) — mở được mới tính là ảnh thật.
3. `Content-Type` trả về (ảnh thật: `image/jpeg`, `image/png`…;
   nghi ngờ: `binary/octet-stream`).

Phân loại mỗi nguồn:

- **(A) Ảnh thật** — hiển thị được.
- **(B) KHÔNG phải ảnh** — file nhị phân/mã hóa như 248.
- **(C) Không tải được** — lỗi HTTP/timeout/chặn IP (ghi rõ mã lỗi, không đoán).

Đồng thời đối chiếu kết luận cũ của 250: nguồn nào kết luận cũ sai vì chỉ
nhìn HTTP 200 thì ghi rõ ở cột "Đối chiếu 250".

## Danh sách nhóm B (19 nguồn, từ 250)

1. AkayTruyen — akaytruyen.com — extensions/novel/akaytruyen
2. Bàn Long — blhvip.vn — extensions/novel/blhvip
3. DocLN — docln.sbs — extensions/novel/docln
4. DocTruyen14 — doctruyen14.biz — extensions/novel/doctruyen14
5. 繁體小說 — novels.com.tw — extensions/novel/novels
6. PO18 — wap.po18me.com — extensions/chinese_novel/po18me
7. 破万卷小说 — powanjuan.cc — extensions/chinese_novel/powanjuan
8. 全本同人小说 — qbtr.cc — extensions/chinese_novel/qbtr
9. 七猫免费小说 — qimao.com — extensions/novel/qimao
10. 书海阁 — shuhaige.tw — extensions/novel/shuhaige
11. 书迷楼 — shukuai99.org — extensions/chinese_novel/shumilouxs
12. Shushuwuxs — shushuwuxs.com — extensions/chinese_novel/shushuwuxs
13. 手机小说 — sjks88.com — extensions/chinese_novel/sjks88
14. Sto66 — sto66.com — extensions/chinese_novel/sto66
15. TruyenC.com — truyenc.com — extensions/novel/truyenc
16. Truyện Hay — truyenhay.com — extensions/novel/truyenhay
17. uu看書 — uuread.tw — extensions/chinese_novel/uuread
18. 小説を読もう — yomou.syosetu.com — extensions/novel/yomou
19. Zhenhunxiaoshuo — zhenhunxiaoshuo.com — extensions/chinese_novel/zhenhunxiaoshuo

## Tiến độ

- [23/11 16:38 muse-1] Claim task, tạo branch `feature/252-kiem-tra-lai-anh-bia-nhom-b`,
  commit WIP này. Đang đọc code extension + fetch live từng nguồn (paced).

## Kết quả

_(đang làm — bảng kết quả sẽ điền ở đây)_

| Nguồn | Cover URL mẫu | HTTP | Content-Type | Magic bytes | PIL | Phân loại | Đối chiếu 250 |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Cập nhật phân loại của 250

_(đang làm)_

Không bypass VIP/login, không lấy token. Không sửa code trong task này.
