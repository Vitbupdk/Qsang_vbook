
function qimaoList(input, page) {
    page = page || '1';
    input = String(input || '');
    if (input.indexOf('multi|') === 0) return executeMultiList(input, page);
    if (input.indexOf('author-books|') === 0) {
        try {
            var otherBooks = JSON.parse(input.slice(13));
            return Response.success(otherBooks.filter(function(book) { return !!book.id; }).map(function(book) {
                return { name: book.title || '', link: BASE_URL + '/shuku/' + book.id + '/',
                    cover: book.image_link || '', description: book.sub_title || book.author || '', host: BASE_URL };
            }), '');
        } catch (error) { return Response.error('Dữ liệu tác phẩm cùng tác giả không hợp lệ.'); }
    }
    var request = buildListRequest(input, page);
    if (!request) return Response.error('Tham số danh mục không hợp lệ.');
    var payload;
    try { payload = fetchListData(request); }
    catch (error) { return Response.error(String(error)); }
    var books = payload.books;
    var parts = input.split('|');
    if (parts[0] === 'publish' && parts[1] === 'excellent') {
        if (!Array.isArray(payload.list)) return Response.error('Danh sách giải thưởng không hợp lệ.');
        books = [];
        payload.list.forEach(function(group) { books = books.concat(group.books || []); });
    } else if (parts[0] === 'publish' && parts[1] === 'store') {
        if (!Array.isArray(payload.sections)) return Response.error('Danh sách đề cử không hợp lệ.');
        var section = null;
        payload.sections.forEach(function(item) {
            if (String((item.section_header || {}).module_id) === parts[2]) section = item;
        });
        if (!section) return Response.error('Mục đề cử đã thay đổi. Hãy tải lại danh mục.');
        books = section.books || [];
    }
    if (input.indexOf('honor|original-author-master') === 0) {
        if (!Array.isArray(payload.list)) return Response.error('Danh sách tác giả không hợp lệ.');
        books = payload.list.map(function(item) {
            return {
                id: item.book_id,
                title: item.book_title,
                image_link: item.img,
                author: String(item.author_name || '') + ' · ' + (Number(item.type) === 1 ? '宗师作家' : '大师作家') + ' · ' + String(item.year || '')
            };
        });
    }
    var listType = input.split('|')[5] || '';
    if (listType === 'month' && payload.month_books) books = payload.month_books;
    if (input.indexOf('rank|character_list|') === 0) {
        var characters = listType === 'year' ? payload.year_character_list : payload.character_list;
        if (!Array.isArray(characters)) return Response.error('Bảng nhân vật không hợp lệ.');
        books = mapCharacterBooks(characters);
    }
    if (!Array.isArray(books)) return Response.error('Danh sách truyện Qimao không hợp lệ.');
    var data = mapCatalogBooks(books, parts[0] === 'publish');
    // The leaderboard endpoint returns the complete ranking and ignores page.
    var next = /^(rank|honor)\|/.test(input) ? '' : (data.length ? String(parseInt(page, 10) + 1) : '');
    if (parts[0] === 'publish') {
        var nextPage = String(payload.next_page || '');
        next = (parts[1] === 'quote' || parts[1] === 'scene') && data.length && /^\d+$/.test(nextPage)
            && Number(nextPage) > Number(page) ? nextPage : '';
    }
    if (/^(v5|catalog|classify)\|/.test(input)) {
        var totalValue = payload.meta && payload.meta.total_pages;
        var totalPages = Number(totalValue);
        if ((typeof totalValue === 'string' || typeof totalValue === 'number') && isFinite(totalPages) && totalPages > 0 && Math.floor(totalPages) === totalPages && Number(page) >= totalPages) next = '';
    }
    return Response.success(data, next);
}

function executeMultiList(input, page) {
    try {
        var inputs = JSON.parse(input.slice(6));
        if (!Array.isArray(inputs) || !inputs.length || inputs.some(function(value) {
            return typeof value !== 'string' || !/^(catalog|story)\|/.test(value);
        })) return Response.error('Các mục sàng chọn không hợp lệ.');
        var state = page === '1' ? { next: inputs.map(function() { return '1'; }), seen: [], pages: inputs.map(function() { return []; }) } : JSON.parse(page);
        if (!state || !Array.isArray(state.next) || state.next.length !== inputs.length || !Array.isArray(state.seen) ||
            !Array.isArray(state.pages) || state.pages.length !== inputs.length || state.pages.some(function(value) { return !Array.isArray(value); })) {
            return Response.error('Trang sàng chọn không hợp lệ.');
        }
        var seen = {};
        state.seen.forEach(function(link) { seen['$' + link] = true; });
        var items = [];
        var more = true;
        while (!items.length && more) {
            more = false;
            for (var i = 0; i < inputs.length; i++) {
                if (!state.next[i]) continue;
                var previous = String(state.next[i]);
                var result = qimaoList(inputs[i], previous);
                if (typeof result === 'string') result = JSON.parse(result);
                if (!result || result.code !== 0 || !Array.isArray(result.data)) {
                    return Response.error(result && result.data ? String(result.data) : 'Không tải được các mục sàng chọn.');
                }
                var fingerprint = CryptoJS.MD5(JSON.stringify(result.data.map(function(item) { return item.link; }))).toString();
                if (state.pages[i].indexOf(fingerprint) >= 0) {
                    state.next[i] = '';
                    continue;
                }
                state.pages[i].push(fingerprint);
                result.data.forEach(function(item) {
                    if (!item.link || seen['$' + item.link]) return;
                    seen['$' + item.link] = true;
                    state.seen.push(item.link);
                    items.push(item);
                });
                var next = String(result.data2 || '');
                state.next[i] = next === previous ? '' : next;
                if (state.next[i]) more = true;
            }
        }
        return Response.success(items, more ? JSON.stringify(state) : '');
    } catch (error) { return Response.error('Sàng chọn: ' + String(error)); }
}

function mapCharacterBooks(characters) {
    var books = [];
    characters.forEach(function(item) {
        var bookId = item.id || item.book_id || item.work_id;
        if (!bookId) return;
        var origin = String(item.sub_title || "").replace(/^出自\s*/, "");
        books.push({
            id: bookId,
            title: origin || item.book_name || item.title || item.nickname || "角色榜作品",
            image_link: item.book_cover || item.cover || item.avatar || "",
            author: "角色：" + String(item.nickname || item.character_name || "未知")
                + (item.heat_number ? " · 热度 " + item.heat_number : "")
        });
    });
    return books;
}

function buildListRequest(input, page) {
    var parts = input.split('|');
    var endpoint = '';
    var params;
    var filters = getSourceFilters();

    if (parts[0] === 'classify') {
        if (['1','2'].indexOf(parts[1]) === -1 || ['505','506'].indexOf(parts[2]) === -1) return null;
        var newWords = {'Tất cả':'-99', 'Dưới 200.000 chữ':'1', '200.000–400.000 chữ':'2', 'Trên 400.000 chữ':'3'};
        endpoint = '/api/v1/classify-books?';
        params = {over:'-99', page_id:parts[2], tab:parts[1], need_filters:'0',
            words:parts[2] === '506' ? (newWords[readFilterConfig('CONFIG_NEW_WORDS', 'Tất cả')] || '-99') : filters.words,
            sort:getSharedFilters().sort === 'macdinh' ? '-99' : filters.sort,
            page:page, book_privacy:'1', read_preference:'1', need_supplement:''};
    } else if (parts[0] === 'publish') {
        return getPublishRequest(parts[1], parts[2], page);
    } else if (parts[0] === 'honor') {
        if (['hall-of-fame', 'book-original-award', 'original-author-master'].indexOf(parts[1]) === -1) return null;
        params = {};
        if (parts[1] !== 'original-author-master') params.gender = parts[2] === '2' ? '2' : '1';
        if (parts[1] === 'book-original-award') {
            var year = typeof CONFIG_AWARD_YEAR !== 'undefined' ? String(CONFIG_AWARD_YEAR) : getConfigValue('CONFIG_AWARD_YEAR', '');
            params.year = /^\d{4}$/.test(year) ? year : '';
        }
        return { url: API_BC_HOST + '/api/v1/h5/' + parts[1] + '/list?' + queryString(params) };
    } else if (parts[0] === 'rank') {
        endpoint = '/api/v1/leader-board?';
        params = {
            rank_type: parts[1] || 'rec_list', category_id: parts[3] || '0',
            category_type: parts[4] || '0', tab_type: parts[2] || '1', page: page,
            imei_ip: '2937357107', book_privacy: '1', read_preference: '0'
        };
        if (parts[5]) params.list_type = parts[5];
    } else if (parts[0] === 'story') {
        endpoint = '/api/v1/story/leader-board?';
        params = {
            rank_type: parts[1] || 'story_rec_list', category_id: parts[2] || '0',
            category_type: parts[3] || '0', page_no: page, book_privacy: '1'
        };
    } else if (parts[0] === 'story-store') {
        endpoint = '/api/v1/secondary-story-store?';
        params = { module_id: '90130', page_no: page, book_privacy: '1' };
    } else if (parts[0] === 'catalog') {
        return getCatalogRequest(parts, page);
    } else if (parts[0] === 'v5') {
        params = categoryParams(parts, page);
        params.words = filters.words;
        var v5SortMap = { macdinh: '1', diem: '2', truyenmoi: '4' };
        params.sort = v5SortMap[getSharedFilters().sort];
        params.over = filters.over;
        return getV5CategoryRequest(params);
    } else if (parts[0] === 'tag' || input.indexOf('tag-') === 0) {
        if (parts[0] !== 'tag') parts = input.replace(/^tag-/, 'tag|').replace(/-/g, '|').split('|');
        endpoint = '/api/v4/tag/index?';
        params = {
            gender: parts[1] || '2', tag_id: parts[2] || '',
            words: filters.words, sort: filters.sort, over: filters.over,
            need_filters: '1', page: page, imei_ip: '2937357107',
            book_privacy: '1', read_preference: '0'
        };
    } else {
        var legacy = input.split('-');
        var webChannel = legacy[0] || '0';
        endpoint = '/api/v4/category/get-list?';
        params = {
            gender: webChannel === '0' ? '1' : (webChannel === '1' ? '2' : '0'),
            category_id: legacy[2] && legacy[2] !== 'a' ? legacy[2] : (legacy[1] || '0'),
            category_type: webChannel === '2' ? '2' : '0',
            words: filters.words, sort: filters.sort, over: filters.over, need_filters: '1', page: page,
            need_category: '0', imei_ip: '2937357107', book_privacy: '1', read_preference: '0'
        };
    }
    signParams(params);
    return { url: API_BC_HOST + endpoint + queryString(params) };
}

function getSourceFilters() {
    var filters = getSharedFilters();
    var wordsMap = { full: "-99", duoi50: "1", tren300: "4" };
    var statusMap = { tatca: "-99", full: "-99", dangra: "0", hoanthanh: "1" };
    var sortMap = { macdinh: "0", diem: "2", truyenmoi: "3" };
    return {
        words: wordsMap[filters.words] || "-99",
        over: statusMap[filters.status] || "-99",
        sort: sortMap[filters.sort] || "0"
    };
}

