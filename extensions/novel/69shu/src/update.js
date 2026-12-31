load('libs.js');
load('config.js');

function execute(url, page) {
    url = BASE_URL + url;
    var response = fetch(url, {
        headers: HEADERS
    });
    if (response.ok) {
        var doc = response.html('gbk');
        var data = [];
        var elems = $.QA(doc, 'div.recentupdate2 > ul > li');
        if (!elems.length) return loadError("truyện mới cập nhật");
        elems.forEach(function(e) {
            var link = $.Q(e, 'a').attr('href'); // ex: /book/88644.htm
            var m, id, cover;

            // ✅ Tách id từ link chi tiết
            if ((m = link.match(/\/(?:book|b)\/(\d+)\.htm/)) && m[1]) {
                id = m[1];
                cover = String.format('{0}/files/article/image/{1}/{2}/{3}s.jpg',
                    CDN_URL,
                    Math.floor(id / 1000),
                    id,
                    id
                );
            }

            data.push({
                name: $.Q(e, 'a').text(),
                link: link,
                cover: cover || '',
                description: $.Q(e, 'a', 1).text(),
                host: BASE_URL
            });
        });
        return Response.success(data, "");
    }
    return loadError("truyện mới cập nhật", response.status);
}
