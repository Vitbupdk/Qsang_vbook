function execute() {
    return Response.success([
        { title: "Mới cập nhật", input: "/phim-moi", script: "gen.js" },
        { title: "Mới ra phần", input: "/phim-moi-ra-phan", script: "gen.js" },
        { title: "Đã hoàn thành", input: "/phim-hoan-thanh", script: "gen.js" },
        { title: "Phim bộ / phần", input: "/phim-phan", script: "gen.js" },
        { title: "Phim lẻ", input: "/phim-le", script: "gen.js" },
        { title: "Tu Tiên", input: "/tu-tien", script: "gen.js" },
        { title: "Phim AI", input: "/phim-ai", script: "gen.js" }
    ]);
}
