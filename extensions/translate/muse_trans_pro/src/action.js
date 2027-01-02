load('core_cfg.js');

function execute() {
    var grp = CoreCfg.activeGroup();
    var show = function (name) { return grp === "all" || grp === name; };
    var book = CoreCfg.getBookMini();
    var hasBook = !!(book && book.id);
    var actions = {};

    // Zero network probes here (UI stays instant).
    if (hasBook && show("muse")) {
        actions.llm_analyze = {
            name: "[Muse] Phân tích tên & quan hệ nhân vật",
            description: "Quét các chương sắp đọc trên Muse để nạp bộ nhớ dịch & QT Names.",
            script: "act_llm_analyze.js"
        };
        actions.llm_reset_chat = {
            name: "[Muse] Xóa & mở lại side chat truyện này",
            description: "Xóa side chat cũ trên server Muse và khởi động lại Pha 1 ở chương kế tiếp (giữ nguyên bộ nhớ dịch).",
            script: "act_llm_reset_chat.js"
        };
    }

    if (show("dau")) {
        actions.dau_status = {
            name: "[Đậu] Kiểm tra bộ dịch & đệm",
            description: "Xem trạng thái Đậu Offline, thể loại tự dò và dung lượng đệm.",
            script: "act_dau_status.js"
        };
        actions.dau_clear_all = {
            name: "[Đậu] Xóa toàn bộ bộ nhớ đệm",
            description: "Xóa cache Đậu mọi truyện (giữ nguyên nghĩa riêng).",
            script: "act_dau_clear_all.js"
        };
        if (hasBook) {
            actions.dau_filtered = {
                name: "[Đậu] Lọc name rác (/loc)",
                description: "Loại QT Names rác khỏi cả Đậu lẫn prompt Muse.",
                script: "act_dau_filtered.js"
            };
            actions.dau_discovered = {
                name: "[Đậu] Xem tên tự dò (/ten)",
                description: "Liệt kê tên mới Đậu tự tìm thấy trong các chương đã đọc.",
                script: "act_dau_discovered.js"
            };
            actions.dau_promote = {
                name: "[Đậu] Cách ly tên tự dò (T4)",
                description: "Đẩy tên đạt cổng (lan≥3, không rác) vào mtp_candidates (không đè nghia).",
                script: "act_dau_promote_names.js"
            };
            actions.dau_clear_book = {
                name: "[Đậu] Dọn đệm truyện này",
                description: "Xóa cache bản dịch của riêng truyện đang mở.",
                script: "act_dau_clear_book.js"
            };
        }
    }

    // Shared actions
    actions.import_memory = {
        name: "[Chung] Import JSON bộ nhớ/nghĩa",
        description: "Nạp dữ liệu dán ở ô 'Import JSON bộ nhớ/nghĩa' rồi tự xóa ô.",
        script: "act_import_memory.js"
    };
    if (hasBook) {
        actions.view_conflicts = {
            name: "[Chung] Xem xung đột & chương dự phòng",
            description: "Liệt kê xung đột từ điển giữa các tier và các chương đã dùng Đậu dự phòng.",
            script: "act_view_conflicts.js"
        };
    }
    actions.reset_defaults = {
        name: "[Chung] Khôi phục prompt 19 thể loại & cài đặt mặc định",
        description: "Giữ nguyên cookie Muse, mã Đậu, nghia và bộ nhớ truyện.",
        script: "act_reset_defaults.js"
    };

    return Response.success(actions);
}
