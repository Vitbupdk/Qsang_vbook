function execute(url, page) {
    if (url === "jjwxc_note") {
        return Response.error(
            "Chọn Đăng nhập QR và quét bằng ứng dụng JJWXC, hoặc nhập token thủ công trong cấu hình.\n" +
            "Không chia sẻ token."
        );
    }

    var response = fetch(url);
    if (response.ok) {
        var doc = response.html('gbk');
        var data = [];
        var ele1 = doc.select('table[width="984"] tbody').get(2);
        ele1.select("tr").first().remove();
        ele1.select("tr").forEach(function (e) {
            var name = e.select("td").get(2).select("a").text();
            var link = e.select("td").get(2).select("a").attr("href");
            data.push({
                name: name,
                link: "http://www.jjwxc.net/" + link,
                description: e.select("td").get(1).text(),
                host: "http://www.jjwxc.net/"
            })
        });
        return Response.success(data)
    }
    return null;
}
