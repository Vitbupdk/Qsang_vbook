load('sign.js');
load('config.js');
load('series_metadata.js');

function execute(id) {
    try {
        if (!/^\d{1,30}$/.test(String(id || ''))) return Response.error('ID phim Hongguo không hợp lệ.');
        return Response.success(hongguoSeriesSeasons(String(id), true).filter(function(season) {
            return season.id !== String(id);
        }).map(function(season) { return season.item; }), '');
    } catch (e) { return Response.error(String(e.message || e)); }
}
