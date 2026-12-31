function execute() {
    return Response.success([
        {title: '推荐', input: 'recommend', script: 'catalog.js'},
        {title: '综合推荐榜', input: 'all|ranklist_hot_sc', script: 'catalog.js'},
        {title: '真人新剧榜', input: 'playlet|ranklist_new_rank_sc', script: 'catalog.js'},
        {title: '漫剧新剧榜', input: 'comic_series_rank|comic_series_new_rank', script: 'catalog.js'},
        {title: 'AI新剧榜', input: 'ai_playlet|ai_playlet_new_rank', script: 'catalog.js'},
        {title: '真人推荐榜', input: 'playlet|human_hot_sc', script: 'catalog.js'},
        {title: '真人热播榜', input: 'playlet|ranklist_hot_play_sc', script: 'catalog.js'},
        {title: '真人热搜榜', input: 'playlet|ranklist_hot_search_sc', script: 'catalog.js'},
        {title: '真人必看榜', input: 'playlet|ranklist_must_watch', script: 'catalog.js'},
        {title: '真人收藏榜', input: 'playlet|ranklist_followed', script: 'catalog.js'},
        {title: '漫剧热播榜', input: 'comic_series_rank|comic_series_hot_play', script: 'catalog.js'},
        {title: 'AI热播榜', input: 'ai_playlet|ai_playlet_hot_play', script: 'catalog.js'},
        {title: '短剧', input: '503|2130', script: 'gen.js'},
        {title: '漫剧', input: '550|2150', script: 'gen.js'},
        {title: '真人剧', input: '/category/real-drama', script: 'browse.js'},
        {title: '动漫', input: '/category/comic-drama', script: 'browse.js'},
        {title: 'AI剧', input: '/category/ai-drama', script: 'browse.js'},
        {title: '红果短剧榜', input: '/rank/hot-drama', script: 'browse.js'},
        {title: '真人剧榜', input: '/rank/hot-real-drama', script: 'browse.js'},
        {title: 'AI剧榜', input: '/rank/hot-ai-drama', script: 'browse.js'},
        {title: '漫剧榜', input: '/rank/hot-comic-drama', script: 'browse.js'}
    ]);
}
