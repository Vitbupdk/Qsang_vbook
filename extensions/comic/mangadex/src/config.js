let BASE_URL = "https://mangadex.org";
try {
    if (DOMAIN) {
        BASE_URL = DOMAIN;
    }
} catch (error) {
}

// Preferred languages for titles + chapters (LANGUAGE config key), fallback chain.
let LANG_PREF = "vi,en,ja-ro,ja";
try {
    if (LANGUAGE) {
        LANG_PREF = LANGUAGE;
    }
} catch (error) {
}
let FALLBACK_LANGUAGE = "en,ja-ro,ja";

// MangaDex serves its JSON API from the api. subdomain of the site host.
let API_URL = BASE_URL.replace("https://", "https://api.");
// Covers live on the uploads. CDN; the site host's /covers path is not reliably reachable.
let UPLOADS_URL = BASE_URL.replace("https://", "https://uploads.");

let MD_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function normalizeUrl(url) {
    return url.replace(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n?]+)/img, BASE_URL);
}

function apiGet(url) {
    return fetch(url, { headers: { "User-Agent": MD_UA } });
}

// Pick a localized string from a { lang: value } map by preference, then fallback.
function getDisplayLanguageData(value) {
    if (!value) return "";
    let lang = LANG_PREF.split(",");
    for (let i = 0; i < lang.length; i++) {
        if (value[lang[i]]) return value[lang[i]];
    }
    lang = FALLBACK_LANGUAGE.split(",");
    for (let i = 0; i < lang.length; i++) {
        if (value[lang[i]]) return value[lang[i]];
    }
    let keys = Object.keys(value);
    return keys.length ? value[keys[0]] : "";
}

// Map an API manga item -> vBook list item (search/gen/news/explore share this).
function mangaToItem(item) {
    let bookId = item.id;
    let cover = "";
    let rels = item.relationships || [];
    for (let i = 0; i < rels.length; i++) {
        if (rels[i].type === "cover_art" && rels[i].attributes) {
            cover = UPLOADS_URL + "/covers/" + bookId + "/" + rels[i].attributes.fileName + ".256.jpg";
            break;
        }
    }
    return {
        name: getDisplayLanguageData(item.attributes.title),
        link: BASE_URL + "/title/" + bookId,
        cover: cover,
        host: BASE_URL
    };
}

// Standard paginated list fetch -> Response.success(items, nextToken).
function fetchMangaList(url, page) {
    let response = apiGet(url + "&limit=20&offset=" + page);
    if (!response.ok) return Response.error("HTTP " + response.status);
    let data = response.json();
    let items = [];
    let list = data.data || [];
    for (let i = 0; i < list.length; i++) {
        items.push(mangaToItem(list[i]));
    }
    let next = "";
    if (data.offset + data.limit < data.total) {
        next = String(data.offset + data.limit);
    }
    return Response.success(items, next);
}
