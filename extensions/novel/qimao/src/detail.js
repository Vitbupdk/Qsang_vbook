load('config.js');
load('crypto.js');
function execute(url) {
    url = normalizeUrl(url);
    var uid = parseBookId(url);
    if (!uid) return Response.error("Không xác định được book id.");

    var params = signParams({ id: uid, imei_ip: "2937357107", teeny_mode: "0" });
    var response = fetch(API_BC_HOST + "/api/v5/book/detail?" + queryString(params), {
        method: "GET",
        headers: getCommonHeaders()
    });
    if (!response || !response.ok) {
        response = fetch(API_BC_HOST + "/api/v4/book/detail?" + queryString(params), {
            method: "GET",
            headers: getCommonHeaders()
        });
    }
    if (!response || !response.ok) return Response.error("Không tải được thông tin truyện.");
    var json = response.json();
    var payload = json && json.data ? json.data : {};
    var $ = payload.book || null;
    if (!$) return Response.error("Dữ liệu truyện không hợp lệ.");

    var data = {
        name: $.title,
        cover: $.image_link || $.thumb_image_link || "",
        author: $.author || $.author_name || $.original_author || $.author_uid || "",
        description: $.intro,
        detail : buildDetail($, payload),
        ongoing: $.is_over == 0 ? true : false,
        url: BASE_URL + "/shuku/" + uid + "/",
        type: "novel",
        format: "novel",
        host: BASE_URL
    };
    if (getCommentsMode() !== "off") {
        data.comments = [
            { title: "Bình luận nổi bật", input: JSON.stringify({ bookId: String(uid), sort: "0" }), script: "comment.js" },
            { title: "Bình luận mới nhất", input: JSON.stringify({ bookId: String(uid), sort: "1" }), script: "comment.js" }
        ];
    }
    var genres = buildGenres($);
    if (genres.length) data.genres = genres;
    if (data.author) {
        var otherWorks = [];
        (payload.sections || []).forEach(function(section) {
            if (String((section.section_header || {}).section_title || "").indexOf("作者其他作品") !== -1) {
                otherWorks = otherWorks.concat((section.books || []).filter(function(book) { return !!book.id; }).map(function(book) {
                    return { id: book.id, title: book.title, image_link: book.image_link, sub_title: book.sub_title };
                }));
            }
        });
        data.suggests = [{ title: "Cùng tác giả: " + data.author,
            input: otherWorks.length ? "author-books|" + JSON.stringify(otherWorks) : data.author,
            script: otherWorks.length ? "source.js" : "search.js" }];
    }
    var similar = [];
    (payload.sections || []).forEach(function(section) {
        if (String((section.section_header || {}).section_title || "").indexOf("同类好书推荐") !== -1) {
            similar = similar.concat((section.books || []).filter(function(book) { return !!book.id; }).map(function(book) {
                return { id: book.id, title: book.title, image_link: book.image_link, sub_title: book.sub_title };
            }));
        }
    });
    if (similar.length) {
        if (!data.suggests) data.suggests = [];
        data.suggests.push({ title: "Truyện tương tự", input: "author-books|" + JSON.stringify(similar), script: "source.js" });
    }
    return Response.success(data);
}

function buildDetail(book, payload) {
    var parts = [];
    if (book.update_time && String(book.update_time) !== "0") parts.push("🧭 Cập nhật: " + formatDate(book.update_time));
    if (book.category_over_words) parts.push("📒 Thông tin: " + book.category_over_words);
    else if (book.category1_name || book.category2_name) parts.push("📒 Thể loại: " + [book.category1_name, book.category2_name].filter(Boolean).join(" · "));
    if (book.attribute && book.attribute.score) parts.push("💯 Điểm: " + book.attribute.score + " điểm");
    if (book.attribute && book.attribute.reading_info_list && book.attribute.reading_info_list[2]) parts.push("👁️ Đang đọc: " + book.attribute.reading_info_list[2] + " người");
    if (book.attribute && book.attribute.reading_info_list) {
        var reading = book.attribute.reading_info_list;
        if (reading[0]) parts.push("📈 " + String(reading[0]) + " " + String(reading[1] || ""));
    }
    if (book.words_num) parts.push("📝 Số chữ: " + book.words_num);
    if (book.chapters) parts.push("📚 Số chương: " + book.chapters);
    if (book.characters && book.characters !== "无") parts.push("👥 Nhân vật: " + book.characters);
    if (book.attribute && book.attribute.rank_title) parts.push("🏅 Bảng xếp hạng: " + book.attribute.rank_title);
    appendExtraInfo(parts, book.attribute && book.attribute.extra_info_list);
    var authorInfo = payload && payload.author_info ? payload.author_info : {};
    if (authorInfo.identity) parts.push("👤 Thông tin tác giả: " + authorInfo.identity);
    if (authorInfo.desc) parts.push("🖋️ Giới thiệu tác giả: " + authorInfo.desc);
    var comment = payload && payload.comment ? payload.comment : {};
    if (Number(comment.comment_count) > 0) parts.push("💬 Bình luận: " + comment.comment_count);
    var tags = tagTitles(book.book_tag_list || book.tags || book.tag);
    if (tags.length) parts.push("🏷️ Nhãn: " + tags.join(" · "));
    if (book.latest_chapter_title) parts.push("最新：" + book.latest_chapter_title);
    if (book.is_over !== undefined) parts.push("状态：" + (book.is_over == 0 ? "连载" : "完结"));
    var extraFields = [
        ["Chương đầu", book.first_chapter_title],
        ["Mô tả cập nhật", book.update_time_desc],
        ["Tiến độ", book.chapter_list_desc],
        ["Nguồn", book.source_name],
        ["Đánh giá", book.attribute && book.attribute.score_title]
    ];
    extraFields.forEach(function(field) {
        if (field[1]) parts.push(field[0] + ": " + field[1]);
    });
    return parts.map(function(value) {
        return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r\n|\r|\n/g, "<br>");
    }).join("<br>");
}

function appendExtraInfo(parts, list) {
    if (!Array.isArray(list)) return;
    list.forEach(function(item) {
        if (!item) return;
        var text = String(item.value || "") + String(item.unit || "");
        if (item.sub_title) text += (text ? " · " : "") + String(item.sub_title);
        if (text) parts.push("📊 " + text);
    });
}

function formatDate(value) {
    var time = Number(value);
    if (!time) return String(value);
    if (time < 100000000000) time *= 1000;
    var date = new Date(time);
    function pad(number) { return number < 10 ? "0" + number : String(number); }
    return date.getFullYear() + "/" + pad(date.getMonth() + 1) + "/" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
}

function buildGenres(book) {
    var genres = [];
    var seen = {};
    var channel = firstValue(book, ["channel", "channel_id", "sex"]);
    var category1 = firstValue(book, ["category_id", "category1", "category1_id", "cat_id"]);
    var category2 = firstValue(book, ["sub_category_id", "category2", "category2_id", "sub_cat_id"]);

    addGenre(genres, seen, firstValue(book, ["category1_name", "category", "category_name", "cat_name", "kind"]), buildGenreInput(channel, category1, "a"));
    addGenre(genres, seen, firstValue(book, ["sub_category", "subcategory", "sub_category_name", "category2_name", "sub_cat_name"]), buildGenreInput(channel, category1, category2));
    addGenreValues(genres, seen, book.tags || book.tag || book.book_tags || book.keywords || book.keyword);
    if (Array.isArray(book.book_tag_list)) {
        book.book_tag_list.forEach(function(tag) {
            addGenre(genres, seen, normalizeTagValue(tag), tag && tag.id ? "tag-2-" + tag.id : "");
        });
    }
    return genres;
}

function tagTitles(value) {
    if (!value) return [];
    if (!Array.isArray(value)) value = String(value).split(/[，,、\s]+/);
    return value.map(normalizeTagValue).filter(Boolean);
}

function buildGenreInput(channel, category1, category2) {
    if (channel === undefined || channel === null || channel === "") channel = "a";
    if (!category1) return "";
    if (!category2) category2 = "a";
    return channel + "-" + category1 + "-" + category2;
}

function addGenreValues(genres, seen, value) {
    if (!value) return;
    if (Array.isArray(value)) {
        value.forEach(function(item) { addGenre(genres, seen, normalizeTagValue(item), ""); });
        return;
    }
    (value + "").split(/[，,、\s]+/).forEach(function(item) { addGenre(genres, seen, item, ""); });
}

function normalizeTagValue(value) {
    if (!value) return "";
    if (typeof value === "string") return value;
    return value.title || value.name || value.tag_name || value.tag || value.keyword || "";
}

function addGenre(genres, seen, title, input) {
    title = (title || "").replace(/^\s+|\s+$/g, "");
    if (!title || seen[title]) return;
    input = input || genreInputByTitle(title);
    if (!input) return;
    seen[title] = true;
    genres.push({ title: title, input: input, script: "source.js" });
}

function genreInputByTitle(title) {
    var map = {
        "历史": "0-56-a",
        "穿越历史": "0-56-57",
        "架空历史": "0-56-58",
        "历史传记": "0-56-59",
        "军事": "0-60-a",
        "现代军事": "0-60-61",
        "抗战烽火": "0-60-62",
        "谍战特工": "0-60-63",
        "战争幻想": "0-60-227",
        "科幻": "0-64-a",
        "星际机甲": "0-64-65",
        "末世危机": "0-64-66",
        "未来幻想": "0-64-67",
        "游戏": "0-75-a",
        "电子竞技": "0-75-78",
        "虚拟网游": "0-75-232",
        "游戏异界": "0-75-233",
        "玄幻奇幻": "0-202-a",
        "东方玄幻": "0-202-37",
        "异界大陆": "0-202-39",
        "异世大陆": "0-202-39",
        "西方奇幻": "0-202-41",
        "诸天万界": "0-202-217",
        "王朝争霸": "0-202-218",
        "都市人生": "0-203-a",
        "都市": "0-203-a",
        "明星娱乐": "0-203-46",
        "乡村生活": "0-203-48",
        "异术超能": "0-203-219",
        "都市高武": "0-203-219",
        "都市高手": "0-203-220",
        "商战职场": "0-203-221",
        "热血校园": "0-203-222",
        "现实百态": "0-203-223",
        "都市修仙": "0-203-224",
        "灵气复苏": "0-203-314",
        "官场": "0-203-315",
        "奇闻异事": "0-204-a",
        "神秘怪谈": "0-204-73",
        "侦探推理": "0-204-228",
        "惊心动魄": "0-204-229",
        "恐怖灵异": "0-204-229",
        "寻宝探险": "0-204-230",
        "奇门秘术": "0-204-231",
        "武侠仙侠": "0-205-a",
        "上古洪荒": "0-205-38",
        "古典仙侠": "0-205-52",
        "传统武侠": "0-205-54",
        "幻想修真": "0-205-225",
        "国术无双": "0-205-226",
        "武侠幻想": "0-205-237",
        "体育": "0-206-a",
        "其他竞技": "0-206-234",
        "篮球风云": "0-206-235",
        "足球天下": "0-206-236",
        "N次元": "0-207-a",
        "原生幻想": "0-207-238",
        "衍生同人": "0-207-239",
        "轻小说": "0-207-310",
        "现代言情": "1-1-a",
        "总裁豪门": "1-1-8",
        "职场情缘": "1-1-11",
        "民国旧影": "1-1-12",
        "娱乐明星": "1-1-13",
        "现实生活": "1-1-274",
        "青春校园": "1-1-275",
        "年代重生": "1-1-278",
        "都市奇幻": "1-1-279",
        "现代悬疑": "1-1-312",
        "古代言情": "1-2-a",
        "种田经商": "1-2-16",
        "宫闱宅斗": "1-2-209",
        "古代情缘": "1-2-216",
        "权谋天下": "1-2-280",
        "武侠江湖": "1-2-281",
        "远古大陆": "1-2-282",
        "古代悬疑": "1-2-311",
        "幻想言情": "1-4-a",
        "玄幻仙侠": "1-4-21",
        "未来科幻": "1-4-22",
        "无限快穿": "1-4-283",
        "末世求生": "1-4-284",
        "异世幻想": "1-4-285",
        "游戏竞技": "1-200-a",
        "衍生言情": "1-277-a",
        "次元衍生": "1-277-286",
        "经典衍生": "1-277-287",
        "现实题材": "0-306-a",
        "现实百态": "0-306-308",
        "现实主义": "1-307-a",
        "现实故事": "1-307-309"
    };
    title = title.replace(/^男-/, "").replace(/^女-/, "");
    return map[title] || "";
}

function firstValue(object, keys) {
    for (var i = 0; i < keys.length; i++) {
        var value = object[keys[i]];
        if (value !== undefined && value !== null && value !== "") return value;
    }
    return "";
}
