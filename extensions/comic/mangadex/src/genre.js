// genre.js — danh sach the loai/chu de/dinh dang cua MangaDex qua API.
// API: GET /manga/tag -> moi tag co attributes.name (en, doi khi co vi)
// va attributes.group (genre/theme/format/content). Moi muc tro ve
// search.js voi input la duong dan API loc theo tag.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

function execute() {
    var data = mdxGet("/manga/tag");
    if (!data || !data.data) return Response.error("Không tải được danh sách thể loại từ MangaDex.");

    var groupOrder = { "genre": 0, "theme": 1, "format": 2, "content": 3 };
    var genres = [];
    for (var i = 0; i < data.data.length; i++) {
        var tag = data.data[i];
        var attrs = tag.attributes || {};
        var names = attrs.name || {};
        var title = names.vi || names.en || "";
        if (!title || !tag.id) continue;
        genres.push({
            title: title,
            input: "/manga?includedTags[]=" + tag.id + "&availableTranslatedLanguage[]=vi&hasAvailableChapters=true&contentRating[]=safe&contentRating[]=suggestive&order[followedCount]=desc",
            script: "search.js",
            _group: groupOrder[attrs.group] !== undefined ? groupOrder[attrs.group] : 9
        });
    }

    genres.sort(function (a, b) {
        if (a._group !== b._group) return a._group - b._group;
        return a.title < b.title ? -1 : (a.title > b.title ? 1 : 0);
    });
    for (var j = 0; j < genres.length; j++) delete genres[j]._group;

    if (genres.length === 0) return Response.error("Không đọc được danh sách thể loại từ MangaDex.");
    return Response.success(genres);
}
