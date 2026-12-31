load('config.js');
load('libs.js');

function execute(url) {
    var response = fetch(normalizeUrl(url), { headers: HEADERS });
    if (!response.ok) return loadError("nội dung chương", response.status);

    var doc = response.html('gbk');
    var htm = doc.select(".txtnav");

    htm.select(".contentadv").remove();
    htm.select(".bottom-ad").remove();
    htm.select(".txtinfo").remove();
    htm.select("#txtright").remove();
    var title = chapterTitle(htm.select("h1").text());
    htm.select("h1, script").remove();

    htm = cleanHtml(htm.html());
    var firstBreak = htm.indexOf("<br>");
    if (title && firstBreak > 0 && chapterTitle(Html.parse(htm.substring(0, firstBreak)).text()) === title) {
        htm = htm.substring(firstBreak + 4);
    }
    htm = htm.replace(/(?:<br>)?\s*[（(]本章完[）)]\s*$/, "").trim();
    if (!htm) return loadError("nội dung chương");
    return Response.success(htm);
}

function chapterTitle(text) {
    // 69shu may prefix h1 with the TOC index and omit ellipses from it.
    return text.trim().replace(/^\d+\.\s*(?=第\d+章)/, "").replace(/[\s…]/g, "");
}
