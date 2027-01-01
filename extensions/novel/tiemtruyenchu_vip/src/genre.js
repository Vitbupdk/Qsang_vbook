// genre.js — 17 the loai live Tiem Truyen Chu (da xac minh API 2027-01-02: 29.988/30.012 truyen)
function execute() {
    return Response.success([
        { title: "Huyền huyễn", input: "stories?cat=huyen-huyen", script: "gen.js" },
        { title: "Hiện đại", input: "stories?cat=hien-dai", script: "gen.js" },
        { title: "Đô thị", input: "stories?cat=do-thi", script: "gen.js" },
        { title: "Cổ đại", input: "stories?cat=co-dai", script: "gen.js" },
        { title: "Đồng nhân", input: "stories?cat=dong-nhan", script: "gen.js" },
        { title: "Tiên hiệp", input: "stories?cat=tien-hiep", script: "gen.js" },
        { title: "Khoa huyễn", input: "stories?cat=khoa-huyen", script: "gen.js" },
        { title: "Võng du", input: "stories?cat=vong-du", script: "gen.js" },
        { title: "Huyền nghi", input: "stories?cat=huyen-nghi", script: "gen.js" },
        { title: "Tây huyễn", input: "stories?cat=tay-huyen", script: "gen.js" },
        { title: "Dã sử", input: "stories?cat=da-su", script: "gen.js" },
        { title: "Linh dị", input: "stories?cat=linh-di", script: "gen.js" },
        { title: "Light novel", input: "stories?cat=light-novel", script: "gen.js" },
        { title: "Võ hiệp", input: "stories?cat=vo-hiep", script: "gen.js" },
        { title: "Tận thế", input: "stories?cat=tan-the", script: "gen.js" },
        { title: "Cạnh kỹ", input: "stories?cat=canh-ky", script: "gen.js" },
        { title: "Kiếm hiệp", input: "stories?cat=kiem-hiep", script: "gen.js" }
    ]);
}
