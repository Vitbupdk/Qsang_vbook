load('libs.js');
load('config.js');

function execute(url, page) {
    page = page || '1';
    var path = (url + "").replace("{{page}}", page);
    path = String.format(path, page);
    var fullUrl = /^https?:\/\//i.test(path) ? path : BASE_URL + path;
    var response = fetch(fullUrl, {
        headers: HEADERS
    });
    if (response.ok) {
        var doc = response.html('gbk');
        var data = [];
        var elems = $.QA(doc, '#article_list_content li');
        if (!elems.length) return loadError("danh sách truyện");
        elems.forEach(function (e) {
            var link = $.Q(e, 'h3 > a').attr('href');
            var cover = $.Q(e, 'img').attr('data-src');
            var m, id;

            if (!cover && (m = link.match(/\/(?:book|b)\/(\d+)\.htm/)) && m[1]) {
                id = m[1];
                cover = String.format('{0}/files/article/image/{1}/{2}/{3}s.jpg',
                    CDN_URL,
                    Math.floor(id / 1000),
                    id,
                    id
                );
            }

            var author = $.Q(e, '.labelbox label', 0).text().trim();
            var last = $.Q(e, '.zxzj p').text().replace("最近章节", "").trim();
            var description = author;
            if (last) description += (description ? " · " : "") + last;
            data.push({
                name: $.Q(e, '.newnav h3 > a:not([class])').text().trim(),
                link: link,
                cover: cover || '',
                description: description,
                host: BASE_URL
            });
        });
        var paged = (url + "").indexOf("{{page}}") >= 0 || (url + "").indexOf("{0}") >= 0;
        var next = paged && data.length ? String(parseInt(page, 10) + 1) : "";
        return Response.success(data, next);
    }
    return loadError("danh sách truyện", response.status);
}
