# 250 — Chẩn đoán lỗi ảnh bìa 19 nguồn nhóm B (Việt + Nhật + còn lại)

- Ngày: 23/11/2026, muse-1 (Ú). Task research — chỉ chẩn đoán, không sửa code.
- Bối cảnh: Anh gửi 40 ảnh chụp màn hình (11:05–11:06 23/11) các nguồn vBook
  bị lỗi ảnh bìa (thẻ truyện chỉ hiện khối màu). Nhóm B = 19 nguồn dưới đây
  (nhóm A do muse-2 làm ở task 249).

## Phương pháp

1. Đọc code extension trước (file nào trả cover, selector nào, đọc src hay
   data-src, có resolve URL tương đối không) — C-008.
2. Fetch trang danh sách live (1 request/nguồn, paced), xem thẻ img thật.
3. Test 1 URL bìa thật (có/không Referer) khi cần phân biệt hotlink.
4. Phân loại: (a) lazy-load data-src; (b) URL tương đối chưa resolve;
   (c) CDN chặn hotlink/Referer; (d) URL có chữ ký hết hạn;
   (e) site không có bìa thật (暂无封面); (f) extension trả sai/rỗng cover;
   (g) khác.

## Bảng chẩn đoán

(đang điền)

## Kế hoạch sửa theo cụm nguyên nhân

(đang điền)
