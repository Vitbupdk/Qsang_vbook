function readPostContent(book) {
        var data=fetchBook(book,0,false);
        if (!data.posts || !data.posts.length) throw new Error("LOFTER 未提供正文，请检查登录状态和阅读权限。");
        var post=postOf(data.posts[0]);
        if (!readablePost(post)) throw new Error("仅支持 LOFTER 文字帖和图片帖。");
        var content=cleanContent(post.content);
        var photos=attachedImages(post.photoLinks);
        if (!content.text.trim() && !(Number(post.type) === 2 && (photos || /<img\b/i.test(content.html)))) throw new Error("未取得可阅读的正文，请在 VBook 内打开 LOFTER 原站登录并检查阅读权限。");
        var html=content.html+photos;
        if (post.needPay === true) html="<p><b>[试读 / VIP]</b> LOFTER 尚未授予完整阅读权限。</p>"+html;
        var returns=post.returnContent || [];
        for (var i=0;i<returns.length;i++) {
            var extra=returns[i], cleaned=cleanContent(extra.content), images=attachedImages(extra.images);
            // Some responses already include the granted return in the main body.
            if (plain(cleaned.text) && plain(content.text).indexOf(plain(cleaned.text)) >= 0) {
                html+=images;
                continue;
            }
            if (cleaned.text.trim() || images) html+="<hr><p><b>"+esc(extra.planTypeName || "已获得的回礼")+"</b></p>"+cleaned.html+images;
        }
        try {
            var gifts=api("/v1.1/trade/gift/post/newSupportInfo?postId="+book.id+"&blogId="+book.blog+"&openFansVipPlan=0&vipFans=0");
            var granted=gifts.gainReturnGifts || [], available=gifts.returnGifts || [], owned={};
            for (var g=0;g<granted.length;g++) {
                var gift=granted[g]; owned[String(gift.id)]=true;
                if (returns.length) continue;
                var giftData=api("/v1.1/trade/gift/myReturnGift?id="+encodeURIComponent(gift.id)+"&postId="+book.id+"&blogId="+book.blog);
                var plan=giftData.plan;
                if (!plan || (!plan.content && !attachedImages(plan.images))) { html+="<p>[回礼] LOFTER 未向当前会话提供回礼内容。</p>"; continue; }
                html+="<hr><p><b>"+esc(plan.title || (plan.planType && plan.planType.name) || "回礼")+"</b></p>"+cleanContent(plan.content).html+attachedImages(plan.images);
            }
            for (var a=0;a<available.length;a++) {
                var locked=available[a];
                if (!owned[String(locked.id)] && !returns.length) html+="<p><b>[回礼未解锁] "+esc((locked.planType && locked.planType.name) || locked.title || "补充内容")+"</b><br>请在 VBook 内打开 LOFTER 原站，使用有阅读权限的账号登录。"+esc(locked.defaultPromotion || locked.promotion || "")+"</p>";
            }
        } catch (giftError) {
            html+="<p>[回礼] 无法检查补充内容，请在 LOFTER 查看或重新加载。</p>";
        }
        return {post:post,html:html};
}
