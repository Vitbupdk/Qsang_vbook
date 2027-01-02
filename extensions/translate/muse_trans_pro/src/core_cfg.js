// Muse Trans Pro: Config registry, defaults, secret mirror, dynamic schema (Muse Trans Pro + Dau Offline).
// Single global symbol: CoreCfg. Strict ES5.
var CoreCfg = (function () {
    var GEN_KEY = "mtp_cfg_gen";
    var SEC_PREFIX = "mtp_sec_";

    var DEFAULTS = {
        cfg_view: "auto: Theo model đang chọn",
        default_engine: "muse",
        meta_toc_mode: "qt: QT offline",
        meta_detail_mode: "dau: Đậu Offline → QT",
        meta_discovery_mode: "qt: QT offline",
        filter_web_junk: "true",
        dau_assist_repair: "true",
        fallback_on_refusal: "true",
        fallback_on_quota: "false",
        fallback_marker: "true",
        shadow_sampling: "false",
        time_budget_ms: "240000",
        import_memory_json: "",
        // Muse Trans Pro (2-phase + lifecycle)
        muse_keep_chat: "true",
        muse_two_phase_warmup: "true",
        muse_rotate_chapters: "25",
        muse_delete_on_refusal: "true",
        muse_session: "",
        // LLM shared
        llm_retry_chinese: "true",
        llm_strict_han: "true",
        llm_qa_log: "true",
        llm_use_memory: "true",
        llm_auto_memory: "false",
        llm_memory_every_n: "5",
        llm_analysis_chapters: "5",
        llm_sync_qt_names: "true",
        llm_system_prompt: "",
        // Dau Offline co-processor
        dau_port: "8792",
        dau_secret: "",
        dau_cache_mb: "30 MB",
        dau_filter_junk: "Bỏ",
        dau_auto_genre: "true",
        dau_chunk_timeout_ms: "20000"
    };

    var UNPREFIXED_KEYS = {
        cfg_view: 1,
        default_engine: 1,
        import_memory_json: 1,
        dau_port: 1,
        dau_secret: 1,
        muse_session: 1
    };

    var SECRET_KEYS = [
        "dau_secret",
        "muse_session"
    ];

    var RESERVED_KEYS = {
        translate_model: 1,
        translate_style: 1,
        translate_from_language: 1,
        translate_to_language: 1
    };

    var DEFAULT_SYSTEM_PROMPT = "Bạn là dịch giả kiêm biên tập viên văn học chuyên nghiệp của Muse Trans Pro. " +
        "Dịch toàn bộ văn bản từ {source_language} sang {target_language} tự nhiên như sách xuất bản, tối ưu đọc lâu và nghe TTS.\n" +
        "THỨ TỰ ƯU TIÊN: (1) trung thành diễn biến, chi tiết và logic nguyên tác; (2) tuân thủ tuyệt đối bộ nhớ dịch & glossary; " +
        "(3) thực hiện yêu cầu riêng của truyện; (4) giữ nhất quán nhân vật, giới tính, quan hệ, xưng hô hai chiều; (5) áp dụng đúng hồ sơ thể loại.\n" +
        "KHỬ MÙI CONVERT & MÙI AI (writing-coach): Cấm lặp các cụm dịch máy và khuôn sáo AI ('một tia', 'một mạt', 'nhất thời', 'không khỏi', " +
        "'trong lòng thầm nghĩ', 'hít sâu một ngụm khí lạnh', 'khóe miệng hơi nhếch', 'đối với X mà nói', 'chỉ thấy', 'bất quá', " +
        "'không chỉ... mà còn', 'như một...', bị động 'bị/được' thừa). Đảo ngữ tự nhiên theo cú pháp tiếng Việt; thoát ý thành ngữ.\n" +
        "TÁCH 3 TẦNG GIỌNG: (a) Lời kể mạch lạc, gọn nhịp; (b) Nội tâm đúng cá tính; (c) Lời thoại có khẩu khí, ngắt nghỉ tự nhiên, đổi sắc thái theo vai vế.\n" +
        "CHUẨN TRÌNH BÀY & GLOSSARY: Tiêu đề dạng 'Chương N: Tên chương', bỏ tiền tố tên truyện; tên cảnh giới viết hoa, 'kỳ' viết thường. " +
        "Phân biệt tên riêng với danh từ chung và xưng hô quan hệ: danh từ chung không gắn tên riêng, xưng hô quan hệ không đổi thành tên người; ưu tiên cụm Hán dài nhất. " +
        "TỐI ƯU NGHE TTS: Tách câu dài quá 40 chữ thành nhịp phẩy/chấm tự nhiên; chuẩn hóa ngoặc Trung sang dấu câu Việt sạch; " +
        "không chèn nguyên văn hay chú thích trong ngoặc; giữ nguyên số liệu, bảng chỉ số và cấu trúc xuống dòng.\n\n" +
        "{style_prompt}\n\n" +
        "{source_prompt}\n\n" +
        "{custom_instruction}\n\n" +
        "{memory_prompt}\n\n" +
        "Tự kiểm tra im lặng trước khi xuất: không sót chữ gốc, không đổi tên/xưng hô, không tự kiểm duyệt hay cắt mờ tình tiết. " +
        "Chỉ xuất duy nhất chính văn bản dịch, không mở đầu, không giải thích, không hàng rào Markdown.";

    DEFAULTS.llm_system_prompt = DEFAULT_SYSTEM_PROMPT;

    function privGet(key) {
        try {
            if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.getItem !== "function") {
                return "";
            }
            var v = localStorage.getItem(key);
            return v === null || v === undefined ? "" : String(v);
        } catch (e) {
            return "";
        }
    }

    function privSet(key, val) {
        try {
            if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.setItem !== "function") {
                return;
            }
            localStorage.setItem(key, String(val), true);
        } catch (e) {}
    }

    function getGen() {
        var n = parseInt(privGet(GEN_KEY), 10);
        return isNaN(n) || n < 0 ? 0 : n;
    }

    function nextGen() {
        var n = getGen() + 1;
        privSet(GEN_KEY, String(n));
        return n;
    }

    function storageKey(key) {
        if (UNPREFIXED_KEYS[key]) return key;
        var g = getGen();
        return g > 0 ? ("g" + g + "_" + key) : key;
    }

    function readRaw(key, fallback) {
        try {
            if (typeof localConfig === "undefined" || !localConfig || typeof localConfig.getItem !== "function") {
                return fallback;
            }
            var sk = storageKey(key);
            var val = localConfig.getItem(sk, fallback);
            if (val === null || val === undefined || val === "") {
                return fallback;
            }
            return String(val);
        } catch (e) {
            return fallback;
        }
    }

    function isSecret(key) {
        for (var i = 0; i < SECRET_KEYS.length; i++) {
            if (SECRET_KEYS[i] === key) return true;
        }
        return false;
    }

    function cfg(key, explicitFallback) {
        var def = explicitFallback !== undefined ? String(explicitFallback) : (DEFAULTS.hasOwnProperty(key) ? DEFAULTS[key] : "");
        var val = readRaw(key, def);
        if ((val === "" || val === null || val === undefined) && isSecret(key)) {
            var mirrored = privGet(SEC_PREFIX + key);
            if (mirrored) return mirrored;
        }
        return val;
    }

    function mirrorSecrets() {
        for (var i = 0; i < SECRET_KEYS.length; i++) {
            var k = SECRET_KEYS[i];
            try {
                if (typeof localConfig === "undefined" || !localConfig || typeof localConfig.getItem !== "function") {
                    continue;
                }
                var v = localConfig.getItem(k, "");
                if (v !== null && v !== undefined && String(v).trim() !== "") {
                    privSet(SEC_PREFIX + k, String(v).trim());
                }
            } catch (e) {}
        }
    }

    function cfgBool(key, fallback) {
        var def = fallback !== undefined ? (fallback ? "true" : "false") : (DEFAULTS[key] || "false");
        var raw = cfg(key, def);
        return String(raw).trim().toLowerCase() === "true";
    }

    function cfgInt(key, fallback, minVal, maxVal) {
        var def = fallback !== undefined ? fallback : parseInt(DEFAULTS[key] || "0", 10);
        var raw = cfg(key, String(def));
        var n = parseInt(String(raw), 10);
        if (isNaN(n)) n = def;
        if (typeof minVal === "number" && n < minVal) n = minVal;
        if (typeof maxVal === "number" && n > maxVal) n = maxVal;
        return n;
    }

    function modeId(val, fallback) {
        var s = String(val || "").trim();
        if (!s) return fallback || "";
        var idx = s.indexOf(":");
        if (idx > 0) return s.substring(0, idx).trim().toLowerCase();
        return s.toLowerCase();
    }

    function hashHex(input) {
        var s = String(input || "");
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul ? Math.imul(h, 16777619) : ((h * 16777619) | 0);
        }
        return (h >>> 0).toString(16);
    }

    function bookNoteKey(bookId) {
        return "mtp_note_" + hashHex(bookId);
    }

    function extractTextMap(val) {
        if (val === null || val === undefined) return "";
        if (typeof val === "string" || typeof val === "number") return String(val).trim();
        if (typeof val === "object") {
            if (typeof val.raw === "string" && val.raw.trim()) return val.raw.trim();
            var ks = Object.keys(val);
            for (var i = 0; i < ks.length; i++) {
                var v = val[ks[i]];
                if (typeof v === "string" && v.trim()) return v.trim();
            }
        }
        return "";
    }

    function getBookMini() {
        try {
            if (typeof localBook === "undefined" || !localBook || typeof localBook.getInfo !== "function") {
                return null;
            }
            var info = localBook.getInfo();
            if (!info || typeof info !== "object") return null;
            var id = String(info.id || info.bookId || info.url || info.link || "").trim();
            var title = extractTextMap(info.name) || extractTextMap(info.title);
            if (!id && title) id = title;
            if (!id) return null;
            return { id: id, title: title };
        } catch (e) {
            return null;
        }
    }

    function readSelectedModel() {
        try {
            if (typeof localConfig === "undefined" || !localConfig || typeof localConfig.getItem !== "function") {
                return cfg("default_engine", "muse");
            }
            var m = localConfig.getItem("translate_model", "");
            if (m !== null && m !== undefined && String(m).trim() !== "") {
                return String(m).trim();
            }
        } catch (e) {}
        return cfg("default_engine", "muse");
    }

    function resolveKnownOrDefault(id) {
        if (id === "muse") return { engine: "muse", profile: "muse", known: true, raw: id };
        if (id === "dau:co") return { engine: "dau", profile: "co", known: true, raw: id };
        if (id === "dau:nay") return { engine: "dau", profile: "nay", known: true, raw: id };
        if (id === "dau:tu") return { engine: "dau", profile: "", known: true, raw: id };
        return { engine: "muse", profile: "muse", known: true, raw: "muse" };
    }

    function resolveModel(modelId) {
        var raw = String(modelId || "").trim();
        if (!raw) raw = cfg("default_engine", "muse");
        if (raw === "muse") return { engine: "muse", profile: "muse", known: true, raw: raw };
        if (raw === "dau:tu") return { engine: "dau", profile: "", known: true, raw: raw };
        if (raw === "dau:co") return { engine: "dau", profile: "co", known: true, raw: raw };
        if (raw === "dau:nay") return { engine: "dau", profile: "nay", known: true, raw: raw };
        var def = String(cfg("default_engine", "muse")).trim();
        if (def === raw || !def) def = "muse";
        var fb = resolveKnownOrDefault(def);
        fb.known = false;
        fb.raw = raw;
        return fb;
    }

    function activeGroup(selectedModel) {
        var view = modeId(cfg("cfg_view", DEFAULTS.cfg_view), "auto");
        if (view === "all") return "all";
        if (view === "muse" || view === "dau") return view;
        var res = resolveModel(selectedModel || readSelectedModel());
        return res.engine;
    }

    function buildConfigSchema() {
        mirrorSecrets();
        var model = readSelectedModel();
        var grp = activeGroup(model);
        var show = function (name) { return grp === "all" || grp === name; };
        var config = {};

        config.cfg_view = {
            title: "Nhóm cài đặt hiển thị",
            subtitle: "Mặc định tự ẩn/hiện theo model đang chọn (Muse Trans Pro hoặc Đậu Offline).",
            default: DEFAULTS.cfg_view,
            values: [
                "auto: Theo model đang chọn",
                "muse: Muse Trans Pro",
                "dau: Đậu Offline",
                "all: Hiện tất cả"
            ],
            mode: "select"
        };
        config.default_engine = {
            title: "Engine mặc định (khi model ID lạ/cũ)",
            subtitle: "Mặc định dùng Muse Trans Pro (động cơ chính).",
            default: DEFAULTS.default_engine,
            values: ["muse", "dau:tu", "dau:co", "dau:nay"],
            mode: "select"
        };
        config[storageKey("meta_toc_mode")] = {
            title: "Dịch mục lục (TOC)",
            subtitle: "Chạy 0 đồng (QT / Đậu Offline), không đốt side chat Muse.",
            default: DEFAULTS.meta_toc_mode,
            values: ["qt: QT offline", "dau: Đậu Offline → QT"],
            mode: "select"
        };
        config[storageKey("meta_detail_mode")] = {
            title: "Dịch giới thiệu truyện (Detail)",
            subtitle: "Khối ≤1500 ký tự dùng Đậu Offline 0 đồng mượt hơn QT.",
            default: DEFAULTS.meta_detail_mode,
            values: ["dau: Đậu Offline → QT", "qt: QT offline"],
            mode: "select"
        };
        config[storageKey("meta_discovery_mode")] = {
            title: "Dịch danh mục khám phá (Discovery)",
            default: DEFAULTS.meta_discovery_mode,
            values: ["qt: QT offline", "dau: Đậu Offline → QT"],
            mode: "select"
        };
        config[storageKey("filter_web_junk")] = {
            title: "Lọc rác/quảng cáo web Trung (trước Muse)",
            subtitle: "Chỉ áp dụng cho Muse (không đụng input Đậu để bảo toàn segments).",
            default: DEFAULTS.filter_web_junk,
            mode: "toggle"
        };
        config[storageKey("dau_assist_repair")] = {
            title: "Dùng Đậu vá sót chữ Hán trước Muse/QT",
            subtitle: "Cắt câu nguồn chứa cụm sót → Đậu trả đúng span qua segments (0 đồng).",
            default: DEFAULTS.dau_assist_repair,
            mode: "toggle"
        };
        config[storageKey("fallback_on_refusal")] = {
            title: "Cứu chương bị từ chối bằng Đậu Offline",
            subtitle: "Sau khi xóa side chat nhiễm & thử cứu 1 lần trên Muse vẫn chặn thì chuyển Đậu.",
            default: DEFAULTS.fallback_on_refusal,
            mode: "toggle"
        };
        config[storageKey("fallback_on_quota")] = {
            title: "Cứu chương lỗi Quota/Bận bằng Đậu Offline",
            subtitle: "Tự dùng Đậu dự phòng khi Muse quá tải/429 để không gián đoạn đọc.",
            default: DEFAULTS.fallback_on_quota,
            mode: "toggle"
        };
        config[storageKey("fallback_marker")] = {
            title: "Gắn ghi chú cuối chương khi dùng Đậu dự phòng",
            subtitle: "Giúp nhận biết chương cần tải lại sau khi Muse hết bận/chặn.",
            default: DEFAULTS.fallback_marker,
            mode: "toggle"
        };
        config[storageKey("shadow_sampling")] = {
            title: "Shadow sampling Đậu (1/10 chương Muse)",
            subtitle: "Gửi nền 1/10 chương cho Đậu sau khi dịch để nuôi /tra và /ten offline.",
            default: DEFAULTS.shadow_sampling,
            mode: "toggle"
        };
        config[storageKey("time_budget_ms")] = {
            title: "Ngân sách thời gian mỗi lượt dịch (ms)",
            default: DEFAULTS.time_budget_ms,
            mode: "input",
            format: "number"
        };
        config.nghia = {
            title: "Nghĩa riêng (chữ Hán → tiếng Việt, dùng chung Muse & Đậu)",
            mode: "database"
        };
        config.import_memory_json = {
            title: "Import JSON bộ nhớ/nghĩa (dùng 1 lần)",
            subtitle: "Dán JSON mảng/map rồi chạy action 'Import JSON bộ nhớ'.",
            default: "",
            mode: "input",
            format: "text"
        };

        var book = getBookMini();
        if (book && book.id) {
            config[bookNoteKey(book.id)] = {
                title: "Ghi chú dịch riêng: " + (book.title || book.id),
                subtitle: "Tiêm vào cả Pha 1 warm-up và Pha 2 dịch nhanh trên Muse Trans Pro.",
                default: "",
                mode: "input",
                format: "text"
            };
        }

        // --- Muse Trans Pro group ---
        if (show("muse")) {
            config[storageKey("muse_keep_chat")] = {
                title: "[Muse] Giữ side chat theo truyện",
                subtitle: "Giữ mạch nhân vật, xưng hô & skill đã warm-up cho cùng một bộ truyện.",
                default: DEFAULTS.muse_keep_chat,
                mode: "toggle"
            };
            config[storageKey("muse_two_phase_warmup")] = {
                title: "[Muse] Chế độ Lai 2 pha (Warm-up skill VM → 0-tool)",
                subtitle: "Pha 1 nạp cn-vi-novel-translator + writing-coach (+ craft-fiction cho 18+/Tà thư); Pha 2 dịch nhanh 0-tool.",
                default: DEFAULTS.muse_two_phase_warmup,
                mode: "toggle"
            };
            config[storageKey("muse_rotate_chapters")] = {
                title: "[Muse] Tự xoay vòng side chat sau N chương (0 = tắt)",
                subtitle: "Mặc định 25 chương: tự xóa side chat cũ trên server, mở mới & warm-up lại để giữ mạch gọn.",
                default: DEFAULTS.muse_rotate_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("muse_delete_on_refusal")] = {
                title: "[Muse] Tự xóa side chat nhiễm khi bị từ chối/cắt",
                subtitle: "Xóa ngay side chat bị từ chối trên server và mở side chat sạch để cứu chương.",
                default: DEFAULTS.muse_delete_on_refusal,
                mode: "toggle"
            };
            config.muse_session = {
                title: "[Muse] Cookie hatch_sess (tiêm 1 lần, khuyến nghị đăng nhập trong trình duyệt vBook)",
                subtitle: "Lưu ý: hatch_sess thường là HttpOnly; nếu tiêm không ăn hãy mở https://muse.ai trong trình duyệt vBook.",
                default: "",
                mode: "input",
                format: "text"
            };
            config[storageKey("llm_retry_chinese")] = {
                title: "[Muse] Tự sửa chữ Hán còn sót (Đậu → Muse → QT)",
                default: DEFAULTS.llm_retry_chinese,
                mode: "toggle"
            };
            config[storageKey("llm_strict_han")] = {
                title: "[Muse] Cổng QA nghiêm: không giao chương còn chữ Hán",
                subtitle: "Sau Đậu → Muse → QT vẫn còn Hán thì thử Đậu toàn chương, không được mới báo lỗi rõ ràng.",
                default: DEFAULTS.llm_strict_han,
                mode: "toggle"
            };
            config[storageKey("llm_qa_log")] = {
                title: "[Muse] Ghi log QA chương (Hán sót/đoạn/cụm convert)",
                default: DEFAULTS.llm_qa_log,
                mode: "toggle"
            };
            config[storageKey("llm_use_memory")] = {
                title: "[Muse] Sử dụng bộ nhớ dịch & Glossary chung",
                default: DEFAULTS.llm_use_memory,
                mode: "toggle"
            };
            config[storageKey("llm_auto_memory")] = {
                title: "[Muse] Tự học bộ nhớ dịch (có heuristic tiết kiệm lượt)",
                default: DEFAULTS.llm_auto_memory,
                mode: "toggle"
            };
            config[storageKey("llm_memory_every_n")] = {
                title: "[Muse] Tối thiểu số chương giữa 2 lượt tự học",
                default: DEFAULTS.llm_memory_every_n,
                mode: "input",
                format: "number"
            };
            config[storageKey("llm_analysis_chapters")] = {
                title: "[Muse] Số chương phân tích tên & quan hệ",
                default: DEFAULTS.llm_analysis_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("llm_sync_qt_names")] = {
                title: "[Muse] Đồng bộ tên phân tích vào QT Names",
                default: DEFAULTS.llm_sync_qt_names,
                mode: "toggle"
            };
            config[storageKey("llm_system_prompt")] = {
                title: "[Muse] Prompt hệ thống dự phòng (khi tắt 2 pha / fallback)",
                default: DEFAULT_SYSTEM_PROMPT,
                mode: "input",
                format: "text"
            };
            config.translation_prompts = {
                title: "[Muse] Prompt 19 phong cách dịch truyện",
                mode: "database"
            };
            if (book && book.id) {
                config.translation_memory = {
                    title: "[Muse] Bộ nhớ dịch theo truyện",
                    mode: "database"
                };
            }
        }

        // --- Dau Offline group ---
        if (show("dau")) {
            config.dau_port = {
                title: "[Đậu] Cổng server cục bộ",
                default: DEFAULTS.dau_port,
                mode: "input",
                format: "number"
            };
            config.dau_secret = {
                title: "[Đậu] Mã bí mật (X-Ma, xem trong app Đậu)",
                default: "",
                mode: "input"
            };
            config[storageKey("dau_cache_mb")] = {
                title: "[Đậu] Bộ nhớ đệm bản dịch",
                default: DEFAULTS.dau_cache_mb,
                values: ["10 MB", "30 MB", "100 MB", "300 MB", "Không giới hạn"],
                mode: "select"
            };
            config[storageKey("dau_filter_junk")] = {
                title: "[Đậu] Bỏ quảng cáo, lời tác giả & Hết chương",
                default: DEFAULTS.dau_filter_junk,
                values: ["Bỏ", "Giữ lại"],
                mode: "select"
            };
            config[storageKey("dau_auto_genre")] = {
                title: "[Đậu] Dò thể loại cổ trang/hiện đại cho Muse",
                default: DEFAULTS.dau_auto_genre,
                mode: "toggle"
            };
            config[storageKey("dau_chunk_timeout_ms")] = {
                title: "[Đậu] Timeout mỗi mảnh 1500 ký tự (ms)",
                default: DEFAULTS.dau_chunk_timeout_ms,
                mode: "input",
                format: "number"
            };
        }

        return config;
    }

    return {
        DEFAULTS: DEFAULTS,
        RESERVED_KEYS: RESERVED_KEYS,
        SECRET_KEYS: SECRET_KEYS,
        DEFAULT_SYSTEM_PROMPT: DEFAULT_SYSTEM_PROMPT,
        getGen: getGen,
        nextGen: nextGen,
        storageKey: storageKey,
        cfg: cfg,
        cfgBool: cfgBool,
        cfgInt: cfgInt,
        modeId: modeId,
        hashHex: hashHex,
        bookNoteKey: bookNoteKey,
        extractTextMap: extractTextMap,
        getBookMini: getBookMini,
        readSelectedModel: readSelectedModel,
        resolveModel: resolveModel,
        activeGroup: activeGroup,
        buildConfigSchema: buildConfigSchema,
        privGet: privGet,
        privSet: privSet,
        mirrorSecrets: mirrorSecrets
    };
})();
