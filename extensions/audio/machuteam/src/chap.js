load('config.js');

function execute(url) {
    var data = String(url || "");
    if (data.indexOf("http") !== 0) data = absoluteUrl(data);
    return Response.success([{ title: "Mặc định", data: data }]);
}
