load('sign.js');
load('config.js');
load('crypto.js');
load('comment_sign.js');
load('playback_v5.js');
load('playback_api.js');
load('discovery.js');

function execute(input, page) {
    try {
        return hongguoDiscovery(JSON.parse(input), page);
    } catch (e) { return Response.error(String(e.message || e)); }
}
