# 247 — 2048ai: thêm mục Phim ngắn (short-dramas)

- Ngày: 23/11/2026, muse-1 (Ú). Branch: `feature/247-2048ai-them-muc-phim-ngan-short-dramas`
  (từ `feature/2048ai`, merge đích là feature/2048ai — v1 chưa merge main).
- Trạng thái: đang build — đã dò đúng API phim ngắn qua chunk lazy.

## Chống trùng (PROTOCOL §3)

- Chỉ task 247 chạm 2048ai/short-dramas. 2048ai v1 ở branch feature/2048ai
  (commit 0c06d3a) chưa merge main. Giữ nguyên 4 tab video đã chốt 22/11.

## API phim ngắn (dò 23/11, đọc chunk lazy — không đoán)

- Bundle chính: /assets/index-B_33Hhwq.js (axios baseURL "/api/v1").
- Chunk service: shortDrama-BkJVgLH8.js + shortDramaDirectors-DpKdVExK.js:
  - GET /api/v1/short-dramas?productId=1&sortBy=heat&page=N&size=N
  - GET /api/v1/short-dramas/home?productId=1
  - GET /api/v1/short-dramas/<id>?productId=1
  - GET /api/v1/short-dramas/<id>/related?productId=1&limit=6
  - GET /api/v1/short-dramas/rankings?productId=1&mode=configured&page=N&size=10
  - GET /api/v1/short-dramas/directors?productId=1
- Thiếu productId thì API trả 400 (đúng probe của muse-main trước đó).
- Kiểm chứng sống (curl, cách nhau 2s, không 429):
  - List size=3 → 200, total 335; id 130 "高三爱情故事（2048联合发行）"
    episodeCount 40, rating 8.4.
  - Detail 130 → 200, episodes[40]; tập 1 videoUrl
    jpd/20260806/fr/oa/1d/lo/7fa235dfaea44aa2aa7ddb0a4040df38.m3u8,
    durationSec 821.
- Phát: videoPlayback-_yfu0lHi.js dùng đúng luật cũ (.m3u8 qua
  /api/v1/m3u8/proxy?path=...) nên track.js giữ nguyên.
- Route hiển thị: /media/short-dramas/<id>/episodes/<no>
  (mẫu Anh gửi: 2048ai.vip/media/short-dramas/130/episodes/1).

## Kế hoạch sửa

1. helper.js: thêm hàm phim ngắn (id/tập từ URL, fetch/cache detail,
   parse danh sách, tìm tập). Giữ nguyên logic video 4 mục.
2. home.js: thêm tab "Phim ngắn" (tab thứ 5, tĩnh, không fetch).
   genre.js giữ nguyên 4 mục video theo đúng phạm vi task.
3. search.js: URL chứa /short-dramas thì parse kiểu phim ngắn;
   tìm kiếm từ khóa vẫn chỉ video 4 mục như cũ.
4. detail.js / toc.js / chap.js: rẽ nhánh theo URL phim ngắn
   (detail 1 phim, toc đủ các tập, chap lấy ?v= như video).
5. plugin.json: version 1 → 2, regexp khớp thêm URL phim ngắn.
6. test.json: thêm case phim ngắn (list/detail/toc/chap, mẫu id 130).

## Bằng chứng

(đang điền — validate/build/test ghi ở commit nộp review)
