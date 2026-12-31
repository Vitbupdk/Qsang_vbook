load('config.js');

function execute(query, page) {
    query = String(query || '').trim();
    if (!query) return Response.success([], '');
    page = String(page || '1');
    if (!/^[1-9]\d*$/.test(page)) return Response.error('Trang tìm kiếm không hợp lệ.');

    var response = fetch(BASE_URL + '/v2/search/posts?q=' + encodeURIComponent(query) + '&page=' + page, {
        headers: {Accept: 'application/json'},
        timeout: 15000
    });
    if (!response || !response.ok) return Response.error('Không tải được tìm kiếm Viblo' + (response ? ' (HTTP ' + response.status + ')' : '') + '.');
    var json;
    try { json = response.json(); } catch (e) { return Response.error('Viblo không trả dữ liệu tìm kiếm hợp lệ.'); }
    // The website expects {data, meta.pagination}; a bare [] is a broken source response.
    if (!json || !Array.isArray(json.data) || !json.meta || !json.meta.pagination) {
        return Response.error('API tìm kiếm Viblo hiện không trả dữ liệu hợp lệ. Bạn có thể mở bài bằng link hoặc đọc từ Tin Mới; vui lòng thử tìm lại sau.');
    }
    var items = [], seen = {};
    for (var i = 0; i < json.data.length; i++) {
        var post = json.data[i];
        if (!post || !post.title || !post.slug || (post.system && post.system !== 'announcement')) continue;
        var path = (post.system === 'announcement' ? '/announcements/' : '/p/') + (post.transliterated ? post.transliterated + '-' : '') + post.slug;
        if (seen[path]) continue;
        seen[path] = true;
        var user = post.user && post.user.data || {};
        var image = post.preview && post.preview.image || user.avatar || '';
        if (image && !/^https?:\/\//i.test(image)) image = 'https://images.viblo.asia/' + image.replace(/^\/+/, '');
        items.push({
            name: String(post.title),
            link: BASE_URL + path,
            cover: image,
            author: user.name || '',
            time: post.published_at || '',
            description: post.teaser || '',
            host: BASE_URL
        });
    }
    var pagination = json.meta.pagination;
    var next = Number(pagination.current_page) === Number(page) && Number(pagination.total_pages) > Number(page) ? String(Number(page) + 1) : '';
    return Response.success(items, next);
}
