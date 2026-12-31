load('helper.js');

function execute() {
    var cfg = {
        bridge_mode: {
            title: "Chế độ chọn Bridge",
            default: DEFAULT_BRIDGE_MODE,
            values: ["auto_failover", "primary", "local"],
            mode: "select"
        },
        bridge_url: {
            title: "Địa chỉ Bridge chính (Mate 20X)",
            default: DEFAULT_BRIDGE_URL,
            mode: "input"
        },
        bridge_token: {
            title: "Auth Token Bridge chính (Mate 20X)",
            default: "",
            mode: "input"
        },
        local_bridge_url: {
            title: "Địa chỉ Bridge dự phòng (HONOR Local)",
            default: DEFAULT_LOCAL_BRIDGE_URL,
            mode: "input"
        },
        local_bridge_token: {
            title: "Auth Token Bridge dự phòng (HONOR)",
            default: "",
            mode: "input"
        },
        request_timeout_ms: {
            title: "Timeout yêu cầu (ms)",
            default: String(DEFAULT_TIMEOUT_MS),
            mode: "input",
            format: "number"
        },
        use_book_profile: {
            title: "Dùng Glossary & Prompt riêng của truyện",
            subtitle: "Tự áp dụng hồ sơ truyện đã lập cho model Flash/nhanh khi dịch các chương sau",
            default: "true",
            mode: "toggle"
        },
        profile_builder_model: {
            title: "Model lập Glossary & Prompt riêng",
            default: DEFAULT_PROFILE_MODEL,
            values: [
                "antigravity-pro",
                "antigravity-flash",
                "gemini-quality",
                "openai-default",
                "auto",
                "mock"
            ],
            mode: "select"
        },
        rolling_glossary_model: {
            title: "Model cập nhật Glossary cuốn chiếu",
            default: DEFAULT_ROLLING_MODEL,
            values: [
                "antigravity-flash",
                "antigravity-pro",
                "gemini-fast",
                "gemini-quality",
                "openai-default",
                "auto",
                "mock"
            ],
            mode: "select"
        },
        profile_scan_chapters: {
            title: "Số chương mẫu để lập hồ sơ",
            default: "5",
            mode: "input",
            format: "number"
        },
        profile_sync_qt_names: {
            title: "Nạp tên riêng vào QT Names của truyện",
            subtitle: "Tự đồng bộ tên nhân vật/địa danh vừa trích vào từ điển QT nội bộ của vBook",
            default: "true",
            mode: "toggle"
        },
        bypass_bridge_cache: {
            title: "Bỏ qua cache SQLite trên Bridge",
            subtitle: "Bật tạm khi muốn ép dịch lại chương hiện tại bất chấp cache",
            default: "false",
            mode: "toggle"
        },
        prefetch_chapters: {
            title: "Tự động dịch trước chương sau (Prefetch)",
            subtitle: "Âm thầm dịch trước 2–3 chương kế tiếp vào cache Bridge khi đang đọc (chỉ áp dụng cho chương đã tải về máy / có trong cache vBook)",
            default: String(DEFAULT_PREFETCH_CHAPTERS),
            values: ["0", "1", "2", "3", "5"],
            mode: "select"
        },
        send_vbook_dict: {
            title: "Gửi từ điển sách từ vBook",
            subtitle: "Tự lọc Names / QT Names / bridge_glossary khớp trong chương gửi sang Bridge",
            default: "true",
            mode: "toggle"
        },
        translate_toc_via_bridge: {
            title: "Dịch mục lục qua Bridge",
            subtitle: "Tắt để dùng Qt offline siêu nhanh cho mục lục (tiết kiệm token)",
            default: "false",
            mode: "toggle"
        },
        translate_detail_via_bridge: {
            title: "Dịch giới thiệu truyện qua Bridge",
            subtitle: "Tắt để dùng Qt offline cho trang chi tiết truyện",
            default: "false",
            mode: "toggle"
        },
        translate_discovery_via_bridge: {
            title: "Dịch danh mục khám phá qua Bridge",
            subtitle: "Tắt để dùng Qt offline cho trang khám phá / tìm kiếm",
            default: "false",
            mode: "toggle"
        },
        fallback_qt_on_error: {
            title: "Fallback QT khi Bridge lỗi",
            subtitle: "Mặc định tắt để tránh vBook lưu nhầm bản QT thay cho bản LLM",
            default: "false",
            mode: "toggle"
        },
        bridge_glossary: {
            title: "Từ điển tên riêng (Glossary)",
            mode: "database"
        },
        bridge_book_profile: {
            title: "Hồ sơ & Prompt riêng của truyện",
            mode: "database"
        }
    };

    var book = safeGetBookInfo();
    if (book && book.id) {
        cfg[bookNoteKey(book.id)] = {
            title: "Ghi chú dịch riêng: " + (book.title || book.id),
            default: "",
            mode: "input"
        };
    }

    return Response.success(cfg);
}
