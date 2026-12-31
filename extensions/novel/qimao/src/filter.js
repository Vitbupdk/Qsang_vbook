load('filter_data.js');

function execute() {
    var groups = [
        {
            key: 'mode', title: '模式', mode: 'single', default: 'search',
            options: [
                { title: '关键词搜索', value: 'search' },
                { title: '按条件筛选', value: 'browse' }
            ]
        },
        {
            key: 'channel', title: '筛选 · 频道', mode: 'single', default: '1',
            options: [
                { title: '男频', value: '1' }, { title: '女频', value: '2' },
                { title: '出版', value: '3' }, { title: '短篇', value: '4' }
            ]
        },
        {
            key: 'words', title: '字数', mode: 'single', default: 'full',
            options: [
                { title: '全部', value: 'full' },
                { title: '50万字以下', value: 'duoi50' },
                { title: '50万–100万字（仅筛选）', value: '50_100' },
                { title: '100万–300万字（仅筛选）', value: '100_300' },
                { title: '300万字以上', value: 'tren300' }
            ]
        },
        {
            key: 'status', title: '状态', mode: 'single', default: 'tatca',
            options: [
                { title: '全部', value: 'tatca' },
                { title: '连载中', value: 'dangra' },
                { title: '已完结', value: 'hoanthanh' }
            ]
        },
        {
            key: 'sort', title: '排序', mode: 'single', default: 'macdinh',
            options: [
                { title: '默认', value: 'macdinh' },
                { title: '评分最高', value: 'diem' },
                { title: '最近更新（仅筛选）', value: 'capnhat' },
                { title: '最新上架', value: 'truyenmoi' }
            ]
        }
    ];
    groups = groups.concat(QIMAO_NATIVE_GENRES);
    return Response.success(groups);
}
