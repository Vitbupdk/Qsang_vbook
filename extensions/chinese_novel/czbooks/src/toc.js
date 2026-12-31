load('libs.js');

function execute(url) {
    var host = 'https://czbooks.net';

    var response = fetch(url);
    if (response.ok) {
        var doc = response.html();

        var data = [];

        var elems = $.QA(doc, '#chapter-list li > a');

        if (!elems.length) return Response.error(url);
        
        elems.forEach(function(e){
            var name = e.text().trim();
            if (name == '錯誤章') return;

            data.push({
                name: name,
                url: e.attr('href').mayBeFillHost(host),
                host: host
            })
        })

        return Response.success(data);
    }
    return null;
}
