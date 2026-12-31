load('libs.js');

function execute(url) {
    var host = 'https://czbooks.net';

    var response = fetch(url);
    if (response.ok) {
        var doc = response.html();
        var authorElement = $.Q(doc, '.novel-detail .author > a');
        var author = authorElement.text().trim();
        var detailParts = [];
        var status = '';
        var genres = [];
        var genreInputs = {};

        function toListInput(href) {
            href = (href || '').trim();
            href = href.replace(/^https?:\/\/[^/]+/i, '');
            href = href.replace(/^\/\/[^/]+/i, '');
            if (href && !href.startsWith('/')) href = '/' + href;
            return href.replace(/\/+$/, '') + '/{0}';
        }

        function addGenre(element) {
            var title = element.text().trim();
            var input = toListInput(element.attr('href'));
            if (!title || !input || genreInputs[input]) return;

            genreInputs[input] = true;
            genres.push({
                title: title,
                input: input,
                script: 'gen.js'
            });
        }

        $.QA(doc, '.novel-detail .state tr').forEach(function(row) {
            var cells = $.QA(row, 'td');
            if (cells.length < 2) return;

            var label = cells[0].text().replace(/\s+/g, '').trim();
            var value = cells[1].text().replace(/\s+/g, ' ').trim();
            if (!label || !value) return;

            if (label == '連載狀態') status = value;
            detailParts.push(label + '：' + value);
        });

        $.QA(doc, '.novel-detail .state a[href], ul.hashtag li.item a[href]').forEach(addGenre);

        var suggests = [];
        var authorInput = toListInput(authorElement.attr('href'));
        if (author && authorInput) {
            suggests.push({
                title: 'Cùng tác giả: ' + author,
                input: authorInput,
                script: 'gen.js'
            });
        }

        var coverElement = doc.select('.thumbnail').first().select('img').first();
        var cover = coverElement.attr('src') || coverElement.attr('data-src') || coverElement.attr('data-cfsrc') || '/images/default_no_thumbnail.jpg';

        return Response.success({
            name: $.Q(doc, '.novel-detail .title').text().replace('《', '').replace('》', ''),
            cover: cover.mayBeFillHost(host),
            author: author,
            description: $.Q(doc, '.novel-detail .description').html(),
            detail: ['作者：' + author].concat(detailParts).join('<br>'),
            ongoing: !/(?:已完結|完結|完本|已完成)/i.test(status),
            genres: genres,
            suggests: suggests,
            host: host
        })
    }
    return null;
}
