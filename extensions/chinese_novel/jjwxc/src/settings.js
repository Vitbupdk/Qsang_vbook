load("auth.js");
load("crypto.js");

function execute() {
    var selected = String(localConfig.getItem("SHELF_CLASS") || "Tất cả");
    var choices = ["Tất cả"];
    var tokenValue = jjToken();
    if (tokenValue) {
        try {
            var body = CryptoJS.DES.encrypt(JSON.stringify({ versionCode: "444", token: tokenValue }), CryptoJS.enc.Utf8.parse("KW8Dvm2N"), {
                iv: CryptoJS.enc.Utf8.parse("1ae2c94b"), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7
            }).toString();
            var response = fetch("https://app.jjwxc.org/app.jjwxc/android/reading/FavoriteClass/favoriteClass", {
                method: "POST", body: body, timeout: 10000,
                headers: { "versioncode": "444", "versiontype": "reading", "User-Agent": "Mozilla/5.0 JINJIANG-Android" }
            });
            if (!response.ok) throw new Error("HTTP");
            var json = response.json();
            if (!Array.isArray(json.data)) throw new Error("Missing folders");
            for (var i = 0; i < json.data.length; i++) {
                var item = json.data[i];
                if (/^\d+$/.test(String(item.classid)) && item.classname) {
                    var label = String(item.classid) + " | " + String(item.classname);
                    if (choices.indexOf(label) < 0) choices.push(label);
                }
            }
        } catch (e) {
            Log.log("Không tải được thư mục kệ. Kiểm tra token rồi mở lại cấu hình.");
        }
    }
    if (choices.indexOf(selected) < 0) choices.push(selected);
    return Response.success({ SHELF_CLASS: { title: "Thư mục kệ yêu thích", mode: "select", values: choices, default: selected } });
}
