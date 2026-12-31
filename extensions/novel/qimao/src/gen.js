load('config.js');
function execute(url, page) {
    if (url === 'qimao_note') {
        return Response.error(
            'Trải nghiệm tốt nhất trên vbook bản mới\n' +
            'Mở tìm kiếm của nguồn, dùng nút Lọc và bấm Áp dụng\n'
        );
    }
    if (!page) page = '1';
    var response = fetch('https://www.qimao.com/qimaoapi/api/classify/book-list?channel=' + url + '&category1=a&category2=a&words=a&update_time=a&is_vip=a&is_over=a&order=update_time&page=' + page)
    if (response.ok) {
        var json = response.json();
        var blist = json.data.book_list
        var next = parseInt(page) + 1
        var data = [];
        blist.forEach(function(item) {
            data.push({
                name: item.title,
                link: item.read_url,
                cover: item.image_link,
                description: item.author,
                host: BASE_URL
            })
        });
        return Response.success(data, next.toString())
    }
}
