load('helper.js');

function execute() {
    var actions = {
        check_health: {
            name: "Kiểm tra Local Bridge",
            description: "Gọi GET /health và hiển thị trạng thái backend, cache, glossary, hồ sơ truyện",
            script: "action_health.js"
        }
    };

    var book = safeGetBookInfo();
    if (book && book.id) {
        actions.build_book_profile = {
            name: "Lập Glossary & Prompt truyện (Model cao)",
            description: "Quét văn án, mục lục và các chương đã tải để lập từ điển & prompt bám sát truyện này",
            script: "action_build_profile.js"
        };
        actions.update_rolling_glossary = {
            name: "Cập nhật Glossary quanh chương đang đọc",
            description: "Quét nhanh các chương quanh vị trí đang đọc để bổ sung tên riêng/map/môn phái mới (giữ nguyên từ cũ)",
            script: "action_rolling_glossary.js"
        };
        actions.view_book_profile = {
            name: "Xem hồ sơ & Prompt truyện",
            description: "Xem lại Prompt riêng, văn phong gợi ý và số từ Glossary đang lưu trên Bridge",
            script: "action_view_profile.js"
        };
        actions.sync_book_glossary = {
            name: "Đồng bộ từ điển & Prompt lên Bridge",
            description: "Đẩy Names / bridge_glossary và chỉnh sửa Prompt của truyện hiện tại lên Bridge",
            script: "action_sync_glossary.js"
        };
        actions.clear_book_cache = {
            name: "Xóa cache sách trên Bridge",
            description: "Xóa các chương đã lưu cache trên Bridge cho truyện hiện tại",
            script: "action_clear_cache.js"
        };
    }

    return Response.success(actions);
}
