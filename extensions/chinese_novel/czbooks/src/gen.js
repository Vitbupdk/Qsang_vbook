load('libs.js');

function execute(url, page) {
    var host = 'https://czbooks.net';
    var pageNumber = page || '1';
    var pagePath = pageNumber == '1' ? '' : '/' + pageNumber;
    var url = host + String.format(url.replace('/{0}', '{0}'), pagePath);

    var response = fetch(url);
    if (response.ok) {
        var doc = response.html();
        var data = [];

        var elems = $.QA(doc, 'ul.novel-list li.novel-item-wrapper .novel-item');
        if (!elems.length) return Response.error(url);

        elems.forEach(function(e) {
            var book = $.Q(e, '.novel-item-cover-wrapper > a');
            var newest = $.Q(e, '.novel-item-newest-chapter').text().replace('最新:', '').trim();
            var author = $.Q(e, '.novel-item-author').text().replace('作者:', '').trim();
            var date = $.Q(e, '.novel-item-date').text().trim();
            var image = e.select('.novel-item-thumbnail').first().select('img').first();
            var cover = image.attr('src') || image.attr('data-src') || image.attr('data-cfsrc');

            data.push({
                name: $.Q(e, '.novel-item-title').text().trim(),
                link: book.attr('href').mayBeFillHost(host),
                cover: cover.mayBeFillHost(host),
                description: [author, newest, date].filter(function(x) { return x; }).join(' - '),
                host: host
            })
        })

        var next = $.Q(doc, '.nav.paginate li.active + li a').attr('href').split('/').pop();
        if (next) {
            return Response.success(data, next);
        }

        return Response.success(data);
    }
    return null;
}
