function execute() {
    return Response.success([
        {title:"Xu hướng",input:"https://www.lofter.com/trend?act=qbview_20130930_01",script:"discover.js"},
        {title:"Chủ đề nổi bật",input:"https://www.lofter.com/activity?act=qbview_20130930_03",script:"discover.js"},
        {title:"Thẻ đề xuất",input:"https://www.lofter.com/recommendTag?act=qbview_20130930_02",script:"explore.js",type:"explore"},
        {title:"Thời gian viết tay",input:"https://www.lofter.com/tag/%E6%89%8B%E5%86%99%E6%97%B6%E5%85%89",script:"discover.js"},
        {title:"Tuyển tập truyện gốc",input:"#原创小说",script:"explore.js",type:"explore"},
        {title:"Tuyển tập trinh thám",input:"#悬疑",script:"explore.js",type:"explore"},
        {title:"Tuyển tập ngôn tình",input:"#言情",script:"explore.js",type:"explore"},
        {title:"Tuyển tập truyện ngắn",input:"#短篇小说",script:"explore.js",type:"explore"}
    ]);
}
