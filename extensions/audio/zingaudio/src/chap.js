// chap.js — audio pipeline buoc 1: boc URL tap thanh track list [{ title, data }].
load("config.js");

function execute(url) {
    var target = String(url || "").replace(/^\s+|\s+$/g, "");
    if (!target) return Response.error("Thiếu đường dẫn tập audio.");
    if (target.indexOf("http") !== 0) {
        target = toAbs(target);
    }
    return Response.success([
        { title: "Mặc định", data: target }
    ]);
}
