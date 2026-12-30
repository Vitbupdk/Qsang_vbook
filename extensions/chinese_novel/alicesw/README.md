# alicesw (爱丽丝书屋)

Extension đọc truyện chữ tiếng Trung trên `alicesw.com` (port từ `alicesw` v5 của hieu05, ref `yae-miko-313`, viết lại cho nền tảng Next.js + `/api/v1`).

## Kiến trúc hiện tại của site (kiểm chứng live 2026-12-09)

- **Trang chủ & Xếp hạng (`/rankings?tab=18..22`):** Next.js SSR stream danh sách truyện vào `<article class="book-feature">` (12 truyện/tab), kèm tab `最新更新` qua `/api/v1/search?sort=latest` (20 truyện/trang, phân trang đầy đủ).
- **Thể loại & Tìm kiếm:** 28 thể loại hiện hành từ `/api/v1/categories`; danh sách thể loại, tìm kiếm và tag đều dùng JSON API `/api/v1/search` (`category_id`, `q`, `tag`, `page`, `page_size=20`).
- **Chi tiết (`/books/<book_no>`):** SSR HTML giữ tên, tác giả, ảnh bìa (`img.321cdn.com`), tóm tắt (`#book-summary`), thể loại, tag và trạng thái (`连载中`/`已完结`), kèm `book_id` nội bộ trong payload Next.js. Các URL cũ `/novel/<id>.html` được site 301 sang `/books/<book_no>` và vẫn khớp `metadata.regexp`.
- **Mục lục:** `GET /api/v1/books/<book_id>/chapters` trả toàn bộ danh sách chương dưới dạng JSON trong 1 request.
- **Đọc chương (`/read/<chapter_no>`):** `GET /api/v1/chapters/<chapter_no>` trả JSON chứa nội dung và tiêu đề chương (chuyển sang HTML `<p>...</p>`). Lưu ý: site giới hạn khách đọc miễn phí **3 chương đầu** mỗi truyện; từ chương 4 trở đi trả HTTP 401 `GUEST_LOGIN_REQUIRED`.
- **Bình luận:** `GET /api/v1/comments?target_type=book&target_id=<book_id>&limit=20&page=<n>`.

## Nguồn mẫu

- `换爱家族` (`/books/607651`, `book_id: 43258`, tác giả `江陵小生`, đang ra, 511 chương) — chương 1: `/read/19298721`
- `末日：收留无家可归的少女和美妇` (`/books/175368`, `book_id: 50049`, tác giả `钊龙`, đã hoàn thành, 161 chương)
