load("config.js");

function execute(url) {
    url = normalizeUrl(url);
    let m = /title\/([a-f0-9\-]+)/.exec(url);
    if (!m) return Response.error("Không tìm thấy id truyện");
    let bookId = m[1];

    let langParts = LANG_PREF.split(",");
    let translatedLanguage = "";
    for (let i = 0; i < langParts.length; i++) {
        translatedLanguage += "&translatedLanguage[]=" + langParts[i];
    }

    let feedUrl = API_URL + "/manga/" + bookId +
        "/feed?includes[]=scanlation_group&includes[]=user&order[volume]=asc&order[chapter]=asc";

    // MangaDex splits chapters across languages; collect per language, then pick the
    // preferred one via getDisplayLanguageData so the reader shows a single list.
    let chapterGroups = {};
    let offset = 0;
    while (true) {
        let part = loadChapterPart(feedUrl, offset, translatedLanguage);
        if (!part) break;
        for (let i = 0; i < part.data.length; i++) {
            let item = part.data[i];
            let group = chapterGroups[item.language];
            if (!group) group = [];
            let title = item.title ? ("Ch. " + item.chapter + " - " + item.title) : ("Ch. " + item.chapter);
            group.push({
                name: title,
                url: BASE_URL + "/chapter/" + item.id
            });
            chapterGroups[item.language] = group;
        }
        if (!part.next) break;
        offset = part.next;
    }

    return Response.success(getDisplayLanguageData(chapterGroups) || []);
}

function loadChapterPart(url, offset, translatedLanguage) {
    let response = apiGet(url + "&offset=" + offset + "&limit=96" + translatedLanguage);
    if (!response.ok) return null;
    let data = response.json();
    let chapters = [];
    let list = data.data || [];
    for (let i = 0; i < list.length; i++) {
        let item = list[i];
        // External chapters (e.g. MangaPlus links) hold no readable pages, at most a notice image.
        if (item.type === "chapter" && !item.attributes.externalUrl) {
            chapters.push({
                id: item.id,
                title: item.attributes.title,
                chapter: item.attributes.chapter,
                language: item.attributes.translatedLanguage
            });
        }
    }
    let next = 0;
    if (data.offset + data.limit < data.total) {
        next = data.offset + data.limit;
    }
    return { next: next, data: chapters };
}
