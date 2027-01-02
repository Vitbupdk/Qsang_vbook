load('core_cfg.js');

function execute() {
    var grp = CoreCfg.activeGroup();
    var show = function (name) { return grp === "all" || grp === name; };
    var book = CoreCfg.getBookMini();
    var hasBook = !!(book && book.id);
    var actions = {};

    // Zero network probes here (UI stays instant).
    if (show("bridge")) {
        actions.bridge_health = {
            name: "[Bridge] Kiểm tra & cập nhật model/style",
            description: "Kiểm tra kết nối Dual-Bridge và làm mới cache model/style.",
            script: "act_bridge_health.js"
        };
        if (hasBook) {
            actions.bridge_pull = {
                name: "[Bridge] Kéo Glossary & Profile từ server",
                description: "Khôi phục từ điển & hồ sơ truyện có sẵn trên Bridge về Allin1_Trans.",
                script: "act_bridge_pull.js"
            };
            actions.bridge_profile = {
                name: "[Bridge] Lập Glossary & Prompt truyện",
                description: "Quét văn án, mục lục và chương mẫu bằng model cao.",
                script: "act_bridge_profile.js"
            };
            actions.bridge_rolling = {
                name: "[Bridge] Cập nhật Glossary cuốn chiếu",
                description: "Quét các chương quanh vị trí đang đọc để bổ sung từ mới.",
                script: "act_bridge_rolling.js"
            };
            actions.bridge_view = {
                name: "[Bridge] Xem hồ sơ truyện",
                description: "Xem Prompt riêng và số từ Glossary trên Bridge.",
                script: "act_bridge_view.js"
            };
            actions.bridge_sync = {
                name: "[Bridge] Đồng bộ từ điển chung lên Bridge",
                description: "Đẩy T0-T2 (nghia + memory + glossary) và Prompt lên Bridge.",
                script: "act_bridge_sync.js"
            };
            actions.bridge_clear = {
                name: "[Bridge] Xóa cache sách trên Bridge",
                description: "Xóa bản dịch cache trên Bridge của truyện này.",
                script: "act_bridge_clear.js"
            };
        }
    }

    if (show("dau")) {
        actions.dau_status = {
            name: "[Đậu] Kiểm tra bộ dịch & đệm",
            description: "Xem trạng thái Đậu, thể loại tự dò và dung lượng đệm.",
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
                description: "Loại QT Names rác khỏi cả Đậu lẫn prompt LLM.",
                script: "act_dau_filtered.js"
            };
            actions.dau_discovered = {
                name: "[Đậu] Xem tên tự dò (/ten)",
                description: "Liệt kê tên mới Đậu tự tìm thấy trong các chương đã đọc.",
                script: "act_dau_discovered.js"
            };
            actions.dau_promote = {
                name: "[Đậu] Cách ly tên tự dò (T4)",
                description: "Đẩy tên đạt cổng (lan≥3, không rác) vào a1_candidates (không đè nghia).",
                script: "act_dau_promote_names.js"
            };
            actions.dau_clear_book = {
                name: "[Đậu] Dọn đệm truyện này",
                description: "Xóa cache bản dịch của riêng truyện đang mở.",
                script: "act_dau_clear_book.js"
            };
        }
    }

    if (hasBook && (show("muse") || show("meta"))) {
        actions.llm_analyze = {
            name: "[LLM] Phân tích tên & quan hệ",
            description: "Chạy trên Muse/Meta đang chọn để cập nhật bộ nhớ dịch & QT Names.",
            script: "act_llm_analyze.js"
        };
        actions.llm_reset_chat = {
            name: "[LLM] Đặt lại phiên chat truyện này",
            description: "Xóa side chat cũ trên server Muse (nếu có), đặt lại bộ đếm xoay vòng/Pha 1 và mở phiên Meta AI mới (không xóa bộ nhớ).",
            script: "act_llm_reset_chat.js"
        };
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
        name: "[Chung] Khôi phục prompt & cài đặt mặc định",
        description: "Giữ nguyên URL, token, cookie, mã Đậu, nghia và bộ nhớ truyện.",
        script: "act_reset_defaults.js"
    };

    return Response.success(actions);
}
