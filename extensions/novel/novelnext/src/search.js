load('config.js');
function execute(key, page) {
    return novelList("/search?keyword=" + encodeURIComponent(key), page);
}
