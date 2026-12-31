function chapterTitlePrefix(title) {
    return /^(?:(?:chương|chuong)\s*\d+|(?:đệ|de)\s*\d+\s*(?:chương|chuong)(?:\d+(?=\s*[:：]))?|第\s*[\d０-９零〇一二三四五六七八九十百千万两]+\s*[章节節回话話]|\d+[.．](?=\s))\s*(?:[:：.．、－–—-]\s*)?/i.exec(title);
}

function normalizeChapterTitle(title) {
    title = String(title || "").trim();
    var first = chapterTitlePrefix(title);
    if (!first) return title;
    var rest = title.slice(first[0].length);
    var next = chapterTitlePrefix(rest);
    if (!next) return title;
    do {
        rest = rest.slice(next[0].length);
        next = chapterTitlePrefix(rest);
    } while (next);
    var heading = first[0].replace(/[\s:：.．、－–—-]+$/, "");
    return rest ? heading + ": " + rest : heading;
}
