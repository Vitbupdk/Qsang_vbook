var BASE_URL = "https://quanben.io";
try { if (DOMAIN === "https://quanben5.com") BASE_URL = DOMAIN; } catch (error) {}

function normalizeUrl(url) {
    url = String(url || "");
    if (/^https?:\/\//i.test(url)) return url;
    if (url.indexOf("//") === 0) return "https:" + url;
    return BASE_URL + (url.charAt(0) === "/" ? "" : "/") + url;
}
function sourceHost(url) { return normalizeUrl(url).match(/^https?:\/\/[^/]+/i)[0]; }

function expandedList(html, url) {
    var doc = Html.parse(html);
    var button = doc.select("#detail a[onclick]").attr("onclick");
    if (!button) return { doc: doc };
    var book = button.match(/load_more\(['"](\d+)['"]\)/);
    var callback = html.match(/var\s+callback\s*=\s*['"]([^'"]+)['"]/);
    if (!book || !callback) return { error: "Không tìm thấy tham số mở rộng mục lục Quanben." };
    // Encoding used by the source's load_more() request.
    var chars = "PXhw7UT1B0a9kQDKZsjIASmOezxYG4CHo5Jyfg2b8FLpEvRr3WtVnlqMidu6cN";
    var encoded = "";
    for (var i = 0; i < callback[1].length; i++) {
        var ch = callback[1].charAt(i);
        var index = chars.indexOf(ch);
        encoded += chars.charAt(Math.floor(Math.random() * 62)) +
            (index < 0 ? ch : chars.charAt((index + 3) % 62)) + chars.charAt(Math.floor(Math.random() * 62));
    }
    var response = fetch(sourceHost(url) + "/index.php?c=book&a=list.jsonp&callback=" +
        encodeURIComponent(callback[1]) + "&book_id=" + book[1] + "&b=" + encodeURIComponent(encoded),
        { headers: { Referer: url } });
    if (!response.ok) return { error: "Không tải được mục lục đầy đủ: HTTP " + response.status };
    var text = String(response.text());
    try {
        var payload = JSON.parse(text.substring(text.indexOf("(") + 1, text.lastIndexOf(")")));
        if (!payload.content) return { error: "Nguồn không trả phần mục lục mở rộng." };
        return { doc: doc, middle: Html.parse(payload.content) };
    } catch (error) { return { error: "Quanben từ chối tải mục lục mở rộng. Hãy thử lại." }; }
}
