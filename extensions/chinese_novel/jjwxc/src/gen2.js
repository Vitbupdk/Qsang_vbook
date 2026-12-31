function execute(url) {
    var response = fetch(url);
    if (response.ok) {
        var el = response.json();
        var data = [];
        for (var i = 0;i < el.length; i++) {
            data.push({
              name: el[i].novelname,
              detail: el[i].authorname,
              cover: "https://images.weserv.nl/?url=" + el[i].cover +"&output=jpg&w=300",
              link: "https://www.jjwxc.net/onebook.php?novelid=" +el[i].novelid,
              host: "https://www.jjwxc.net"
          })
        }
        return Response.success(data);
    }
    return Response.error("Không tải được bảng sách mới.");
}
