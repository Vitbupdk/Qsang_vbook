var api = "https://android.jjwxc.com/app.jjwxc/android/reading/Login/";
function headers() {
    return {"User-Agent": String(UserAgent.system()).replace(/\/$/, "") + "/JINJIANG-Android",
        source: "android", versiontype: "reading", versioncode: "467", "version-code": "467"};
}
function pending(id) {
    var raw = cacheStorage.getItem("jjwxc.qr.pending");
    if (!raw) return null;
    var p;
    try { p = JSON.parse(String(raw)); } catch (e) { return null; }
    if (!p || !p.reader || !p.device || String(p.start) !== String(id)) return null;
    if (Date.now() - p.start > 120000) {
        cacheStorage.removeItem("jjwxc.qr.pending");
        return null;
    }
    return p;
}
