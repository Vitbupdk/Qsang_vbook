load('helper.js');

function getFallbackModels() {
    return [
        {
            id: "auto",
            name: "Tự động (theo config Bridge)",
            description: "Dùng default_profile cấu hình trong config.json",
            isNetworkRequired: true
        },
        {
            id: "antigravity-smart",
            name: "Antigravity Thông Minh (Lite → Flash/Pro)",
            description: "Mặc định Flash Lite siêu nhanh, tự nâng cấp Flash/Pro khi gặp thơ, cổ văn hoặc lỗi",
            isNetworkRequired: true
        },
        {
            id: "antigravity-lite",
            name: "Antigravity Siêu Nhanh (Flash Lite)",
            description: "Tốc độ nhanh nhất cho đọc truyện liên tục qua Antigravity",
            isNetworkRequired: true
        },
        {
            id: "gemini-fast",
            name: "Gemini Nhanh (Flash-Lite / Flash)",
            description: "Nhanh, ổn định cho đọc truyện liên tục",
            isNetworkRequired: true
        },
        {
            id: "gemini-quality",
            name: "Gemini Chất lượng cao",
            description: "Văn phong mượt hơn cho truyện khó",
            isNetworkRequired: true
        },
        {
            id: "openai-default",
            name: "OpenAI-Compatible (DeepSeek / OpenRouter / Local)",
            description: "Endpoint /chat/completions cấu hình trên Bridge",
            isNetworkRequired: true
        },
        {
            id: "antigravity-flash",
            name: "Antigravity Bridge (Flash)",
            description: "Dịch qua Antigravity ConversationService cục bộ",
            isNetworkRequired: true
        },
        {
            id: "antigravity-pro",
            name: "Antigravity Bridge (Pro)",
            description: "Dịch chất lượng cao qua Antigravity ConversationService",
            isNetworkRequired: true
        },
        {
            id: "mock",
            name: "Mock (Kiểm thử offline)",
            description: "Backend giả lập kiểm thử không tốn quota",
            isNetworkRequired: false
        }
    ];
}

function execute() {
    try {
        var outcome = fetchBridge("/models", {
            method: "GET",
            timeout: 2500
        });
        if (outcome && outcome.ok && outcome.res) {
            var res = outcome.res;
            var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
            if (data && data.ok === true && Array.isArray(data.models) && data.models.length > 0) {
                var clean = [];
                for (var i = 0; i < data.models.length; i++) {
                    var m = data.models[i];
                    if (m && m.id && m.name) {
                        clean.push({
                            id: String(m.id),
                            name: String(m.name),
                            description: String(m.description || ""),
                            isNetworkRequired: m.isNetworkRequired !== false
                        });
                    }
                }
                if (clean.length > 0) {
                    return Response.success(clean);
                }
            }
        }
    } catch (e) {
        // Fallback to static profiles when Bridge is offline
    }
    return Response.success(getFallbackModels());
}
