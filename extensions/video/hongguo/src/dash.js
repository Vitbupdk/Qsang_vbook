var HG_DASH_MAX_BYTES = 32 * 1024 * 1024;
// The web player returns separate CENC/fMP4 tracks. Its own worker decrypts/remuxes
// samples before NAL parsing; only clear fMP4 is passed to the native player.
function videoDashPlaylist(video, audio, duration) {
    function fail() { throw new Error('Cấu trúc fMP4 hoặc thời lượng tập chưa đầy đủ.'); }
    function u32(b,p) { if(p<0||p+4>b.length)fail();return b[p]*16777216+(b[p+1]<<16)+(b[p+2]<<8)+b[p+3]; }
    function put(b,p,n) { for(var i=3;i>=0;i--){b[p+i]=n&255;n=Math.floor(n/256);} }
    function tag(b,p) { return String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]); }
    function boxes(b,start,end) {
        var out=[];
        while(start<end){var size=u32(b,start);if(size<8||start+size>end)fail();out.push({start:start,body:start+8,end:start+size,type:tag(b,start+4)});start+=size;}
        return out;
    }
    function find(list,type) { for(var i=0;i<list.length;i++)if(list[i].type===type)return list[i];fail(); }
    function child(b,box,type) { return find(boxes(b,box.body,box.end),type); }
    function join(parts) { var size=0,i;for(i=0;i<parts.length;i++)size+=parts[i].length;var out=new Uint8Array(size),at=0;for(i=0;i<parts.length;i++){out.set(parts[i],at);at+=parts[i].length;}return out; }
    function box(type,parts) { var body=join(parts),out=new Uint8Array(body.length+8);put(out,0,out.length);for(var i=0;i<4;i++)out[i+4]=type.charCodeAt(i);out.set(body,8);return out; }
    function b64(bytes) { var parts=[];for(var i=0;i<bytes.length;i+=8192)parts.push(String.fromCharCode.apply(null,bytes.subarray(i,i+8192)));return btoa(parts.join('')); }
    function inspect(track,newId) {
        var b=track.init,top=boxes(b,0,b.length),moov=find(top,'moov'),trak=child(b,moov,'trak'),tkhd=child(b,trak,'tkhd');
        var idAt=tkhd.body+(b[tkhd.body]===1?20:12),oldId=u32(b,idAt);put(b,idAt,newId);
        var mdia=child(b,trak,'mdia'),mdhd=child(b,mdia,'mdhd'),scale=u32(b,mdhd.body+(b[mdhd.body]===1?20:12));
        if(!scale)fail();
        var stbl=child(b,child(b,mdia,'minf'),'stbl'),stsd=child(b,stbl,'stsd'),entry=boxes(b,stsd.body+8,stsd.end)[0];
        if(!entry||!/^(avc1|hvc1|hev1|mp4a)$/.test(entry.type))fail();
        var mvex=child(b,moov,'mvex'),trex=child(b,mvex,'trex');put(b,trex.body+4,newId);
        var defaultDuration=u32(b,trex.body+12),first=Infinity,last=0,fragments=[];
        track.fragments.forEach(function(fragment){
            var parts=boxes(fragment,0,fragment.length),moof=find(parts,'moof'),traf=child(fragment,moof,'traf'),tfhd=child(fragment,traf,'tfhd'),tfdt=child(fragment,traf,'tfdt');
            if(u32(fragment,tfhd.body+4)!==oldId)fail();put(fragment,tfhd.body+4,newId);
            var flags=u32(fragment,tfhd.body)&0xffffff;
            // SDK remuxed fragments must use a moof-relative base, never a stale file offset.
            if(flags&1)fail();
            var at=tfhd.body+8;if(flags&2)at+=4;
            var sampleDuration=flags&8?u32(fragment,at):defaultDuration;
            var time=fragment[tfdt.body]===1?u32(fragment,tfdt.body+4)*4294967296+u32(fragment,tfdt.body+8):u32(fragment,tfdt.body+4);
            var count=0,elapsed=0;
            boxes(fragment,traf.body,traf.end).forEach(function(run){
                if(/^(senc|saiz|saio)$/.test(run.type))fail();
                if(run.type!=='trun')return;
                var f=u32(fragment,run.body)&0xffffff,n=u32(fragment,run.body+4),p=run.body+8;
                if(f&1)p+=4;if(f&4)p+=4;
                var width=((f&256)?4:0)+((f&512)?4:0)+((f&1024)?4:0)+((f&2048)?4:0);
                if(n>fragment.length||p+n*width>run.end)fail();
                for(var i=0;i<n;i++){var d=f&256?u32(fragment,p):sampleDuration;if(!d)fail();elapsed+=d;p+=width;}
                count+=n;
            });
            if(!count||!isFinite(time))fail();
            first=Math.min(first,time/scale);last=Math.max(last,(time+elapsed)/scale);
            fragments.push({time:time/scale,data:fragment});
        });
        if(first>1||last<duration-1||last>duration+2)fail();
        return {buffer:b,top:top,moov:moov,trak:trak,trex:trex,fragments:fragments};
    }
    if(!(duration>0)||!isFinite(duration))fail();
    var v=inspect(video,1),a=inspect(audio,2),movie=[];
    boxes(v.buffer,v.moov.body,v.moov.end).forEach(function(part){if(part.type!=='mvex'&&part.type!=='pssh')movie.push(v.buffer.subarray(part.start,part.end));});
    movie.push(a.buffer.subarray(a.trak.start,a.trak.end));
    movie.push(box('mvex',[v.buffer.subarray(v.trex.start,v.trex.end),a.buffer.subarray(a.trex.start,a.trex.end)]));
    var ftyp=find(v.top,'ftyp'),init=join([v.buffer.subarray(ftyp.start,ftyp.end),box('moov',movie)]),fragments=v.fragments.concat(a.fragments);
    fragments.sort(function(x,y){return x.time-y.time;});
    fragments.forEach(function(part,i){var moof=find(boxes(part.data,0,part.data.length),'moof'),mfhd=child(part.data,moof,'mfhd');put(part.data,mfhd.body+4,i+1);});
    var media=join(fragments.map(function(f){return f.data;}));
    return '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:'+Math.ceil(duration)+'\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-MAP:URI="data:video/mp4;base64,'+b64(init)+'"\n#EXTINF:'+duration+',\ndata:video/mp4;base64,'+b64(media)+'\n#EXT-X-ENDLIST\n';
}

function videoDashWorker() {
    function fail(message) { window.FQ_DASH_STATE={error:String(message)}; }
    function bytes(encoded) { var s=atob(encoded),out=new Uint8Array(s.length);for(var i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out; }
    function u32(b,p) { return b[p]*16777216+(b[p+1]<<16)+(b[p+2]<<8)+b[p+3]; }
    function tag(b,p) { return String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]); }
    function split(encoded) {
        var b=bytes(encoded),at=0,initEnd=0,moof=-1,fragments=[];
        while(at<b.length) {
            var size=u32(b,at),type=tag(b,at+4);if(size<8||at+size>b.length)throw new Error('fMP4 tải chưa đầy đủ.');
            if(type==='moov')initEnd=at+size;
            if(type==='moof')moof=at;
            if(type==='mdat'&&moof>=0){fragments.push(b.slice(moof,at+size));moof=-1;}
            at+=size;
        }
        if(!initEnd||!fragments.length||moof>=0)throw new Error('Nguồn không có fragment đầy đủ.');
        return {init:b.slice(0,initEnd),fragments:fragments};
    }
    try {
        var require=window.FQ_DASH_REQUIRE,factories=Object.keys(require.m),source='';
        for(var i=0;i<factories.length&&!source;i++) {
            var factory=String(require.m[factories[i]]);if(factory.indexOf('decryptHeader')<0||factory.indexOf('new Blob([atob(')<0)continue;
            var candidates=factory.match(/"[A-Za-z0-9+/=]{10000,}"/g)||[];
            for(var j=0;j<candidates.length;j++){var text=atob(candidates[j].slice(1,-1));if(text.indexOf('onmessage=function')>=0&&text.indexOf('decryptBody')>=0){source=text;break;}}
        }
        if(!source)throw new Error('Chưa tải được worker giải mã của nguồn.');
        var inputs=[split(window.FQ_DASH_VIDEO),split(window.FQ_DASH_AUDIO)],outputs=[{fragments:[]},{fragments:[]}],workers=[],done=0;
        window.FQ_DASH_VIDEO=null;window.FQ_DASH_AUDIO=null;
        inputs.forEach(function(input,index){
            var url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),worker=new Worker(url),cursor=0;
            workers.push(worker);URL.revokeObjectURL(url);
            worker.onerror=function(e){fail(e.message||'Worker giải mã thất bại.');};
            function next() {
                if(cursor<input.fragments.length){var fragment=input.fragments[cursor++];worker.postMessage({method:'decryptBody',id:cursor+1,args:{buf:fragment.buffer,isVideo:index===0,needRemux:true}},[fragment.buffer]);return;}
                worker.terminate();done++;
                if(done===2) {
                    try {
                        var playlist=videoDashPlaylist(outputs[0],outputs[1],window.FQ_DASH_DURATION);
                        window.FQ_DASH_CLEAR='data:application/x-mpegURL,'+encodeURIComponent(encodeURIComponent(playlist)).replace(/%252F/g,'/').replace(/%253D/g,'=');
                        window.FQ_DASH_STATE={length:window.FQ_DASH_CLEAR.length};
                    }catch(e){fail(e.message||e);}
                }
            }
            worker.onmessage=function(e) {
                try {
                    var data=e.data.args.data,res=data.res;
                    if(!res||!res.length)throw new Error('Worker chưa trả fragment đã giải mã.');
                    if(e.data.method==='decryptHeader')outputs[index].init=new Uint8Array(res);
                    else if(e.data.method==='decryptBody')outputs[index].fragments.push(new Uint8Array(res));
                    next();
                }catch(error){worker.terminate();fail(error.message||error);}
            };
            worker.postMessage({method:'updateValue',value:{secretKey:window.FQ_DASH_ACCESS_KEY}});
            worker.postMessage({method:'decryptHeader',id:1,buf:input.init.buffer,isVideo:index===0,needRemux:true},[input.init.buffer]);
        });
        window.FQ_DASH_ACCESS_KEY=null;
    }catch(e){fail(e.message||e);}
}

function hongguoProtectedTrack(sid,vid) {
    var host='https://hongguoduanju.com',page=host+'/player/'+sid+'/'+vid,preference=hongguoQualityPreference(),quality=preference==='Tiết kiệm'?'360':preference==='Cao nhất'?'1080':String(parseInt(preference,10));
    var response=fetch(host+'/api/video/protected/play-info',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':UserAgent.chrome(),Referer:page},body:JSON.stringify({series_id:sid,item_id:vid,definition:quality+'p'}),timeout:20000});
    if(!response.ok)return null;
    var result=JSON.parse(String(response.text())),p=result.play_info,audio=p&&p.audio;
    if(Number((result.base_resp||{}).StatusCode)!==0||!p||!audio)return null;
    if(p.format!=='dash'||p.codec_type!=='h264'||!p.player_access_key||audio.player_access_key!==p.player_access_key)throw new Error('Nguồn DASH chưa hỗ trợ định dạng này.');
    var size=Number(p.size)+Number(audio.size);
    if(!(size>0)||size>HG_DASH_MAX_BYTES)throw new Error('Tập CENC vượt giới hạn 32 MiB; hãy giảm chất lượng phim.');
    function download(stream) {
        if(!/^https:\/\//i.test(String(stream.main_url||'')))throw new Error('URL media không hợp lệ.');
        var r=fetch(stream.main_url,{headers:{Range:'bytes=0-'+HG_DASH_MAX_BYTES,'User-Agent':UserAgent.chrome()},timeout:90000});
        if(!r.ok)throw new Error('Không tải được media DASH (HTTP '+r.status+').');
        var encoded=String(r.base64());if(encoded.length/4*3>HG_DASH_MAX_BYTES+2)throw new Error('Media DASH vượt giới hạn 32 MiB.');return encoded;
    }
    var video=download(p),sound=download(audio);
    if((video.length+sound.length)/4*3>HG_DASH_MAX_BYTES+4)throw new Error('Tổng media DASH vượt giới hạn 32 MiB.');
    var browser=Engine.newBrowser();
    try {
        browser.setUserAgent(UserAgent.chrome());browser.launch(page,15000);
        browser.callJs('var v=document.querySelector("video");if(v)v.muted=true;var btn=document.querySelector(\'button[aria-label="播放短剧"]\');if(btn)btn.click();"ready"',5000);
        browser.html(2000);
        browser.callJs('self.rspackChunkhongguo.push([["fq-native-dash"],{},function(r){window.FQ_DASH_REQUIRE=r;}]);window.FQ_DASH_VIDEO="";window.FQ_DASH_AUDIO="";window.FQ_DASH_STATE={};"ready"',5000);
        var chunk=512*1024,i;
        for(i=0;i<video.length;i+=chunk)browser.callJs('FQ_DASH_VIDEO+='+JSON.stringify(video.substring(i,i+chunk))+';"ready"',10000);
        video=null;
        for(i=0;i<sound.length;i+=chunk)browser.callJs('FQ_DASH_AUDIO+='+JSON.stringify(sound.substring(i,i+chunk))+';"ready"',10000);
        sound=null;
        browser.callJs('window.FQ_DASH_ACCESS_KEY='+JSON.stringify(p.player_access_key)+';window.FQ_DASH_DURATION='+Number(p.duration)+';'+videoDashPlaylist.toString()+'\n('+videoDashWorker.toString()+')();"started"',10000);
        var deadline=Date.now()+90000,state={};
        while(Date.now()<deadline){state=JSON.parse(String(browser.callJs('JSON.stringify(FQ_DASH_STATE)',5000).text()));if(state.error||state.length)break;browser.html(300);}
        if(state.error)throw new Error(state.error);
        if(!(state.length>0)||state.length>HG_DASH_MAX_BYTES*2)throw new Error('Chưa giải mã xong đầy đủ tập phim.');
        var parts=[];
        for(i=0;i<state.length;i+=chunk)parts.push(JSON.parse(String(browser.callJs('JSON.stringify(FQ_DASH_CLEAR.substring('+i+','+(i+chunk)+'))',10000).text())));
        var data=parts.join('');
        if(!/%2523EXT-X-ENDLIST%250A$/.test(data))throw new Error('Playlist DASH chưa đầy đủ.');
        return {type:'native',data:data,mimeType:'application/x-mpegURL',host:host,duration:Number(p.duration)};
    }finally{browser.close();}
}
