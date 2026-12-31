load("config.js");

function execute() {
    return Response.success([
        { title: "玄幻魔法 · 连载", input: "/novels/monthvisit_1_2_{{page}}.htm", script: "gen.js" },
        { title: "修真武侠 · 连载", input: "/novels/monthvisit_2_2_{{page}}.htm", script: "gen.js" },
        { title: "言情小说 · 连载", input: "/novels/monthvisit_3_2_{{page}}.htm", script: "gen.js" },
        { title: "历史军事 · 连载", input: "/novels/monthvisit_4_2_{{page}}.htm", script: "gen.js" },
        { title: "游戏竞技 · 连载", input: "/novels/monthvisit_5_2_{{page}}.htm", script: "gen.js" },
        { title: "科幻空间 · 连载", input: "/novels/monthvisit_6_2_{{page}}.htm", script: "gen.js" },
        { title: "悬疑惊悚 · 连载", input: "/novels/monthvisit_7_2_{{page}}.htm", script: "gen.js" },
        { title: "同人小说 · 连载", input: "/novels/monthvisit_8_2_{{page}}.htm", script: "gen.js" },
        { title: "都市小说 · 连载", input: "/novels/monthvisit_9_2_{{page}}.htm", script: "gen.js" },
        { title: "官场职场 · 连载", input: "/novels/monthvisit_10_2_{{page}}.htm", script: "gen.js" },
        { title: "穿越时空 · 连载", input: "/novels/monthvisit_11_2_{{page}}.htm", script: "gen.js" },
        { title: "青春校园 · 连载", input: "/novels/monthvisit_12_2_{{page}}.htm", script: "gen.js" },
        { title: "玄幻魔法 · 全本", input: "/novels/monthvisit_1_1_{{page}}.htm", script: "gen.js" },
        { title: "修真武侠 · 全本", input: "/novels/monthvisit_2_1_{{page}}.htm", script: "gen.js" },
        { title: "言情小说 · 全本", input: "/novels/monthvisit_3_1_{{page}}.htm", script: "gen.js" },
        { title: "历史军事 · 全本", input: "/novels/monthvisit_4_1_{{page}}.htm", script: "gen.js" },
        { title: "游戏竞技 · 全本", input: "/novels/monthvisit_5_1_{{page}}.htm", script: "gen.js" },
        { title: "科幻空间 · 全本", input: "/novels/monthvisit_6_1_{{page}}.htm", script: "gen.js" },
        { title: "悬疑惊悚 · 全本", input: "/novels/monthvisit_7_1_{{page}}.htm", script: "gen.js" },
        { title: "同人小说 · 全本", input: "/novels/monthvisit_8_1_{{page}}.htm", script: "gen.js" },
        { title: "都市小说 · 全本", input: "/novels/monthvisit_9_1_{{page}}.htm", script: "gen.js" },
        { title: "官场职场 · 全本", input: "/novels/monthvisit_10_1_{{page}}.htm", script: "gen.js" },
        { title: "穿越时空 · 全本", input: "/novels/monthvisit_11_1_{{page}}.htm", script: "gen.js" },
        { title: "青春校园 · 全本", input: "/novels/monthvisit_12_1_{{page}}.htm", script: "gen.js" }
    ]);
}
