load('config.js');

function embedEscape(value) {
    return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function supportedEmbed(url) {
    return /^https?:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com|dailymotion\.com|dai\.ly|streamable\.com|tiktok\.com|twitter\.com|x\.com|instagram\.com|facebook\.com|reddit\.com|threads\.net|threads\.com|spotify\.com|soundcloud\.com)\//i.test(url) || /^https:\/\/s9e\.github\.io\/iframe\/2\//i.test(url);
}

function articleEmbeds(html) {
    var resolved = {};
    // The HTML bridge has no replaceWith; parse each frame before replacing its serialized HTML.
    return String(html).replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, function(markup) {
        var frame = Html.parse(markup).select('iframe').first();
        var src = String(frame.attr('src') || frame.attr('data-src') || frame.attr('data-s9e-mediaembed-src'));
        if (src.indexOf('//') === 0) src = 'https:' + src;
        if (src.indexOf('/embed?') === 0) src = BASE_URL + src;
        var target = src;
        if (/^https:\/\/viblo\.asia\/embed\?/.test(src)) {
            var match = /[?&]url=(.*?)(?:&provider=[^&]*$|$)/.exec(src);
            if (match) {
                target = match[1];
                if (!/^https?:\/\//i.test(target)) {
                    try { target = decodeURIComponent(target); } catch (e) {}
                }
            }
            if (supportedEmbed(target) && !Object.prototype.hasOwnProperty.call(resolved, target)) {
                resolved[target] = '';
                try {
                    var response = fetch(src, {timeout: 8000});
                    if (response && response.ok) {
                        var player = response.html().select('iframe').first();
                        resolved[target] = String(player.attr('src') || player.attr('data-src'));
                    }
                } catch (e) {}
            }
            src = resolved[target] || '';
            if (src.indexOf('//') === 0) src = 'https:' + src;
        }
        if (supportedEmbed(src)) {
            return '<iframe src="' + embedEscape(src) + '" allowfullscreen></iframe>';
        }
        if (/^https?:\/\//i.test(target)) {
            return '<p><a href="' + embedEscape(target) + '">Mở nội dung nhúng</a></p>';
        }
        return '';
    });
}

function execute(url) {
    var response = fetch(normalizeUrl(url));
    if (!response.ok) return Response.error('HTTP ' + response.status);
    var doc = response.html();
    var title = doc.select('.article-content__title').text();
    var body = doc.select('.article-content__body').first();
    if (!title || (!body.text() && !body.select('img, iframe, video').size())) {
        return Response.error('Không tìm thấy nội dung bài viết Viblo.');
    }

    var images = body.select('img[data-full-src]');
    for (var i = 0; i < images.size(); i++) {
        var image = images.get(i);
        image.attr('src', image.attr('data-full-src'));
    }
    body.select('canvas, script, style').remove();

    var tags = [];
    var tagElements = doc.select('.tags a[href^=/tags/]');
    for (var j = 0; j < tagElements.size(); j++) {
        var tag = String(tagElements.get(j).text());
        if (tags.indexOf(tag) === -1) tags.push(tag);
    }

    return Response.success({
        name: title,
        author: doc.select('.post-author__name').text(),
        cover: doc.select('meta[property=og:image]').attr('content'),
        time: doc.select('meta[name=article:published_time]').attr('content'),
        edited_time: doc.select('meta[name=article:modified_time]').attr('content'),
        source_name: 'Viblo',
        tags: tags,
        content: articleEmbeds(body.html()),
        content_format: 'html'
    });
}
