load('quality.js');
function execute(url) {
    try {
        // Keep this entry point standalone; resolve media only when track.js runs.
        var match = /^(?:https?:\/\/(?:www\.)?hongguoduanju\.com)?\/player\/(\d+)\/(\d+|v1_[A-Za-z0-9_-]{8,128})\/?(?:[?#].*)?$/.exec(String(url || ''));
        if (!match) return Response.error('Liên kết tập Hongguo không hợp lệ.');
        var trackUrl = 'https://hongguoduanju.com/player/' + match[1] + '/' + match[2];
        var tracks = [{title:'Ưu tiên theo cài đặt',data:trackUrl}];
        ['max','1080p','720p','540p','480p','360p','small'].forEach(function(quality) {
            tracks.push({title:quality === 'max' ? 'Ưu tiên cao nhất' : quality === 'small' ? 'Tiết kiệm dung lượng' : 'Ưu tiên ' + quality,
                data:trackUrl + '?quality=' + quality});
        });
        if (match[2].indexOf('v1_') === 0) {
            tracks.push({title:'MP4 web · 360p nếu có',data:trackUrl + '?public_mp4=1'});
        }
        return Response.success(tracks);
    } catch (e) { return Response.error(String(e.message || e)); }
}
