load('libs.js');

function execute(url) {
    var response = fetch(url);
    if (response.ok) {
        var doc = response.html();
        var htm = $.Q(doc, '.content').html();
        htm = htm.replace(/^\s*第[\d零一二三四五六七八九十百千萬万兩]+[章节節][\s\S]*?<br\s*\/?>/i, '');

        var chapterEnd = htm.match(/[（(]\s*本章完\s*[）)]\s*(?:<br\s*\/?>\s*)*$/i);
        if (chapterEnd) {
            var promotionStart = -1;
            var separator = /(^|<br\s*\/?>)\s*……\s*<br\s*\/?>/gi;
            var separatorMatch;

            // Use the last standalone "……" before the chapter-end marker.
            while ((separatorMatch = separator.exec(htm)) !== null) {
                if (separatorMatch.index >= chapterEnd.index) break;
                promotionStart = separatorMatch.index;
            }

            if (promotionStart >= 0) {
                var trailingBlock = htm.substring(promotionStart, chapterEnd.index);
                var promotionWords = /求\s*(?:一下|一求)?\s*(?:月票|收藏|推薦票|推荐票)|新[書书]榜|加更|存稿|感[謝谢]盟主|書友\d|祝大家.{0,20}(?:快樂|快乐)|今天.{0,10}(?:字數|字数)/i;

                if (promotionWords.test(trailingBlock)) {
                    htm = htm.substring(0, promotionStart);
                } else {
                    htm = htm.substring(0, chapterEnd.index);
                }
            } else {
                htm = htm.substring(0, chapterEnd.index);
            }
        }

        htm = cleanHtml(htm);
        return Response.success(htm);
    }
    return null;
}
