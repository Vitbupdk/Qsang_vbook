load('config.js');
function execute(input, page) {
    try {
        var path = String(input || '').replace(/^https?:\/\/(?:www\.)?hongguoduanju\.com/, '');
        if (!/^(?:\/category\/(?:real-drama|comic-drama|ai-drama)(?:\/[a-z0-9-]+)?|\/rank\/hot-(?:drama|real-drama|ai-drama|comic-drama))$/.test(path)) {
            throw new Error('Phân loại Hongguo không hợp lệ.');
        }
        var number = Math.max(1, parseInt(page, 10) || 1);
        var response = fetch(BASE_URL + path + (number > 1 ? '?page=' + number : ''));
        if (!response || !response.ok) throw new Error('Không tải được danh sách Hongguo.');
        var doc = response.html(), ranking = path.indexOf('/rank/') === 0;
        var cards = doc.select(ranking ? 'article:has(h2)' : 'a[href^="/detail?series_id="]:has(picture img)');
        var items = [], seen = {};
        for (var i = 0; i < cards.size(); i++) {
            var card = cards.get(i), image = card.select('picture img').first();
            var href = ranking ? card.select('a[href^="/detail?series_id="]').attr('href') : card.attr('href');
            var name = ranking ? card.select('h2').text() : image ? image.attr('alt') : '';
            if (!image || !name || !/series_id=\d+/.test(String(href))) continue;
            var link = normalizeUrl(String(href));
            if (seen[link]) continue;
            seen[link] = true;
            var description = card.select(ranking ? '[class*=metrics-], [class*=categories-]' : '[class*=episode-], [class*=tag-text-]').text();
            var rank = ranking ? String(card.select('[class*=badge-number-]').text()).trim() : '';
            var cover = hongguoCover(image.attr('src'));
            hongguoCacheCard(seriesId(link), String(name), cover, '');
            items.push({name: String(name), link: link, cover: cover,
                description: String(description), tag: rank ? '#' + rank : '', host: BASE_URL});
        }
        if (!items.length) throw new Error('Hongguo chưa trả danh sách phim.');
        var nextHref = String(doc.select('nav a[aria-label="下一页"]').attr('href'));
        var next = /[?&]page=(\d+)/.exec(nextHref);
        return Response.success(items, next && Number(next[1]) > number && nextHref.split('?')[0] === path ? next[1] : '');
    } catch (e) { return Response.error(String(e.message || e)); }
}
