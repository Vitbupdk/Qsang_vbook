// explore.js — trang kham pha: banner truyen theo doi nhieu nhat (tinh,
// mot request API) + cac hang dong do search.js tai (moi cap nhat, danh
// gia cao) de trang hien ngay, khong cho tung hang tai xong.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

function execute() {
    var filter = "&availableTranslatedLanguage[]=vi&hasAvailableChapters=true&contentRating[]=safe&contentRating[]=suggestive";
    var latestInput = "/manga?order[latestUploadedChapter]=desc" + filter;
    var ratingInput = "/manga?order[rating]=desc" + filter;

    var bannerItems = [];
    var bannerData = mdxGet("/manga?order[followedCount]=desc" + filter + "&includes[]=cover_art&includes[]=author&limit=5");
    if (bannerData && bannerData.data) {
        for (var i = 0; i < bannerData.data.length; i++) {
            var item = mdxItem(bannerData.data[i]);
            if (item.name && item.link) bannerItems.push(item);
        }
    }

    return Response.success([
        {
            id: "banner",
            title: "",
            subtitle: "",
            type: "banner",
            items: bannerItems
        },
        {
            id: "latest",
            title: "Mới cập nhật",
            subtitle: "Truyện vừa có chương mới (bản dịch tiếng Việt)",
            type: "grid",
            script: "search.js",
            input: latestInput,
            more: { type: "list", name: "Danh sách", script: "search.js", input: latestInput }
        },
        {
            id: "ranking",
            title: "Đánh giá cao",
            subtitle: "",
            type: "ranking",
            script: "search.js",
            input: ratingInput,
            more: { type: "list", name: "Danh sách", script: "search.js", input: ratingInput }
        }
    ]);
}
