load("qr_common.js");
load("qr_encoder.js");
function execute(url) {
    var id = /[?&]qrtest=(\d+)/.exec(String(url));
    var p = id && pending(id[1]);
    if (!p) return "";
    return renderQrImage("https://www.jjwxc.net?action=scanCode&jjreader_key=" + p.reader + "&device_key=" + p.device);
}
