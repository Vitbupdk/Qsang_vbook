// Allin1_Trans: Lightweight config registry, defaults, secret mirror, model/style cache, dynamic schema.
// Single global symbol: CoreCfg. Strict ES5.
var CoreCfg = (function () {
    var GEN_KEY = "a1_cfg_gen";
    var SEC_PREFIX = "a1_sec_";
    var MODELS_CACHE_KEY = "a1_br_models";
    var STYLES_CACHE_KEY = "a1_br_styles";

    var DEFAULTS = {
        cfg_view: "auto: Theo model đang chọn",
        default_engine: "dau:tu",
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
        // Bridge
        bridge_mode: "auto_failover",
        bridge_url: "http://127.0.0.1:18765",
        bridge_token: "",
        local_bridge_url: "http://127.0.0.1:18765",
        local_bridge_token: "",
        request_timeout_ms: "180000",
        use_book_profile: "true",
        profile_builder_model: "antigravity-pro",
        rolling_glossary_model: "antigravity-flash",
        profile_scan_chapters: "5",
        profile_sync_qt_names: "true",
        bypass_bridge_cache: "false",
        prefetch_chapters: "3",
        send_vbook_dict: "true",
        fallback_qt_on_error: "false",
        // Dau Offline
        dau_port: "8792",
        dau_secret: "",
        dau_cache_mb: "30 MB",
        dau_filter_junk: "Bỏ",
        dau_auto_genre: "true",
        dau_chunk_timeout_ms: "20000",
        // LLM shared (Muse & Meta)
        llm_retry_chinese: "true",
        llm_strict_han: "true",
        llm_qa_log: "true",
        llm_use_memory: "true",
        llm_auto_memory: "false",
        llm_memory_every_n: "5",
        llm_analysis_chapters: "5",
        llm_sync_qt_names: "true",
        llm_system_prompt: "",
        // Muse
        muse_keep_chat: "true",
        muse_two_phase_warmup: "false",
        muse_rotate_chapters: "25",
        muse_delete_on_refusal: "true",
        muse_session: "",
        // Meta AI
        meta_keep_chat: "true",
        meta_rotate_chapters: "25",
        meta_mode: "think_fast: Tức thì (Nhanh)",
        meta_transport: "ecto",
        meta_doc_id: "",
        meta_cookie: ""
    };

    // Keys NOT prefixed with generation g<n>_ on reset (secrets, layout, safety defaults).
    var UNPREFIXED_KEYS = {
        cfg_view: 1,
        default_engine: 1,
        import_memory_json: 1,
        bridge_url: 1,
        bridge_token: 1,
        local_bridge_url: 1,
        local_bridge_token: 1,
        dau_port: 1,
        dau_secret: 1,
        muse_session: 1,
        meta_cookie: 1
    };

    var SECRET_KEYS = [
        "bridge_token",
        "local_bridge_token",
        "dau_secret",
        "muse_session",
        "meta_cookie"
    ];

    var RESERVED_KEYS = {
        translate_model: 1,
        translate_style: 1,
        translate_from_language: 1,
        translate_to_language: 1
    };

    var DEFAULT_SYSTEM_PROMPT = "Bạn là biên tập viên kiêm dịch giả văn học chuyên nghiệp. " +
        "Dịch toàn bộ văn bản từ {source_language} sang {target_language} tự nhiên như sách xuất bản, tối ưu đọc lâu và nghe TTS.\n" +
        "THỨ TỰ ƯU TIÊN: (1) trung thành diễn biến và logic nguyên tác; (2) tuân thủ tuyệt đối bộ nhớ dịch & glossary; " +
        "(3) thực hiện yêu cầu riêng của truyện; (4) giữ nhất quán nhân vật, giới tính, quan hệ, xưng hô hai chiều; (5) áp dụng khung thể loại.\n" +
        "KHỬ MÙI CONVERT & MÙI AI: Cấm lặp các cụm dịch máy ('một tia', 'một mạt', 'nhất thời', 'không khỏi', 'trong lòng thầm nghĩ', " +
        "'hít sâu một ngụm khí lạnh', 'khóe miệng hơi nhếch', 'đối với X mà nói', 'chỉ thấy', 'bất quá', bị động 'bị/được' thừa). " +
        "Đảo ngữ tự nhiên theo cú pháp tiếng Việt; thoát ý thành ngữ, không dịch từng chữ.\n" +
        "TÁCH 3 TẦNG GIỌNG: (a) Lời kể mạch lạc, gọn nhịp; (b) Nội tâm đúng cá tính nhân vật; " +
        "(c) Lời thoại có khẩu khí, ngắt nghỉ tự nhiên, đổi sắc thái theo cảm xúc và vai vế — không đều đều một tông văn viết.\n" +
        "TỐI ƯU NGHE TTS: Tách câu dài quá 40 chữ thành nhịp phẩy/chấm tự nhiên; chuẩn hóa ngoặc Trung (「」『』《》——……) sang dấu câu Việt sạch; " +
        "không chèn nguyên văn hay chú thích trong ngoặc; giữ nguyên số liệu, URL, bảng chỉ số và cấu trúc xuống dòng.\n\n" +
        "{style_prompt}\n\n" +
        "{source_prompt}\n\n" +
        "{custom_instruction}\n\n" +
        "{memory_prompt}\n\n" +
        "Tự kiểm tra im lặng trước khi xuất: không sót chữ gốc, không đổi tên/xưng hô, không thêm bớt tình tiết. " +
        "Chỉ xuất duy nhất bản dịch, không mở đầu, không giải thích, không hàng rào Markdown.";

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

    function cfg(key, explicitFallback) {
        var def = explicitFallback !== undefined ? String(explicitFallback) : (DEFAULTS.hasOwnProperty(key) ? DEFAULTS[key] : "");
        var val = readRaw(key, def);
        if ((val === "" || val === null || val === undefined) && isSecret(key)) {
            var mirrored = privGet(SEC_PREFIX + key);
            if (mirrored) return mirrored;
        }
        return val;
    }

    function isSecret(key) {
        for (var i = 0; i < SECRET_KEYS.length; i++) {
            if (SECRET_KEYS[i] === key) return true;
        }
        return false;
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
        return "a1_note_" + hashHex(bookId);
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
                return cfg("default_engine", "dau:tu");
            }
            var m = localConfig.getItem("translate_model", "");
            if (m !== null && m !== undefined && String(m).trim() !== "") {
                return String(m).trim();
            }
        } catch (e) {}
        return cfg("default_engine", "dau:tu");
    }

    // Resolve strict namespaced model id -> { engine: "bridge"|"dau"|"muse"|"meta", profile: string, known: boolean }
    function resolveModel(modelId) {
        var raw = String(modelId || "").trim();
        if (!raw) raw = cfg("default_engine", "dau:tu");
        if (raw === "muse") return { engine: "muse", profile: "muse", known: true, raw: raw };
        if (raw === "meta") return { engine: "meta", profile: "meta", known: true, raw: raw };
        if (raw === "dau:tu") return { engine: "dau", profile: "", known: true, raw: raw };
        if (raw === "dau:co") return { engine: "dau", profile: "co", known: true, raw: raw };
        if (raw === "dau:nay") return { engine: "dau", profile: "nay", known: true, raw: raw };
        if (raw.indexOf("br:") === 0 && raw.length > 3) {
            return { engine: "bridge", profile: raw.substring(3), known: true, raw: raw };
        }
        // Unknown or legacy un-prefixed id -> fallback strictly to default_engine (default dau:tu = 0 cost)
        var def = String(cfg("default_engine", "dau:tu")).trim();
        if (def === raw || !def) def = "dau:tu";
        var fb = resolveKnownOrDau(def);
        fb.known = false;
        fb.raw = raw;
        return fb;
    }

    function resolveKnownOrDau(id) {
        if (id === "muse") return { engine: "muse", profile: "muse", known: true, raw: id };
        if (id === "meta") return { engine: "meta", profile: "meta", known: true, raw: id };
        if (id === "dau:co") return { engine: "dau", profile: "co", known: true, raw: id };
        if (id === "dau:nay") return { engine: "dau", profile: "nay", known: true, raw: id };
        if (id === "dau:tu") return { engine: "dau", profile: "", known: true, raw: id };
        if (id.indexOf("br:") === 0 && id.length > 3) {
            return { engine: "bridge", profile: id.substring(3), known: true, raw: id };
        }
        return { engine: "dau", profile: "", known: true, raw: "dau:tu" };
    }

    function fallbackBridgeModels() {
        return [
            { id: "br:auto", name: "[Bridge] Tự động (theo config Bridge)", description: "Dùng default_profile trong config.json", isNetworkRequired: true },
            { id: "br:antigravity-smart", name: "[Bridge] Antigravity Thông Minh (Lite→Flash/Pro)", description: "Nhanh mặc định, tự nâng cấp khi gặp thơ/cổ văn", isNetworkRequired: true },
            { id: "br:antigravity-lite", name: "[Bridge] Antigravity Flash Lite", description: "Siêu nhanh qua Local Bridge", isNetworkRequired: true },
            { id: "br:antigravity-flash", name: "[Bridge] Antigravity Flash", description: "Cân bằng tốc độ và chất lượng", isNetworkRequired: true },
            { id: "br:antigravity-pro", name: "[Bridge] Antigravity Pro", description: "Chất lượng cao cho chương khó", isNetworkRequired: true },
            { id: "br:gemini-fast", name: "[Bridge] Gemini Nhanh", description: "Flash-Lite / Flash qua Bridge", isNetworkRequired: true },
            { id: "br:gemini-quality", name: "[Bridge] Gemini Chất lượng cao", description: "Văn phong mượt hơn", isNetworkRequired: true },
            { id: "br:openai-default", name: "[Bridge] OpenAI-Compatible", description: "DeepSeek / OpenRouter / Local endpoint", isNetworkRequired: true },
            { id: "br:mock", name: "[Bridge] Mock (offline test)", description: "Kiểm thử không tốn quota", isNetworkRequired: false }
        ];
    }

    function readCachedBridgeModels() {
        var raw = privGet(MODELS_CACHE_KEY);
        if (!raw) return fallbackBridgeModels();
        try {
            var arr = JSON.parse(raw);
            if (Array.isArray(arr) && arr.length > 0) return arr;
        } catch (e) {}
        return fallbackBridgeModels();
    }

    function writeCachedBridgeModels(models) {
        if (!Array.isArray(models) || models.length === 0) return;
        var out = [];
        for (var i = 0; i < models.length; i++) {
            var m = models[i];
            if (!m || !m.id || !m.name) continue;
            var rawId = String(m.id);
            var id = rawId.indexOf("br:") === 0 ? rawId : ("br:" + rawId);
            var nm = String(m.name);
            if (nm.indexOf("[Bridge]") !== 0) nm = "[Bridge] " + nm;
            out.push({
                id: id,
                name: nm,
                description: String(m.description || ""),
                isNetworkRequired: m.isNetworkRequired !== false
            });
        }
        if (out.length > 0) privSet(MODELS_CACHE_KEY, JSON.stringify(out));
    }

    function readCachedBridgeStyles() {
        var raw = privGet(STYLES_CACHE_KEY);
        if (!raw) return [];
        try {
            var arr = JSON.parse(raw);
            if (Array.isArray(arr)) return arr;
        } catch (e) {}
        return [];
    }

    function writeCachedBridgeStyles(styles) {
        if (!Array.isArray(styles) || styles.length === 0) return;
        var out = [];
        for (var i = 0; i < styles.length; i++) {
            var s = styles[i];
            if (!s || !s.id || !s.name) continue;
            out.push({
                id: String(s.id),
                name: String(s.name),
                description: String(s.description || "")
            });
        }
        if (out.length > 0) privSet(STYLES_CACHE_KEY, JSON.stringify(out));
    }

    function activeGroup(selectedModel) {
        var view = modeId(cfg("cfg_view", DEFAULTS.cfg_view), "auto");
        if (view === "all") return "all";
        if (view === "bridge" || view === "dau" || view === "muse" || view === "meta") return view;
        var res = resolveModel(selectedModel || readSelectedModel());
        return res.engine;
    }

    function buildConfigSchema() {
        mirrorSecrets();
        var model = readSelectedModel();
        var grp = activeGroup(model);
        var show = function (name) { return grp === "all" || grp === name; };
        var config = {};

        // Never declare reserved keys (translate_model/style/from_language/to_language).
        config.cfg_view = {
            title: "Nhóm cài đặt hiển thị",
            subtitle: "Mặc định tự ẩn/hiện theo model đang chọn. Đổi model xong hãy mở lại màn này hoặc chọn nhóm trực tiếp tại đây.",
            default: DEFAULTS.cfg_view,
            values: [
                "auto: Theo model đang chọn",
                "bridge: Local Bridge",
                "dau: Đậu Offline",
                "muse: Muse",
                "meta: Meta AI",
                "all: Hiện tất cả"
            ],
            mode: "select"
        };
        config.default_engine = {
            title: "Engine mặc định (khi model ID lạ/cũ)",
            subtitle: "Mặc định Đậu Offline (0 đồng) để tránh âm thầm đốt quota.",
            default: DEFAULTS.default_engine,
            values: ["dau:tu", "dau:co", "dau:nay", "br:auto", "muse", "meta"],
            mode: "select"
        };
        config[storageKey("meta_toc_mode")] = {
            title: "Dịch mục lục (TOC)",
            subtitle: "Mặc định QT offline tức thì. Chế độ Engine chỉ dùng Bridge (không đốt chat Muse/Meta).",
            default: DEFAULTS.meta_toc_mode,
            values: ["qt: QT offline", "dau: Đậu Offline → QT", "llm: Engine (chỉ Bridge)"],
            mode: "select"
        };
        config[storageKey("meta_detail_mode")] = {
            title: "Dịch giới thiệu truyện (Detail)",
            subtitle: "Khối ≤1500 ký tự / ≤40 dòng có thể dùng Đậu Offline 0 đồng mượt hơn QT.",
            default: DEFAULTS.meta_detail_mode,
            values: ["dau: Đậu Offline → QT", "qt: QT offline", "llm: Engine (chỉ Bridge)"],
            mode: "select"
        };
        config[storageKey("meta_discovery_mode")] = {
            title: "Dịch danh mục khám phá (Discovery)",
            default: DEFAULTS.meta_discovery_mode,
            values: ["qt: QT offline", "dau: Đậu Offline → QT", "llm: Engine (chỉ Bridge)"],
            mode: "select"
        };
        config[storageKey("filter_web_junk")] = {
            title: "Lọc rác/quảng cáo web Trung (trước LLM)",
            subtitle: "Chỉ áp dụng cho Bridge/Muse/Meta (không đụng input Đậu để bảo toàn segments).",
            default: DEFAULTS.filter_web_junk,
            mode: "toggle"
        };
        config[storageKey("dau_assist_repair")] = {
            title: "Dùng Đậu vá sót chữ Hán trước LLM/QT",
            subtitle: "Cắt câu nguồn tiếng Trung chứa cụm sót → Đậu trả đúng span qua segments (0 đồng).",
            default: DEFAULTS.dau_assist_repair,
            mode: "toggle"
        };
        config[storageKey("fallback_on_refusal")] = {
            title: "Cứu chương bị từ chối bằng Đậu Offline",
            subtitle: "Chỉ kích hoạt khi LLM từ chối kiểm duyệt (không fallback khi lỗi Auth/mạng).",
            default: DEFAULTS.fallback_on_refusal,
            mode: "toggle"
        };
        config[storageKey("fallback_on_quota")] = {
            title: "Cứu chương lỗi Quota/429 bằng Đậu Offline",
            subtitle: "Mặc định tắt để tránh vBook cache nhầm bản Đậu khi hết quota tạm thời.",
            default: DEFAULTS.fallback_on_quota,
            mode: "toggle"
        };
        config[storageKey("fallback_marker")] = {
            title: "Gắn ghi chú cuối chương khi dùng Đậu dự phòng",
            subtitle: "Giúp nhận biết chương cần tải lại sau khi hết chặn/quota.",
            default: DEFAULTS.fallback_marker,
            mode: "toggle"
        };
        config[storageKey("shadow_sampling")] = {
            title: "Shadow sampling Đậu (1/10 chương LLM)",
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
            title: "Nghĩa riêng (chữ Hán → tiếng Việt, dùng chung 4 engine)",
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
                subtitle: "Dùng chung cho Bridge, Muse và Meta AI.",
                default: "",
                mode: "input",
                format: "text"
            };
        }

        // --- Bridge group ---
        if (show("bridge")) {
            config[storageKey("bridge_mode")] = {
                title: "[Bridge] Chế độ chọn Bridge",
                default: DEFAULTS.bridge_mode,
                values: ["auto_failover", "primary", "local"],
                mode: "select"
            };
            config.bridge_url = {
                title: "[Bridge] URL Bridge chính (Mate 20X)",
                default: DEFAULTS.bridge_url,
                mode: "input"
            };
            config.bridge_token = {
                title: "[Bridge] Auth Token Bridge chính",
                default: "",
                mode: "input"
            };
            config.local_bridge_url = {
                title: "[Bridge] URL Bridge dự phòng (Local)",
                default: DEFAULTS.local_bridge_url,
                mode: "input"
            };
            config.local_bridge_token = {
                title: "[Bridge] Auth Token Bridge dự phòng",
                default: "",
                mode: "input"
            };
            config[storageKey("request_timeout_ms")] = {
                title: "[Bridge] Timeout yêu cầu (ms)",
                default: DEFAULTS.request_timeout_ms,
                mode: "input",
                format: "number"
            };
            config[storageKey("use_book_profile")] = {
                title: "[Bridge] Dùng hồ sơ & Prompt riêng của truyện",
                default: DEFAULTS.use_book_profile,
                mode: "toggle"
            };
            config[storageKey("profile_builder_model")] = {
                title: "[Bridge] Model lập hồ sơ truyện",
                default: DEFAULTS.profile_builder_model,
                values: ["antigravity-pro", "antigravity-flash", "gemini-quality", "openai-default", "auto", "mock"],
                mode: "select"
            };
            config[storageKey("rolling_glossary_model")] = {
                title: "[Bridge] Model cập nhật Glossary cuốn chiếu",
                default: DEFAULTS.rolling_glossary_model,
                values: ["antigravity-flash", "antigravity-pro", "gemini-fast", "gemini-quality", "openai-default", "auto", "mock"],
                mode: "select"
            };
            config[storageKey("profile_scan_chapters")] = {
                title: "[Bridge] Số chương mẫu lập hồ sơ",
                default: DEFAULTS.profile_scan_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("profile_sync_qt_names")] = {
                title: "[Bridge] Đồng bộ tên riêng vào QT Names",
                default: DEFAULTS.profile_sync_qt_names,
                mode: "toggle"
            };
            config[storageKey("prefetch_chapters")] = {
                title: "[Bridge] Tự động dịch trước (Prefetch)",
                default: DEFAULTS.prefetch_chapters,
                values: ["0", "1", "2", "3", "5"],
                mode: "select"
            };
            config[storageKey("send_vbook_dict")] = {
                title: "[Bridge] Gửi từ điển hợp nhất (T0-T4) lên Bridge",
                default: DEFAULTS.send_vbook_dict,
                mode: "toggle"
            };
            config[storageKey("bypass_bridge_cache")] = {
                title: "[Bridge] Bỏ qua cache SQLite trên Bridge",
                default: DEFAULTS.bypass_bridge_cache,
                mode: "toggle"
            };
            config[storageKey("fallback_qt_on_error")] = {
                title: "[Bridge] Fallback QT khi Bridge lỗi",
                default: DEFAULTS.fallback_qt_on_error,
                mode: "toggle"
            };
            config.bridge_glossary = {
                title: "[Bridge] Từ điển Glossary",
                mode: "database"
            };
            config.bridge_book_profile = {
                title: "[Bridge] Hồ sơ & Prompt riêng",
                mode: "database"
            };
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
                title: "[Đậu] Dò thể loại cổ trang/hiện đại cho LLM",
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

        // --- Muse group ---
        if (show("muse")) {
            config[storageKey("muse_keep_chat")] = {
                title: "[Muse] Giữ side chat theo truyện",
                default: DEFAULTS.muse_keep_chat,
                mode: "toggle"
            };
            config[storageKey("muse_two_phase_warmup")] = {
                title: "[Muse] Lai 2 pha (Pha 1 nạp skill VM → Pha 2 nhanh 0-tool)",
                subtitle: "Mặc định TẮT cho tài khoản Muse thường. Chỉ bật nếu VM Muse đã cài ~/workspace/custom-skills/cn-vi-novel-translator (nếu thiếu file tự bỏ qua im lặng).",
                default: DEFAULTS.muse_two_phase_warmup,
                mode: "toggle"
            };
            config[storageKey("muse_rotate_chapters")] = {
                title: "[Muse] Tự xoay side chat sau N chương (0 = tắt)",
                subtitle: "Mặc định 25 chương xóa side chat cũ trên server và mở phiên sạch tránh phình ngữ cảnh.",
                default: DEFAULTS.muse_rotate_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("muse_delete_on_refusal")] = {
                title: "[Muse] Xóa side chat nhiễm độc khi bị từ chối",
                subtitle: "Tự xóa phiên cũ trên Muse và mở phiên sạch cứu 1 lượt trước khi fallback Đậu.",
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
        }

        // --- Meta AI group ---
        if (show("meta")) {
            config[storageKey("meta_keep_chat")] = {
                title: "[Meta] Giữ hội thoại theo truyện",
                default: DEFAULTS.meta_keep_chat,
                mode: "toggle"
            };
            config[storageKey("meta_rotate_chapters")] = {
                title: "[Meta] Tự xoay vòng hội thoại sau N chương (0 = tắt)",
                subtitle: "Mặc định 25 chương: tự mở hội thoại Meta AI mới để tránh loãng ngữ cảnh.",
                default: DEFAULTS.meta_rotate_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("meta_mode")] = {
                title: "[Meta] Chế độ suy nghĩ (Ecto)",
                subtitle: "think_fast: phản hồi tức thì; think_hard: suy nghĩ sâu (tự hạ về nhanh nếu hết lượt).",
                default: DEFAULTS.meta_mode,
                values: ["think_fast: Tức thì (Nhanh)", "think_hard: Suy nghĩ sâu (Chất lượng cao)"],
                mode: "select"
            };
            config[storageKey("meta_transport")] = {
                title: "[Meta] Chế độ truyền tải",
                subtitle: "ecto: giao thức Next.js Ecto + DGW WebView mới (khuyến nghị); legacy_fetch: GraphQL cũ.",
                default: DEFAULTS.meta_transport,
                values: ["ecto", "legacy_fetch"],
                mode: "select"
            };
            config[storageKey("meta_doc_id")] = {
                title: "[Meta] GraphQL doc_id (chỉ dùng cho legacy_fetch)",
                default: "",
                mode: "input",
                format: "text"
            };
            config.meta_cookie = {
                title: "[Meta] Cookie meta.ai (tiêm 1 lần theo hash)",
                subtitle: "Không gửi đè mỗi request để tránh làm hỏng phiên đăng nhập trình duyệt.",
                default: "",
                mode: "input",
                format: "text"
            };
        }

        // --- Shared LLM settings (Muse or Meta) ---
        if (show("muse") || show("meta")) {
            config[storageKey("llm_retry_chinese")] = {
                title: "[LLM] Tự sửa chữ Hán còn sót (Đậu → LLM → QT)",
                default: DEFAULTS.llm_retry_chinese,
                mode: "toggle"
            };
            config[storageKey("llm_strict_han")] = {
                title: "[LLM] Cổng QA nghiêm (không giao chương còn chữ Hán)",
                subtitle: "Nếu sau Đậu → LLM → QT vẫn sót Hán: tự cứu qua Đậu hoặc báo lỗi để tải lại.",
                default: DEFAULTS.llm_strict_han,
                mode: "toggle"
            };
            config[storageKey("llm_qa_log")] = {
                title: "[LLM] Ghi log chỉ số QA mỗi chương",
                default: DEFAULTS.llm_qa_log,
                mode: "toggle"
            };
            config[storageKey("llm_use_memory")] = {
                title: "[LLM] Sử dụng bộ nhớ dịch & Glossary chung",
                default: DEFAULTS.llm_use_memory,
                mode: "toggle"
            };
            config[storageKey("llm_auto_memory")] = {
                title: "[LLM] Tự học bộ nhớ dịch (có heuristic tiết kiệm lượt)",
                default: DEFAULTS.llm_auto_memory,
                mode: "toggle"
            };
            config[storageKey("llm_memory_every_n")] = {
                title: "[LLM] Tối thiểu số chương giữa 2 lượt tự học",
                default: DEFAULTS.llm_memory_every_n,
                mode: "input",
                format: "number"
            };
            config[storageKey("llm_analysis_chapters")] = {
                title: "[LLM] Số chương phân tích tên & quan hệ",
                default: DEFAULTS.llm_analysis_chapters,
                mode: "input",
                format: "number"
            };
            config[storageKey("llm_sync_qt_names")] = {
                title: "[LLM] Đồng bộ tên phân tích vào QT Names",
                default: DEFAULTS.llm_sync_qt_names,
                mode: "toggle"
            };
            config[storageKey("llm_system_prompt")] = {
                title: "[LLM] Prompt hệ thống dịch thuật",
                default: DEFAULT_SYSTEM_PROMPT,
                mode: "input",
                format: "text"
            };
            config.translation_prompts = {
                title: "[LLM] Prompt phong cách dịch truyện",
                mode: "database"
            };
            if (book && book.id) {
                config.translation_memory = {
                    title: "[LLM] Bộ nhớ dịch theo truyện",
                    mode: "database"
                };
            }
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
        fallbackBridgeModels: fallbackBridgeModels,
        readCachedBridgeModels: readCachedBridgeModels,
        writeCachedBridgeModels: writeCachedBridgeModels,
        readCachedBridgeStyles: readCachedBridgeStyles,
        writeCachedBridgeStyles: writeCachedBridgeStyles,
        activeGroup: activeGroup,
        buildConfigSchema: buildConfigSchema,
        privGet: privGet,
        privSet: privSet,
        mirrorSecrets: mirrorSecrets
    };
})();
