# 247 — 2048ai: thêm mục Phim ngắn (short-dramas)

- Ngày: 23/11/2026, muse-1 (Ú). Branch: `feature/247-2048ai-them-muc-phim-ngan-short-dramas`
  (từ `feature/2048ai`, merge đích là feature/2048ai — v1 chưa merge main).
- Trạng thái: WIP — gỡ blocked theo C-010 bước 1–2 (checkout đã có ở local,
  main session thử lại), đang dò API phim ngắn qua chunk lazy.

## Chống trùng (PROTOCOL §3)

- Chỉ task 247 chạm 2048ai/short-dramas. 2048ai v1 ở branch feature/2048ai
  (commit 0c06d3a) chưa merge main. Giữ nguyên 4 tab video đã chốt 22/11.

## Kế hoạch

1. Dò API phim ngắn: đọc chunk lazy ShortDramaPlayerView + chunk danh sách,
   tìm đúng endpoint (không đoán). Mẫu kiểm chứng: phim id 130 tập 1.
2. home.js thêm tab "Phim ngắn"; detail/track cho phim ngắn (mở tập, phát).
3. Validate PASS + build; device test/install + Anh bấm Play tập 1 phim 130
   do muse-main chạy trước merge.

## Bằng chứng

(đang điền)
