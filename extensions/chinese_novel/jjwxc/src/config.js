function getCommentsMode() {
    var value = "";
    try { if (typeof CONFIG_COMMENTS !== "undefined") value = CONFIG_COMMENTS; } catch (e) {}
    if (!value) {
        try { value = localConfig.getItem("CONFIG_COMMENTS") || ""; } catch (e) {}
    }
    value = String(value).replace(/^\s+|\s+$/g, "");
    if (value === "Tắt bình luận") return "off";
    if (value === "Tất cả phản hồi") return "full";
    return value === "off" || value === "full" ? value : "20";
}
