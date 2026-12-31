// SPDX-License-Identifier: GPL-3.0-only
// Current V5 profile/environment adapted from PhoenixReadApi (MIT, LanZhan 2026).
// See PHOENIXREADAPI-LICENSE.txt.
// Anonymous registration and V5 playback adapted from hongguo-drama/src/native/
// playback-device.js and app-source.js. No account/privilege mutation or stored identity.
function HV_uuid() {
    var b=HG_rnd(16);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;var h=HG_hx(b);return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
function HV_json(response,stage) {
    if(!response||!response.ok)throw new Error(stage+' (HTTP '+(response?response.status:'?')+').');
    var text=String(response.text());if(!text)throw new Error(stage+': dữ liệu trống.');
    var json=JSON.parse(text.replace(/("(?:device_id|install_id|vid|video_id|group_id)"\s*:\s*)(\d{16,})(?=\s*[,}])/g,'$1"$2"'));
    ['code','Code','error_code'].forEach(function(key){if(json[key]!==undefined&&Number(json[key])!==0){var error=new Error(stage+': mã '+json[key]+'.');error.hgTerminal=true;throw error;}});
    return json;
}
function HV_register() {
    var now=Date.now(),cdid=HV_uuid(),header={display_name:'红果免费短剧',update_version_code:73932,manifest_version_code:73932,app_version_minor:'7.3.9.32',aid:8662,channel:'update_64',package:'com.phoenix.read',app_version:'7.3.9.32',version_code:73932,sdk_version:'3.7.0-rc.34-fanqie-xiaoshuo',sdk_target_version:29,git_hash:'3a88f4e',os:'Android',os_version:'17',os_api:37,device_model:'WKL-AN20',device_brand:'HONOR',device_manufacturer:'HONOR',cpu_abi:'arm64-v8a',release_build:'b5e187f',density_dpi:360,display_density:'mdpi',resolution:'1320x2868',language:'zh',timezone:8,access:'wifi',not_request_sender:0,carrier:'CHINA MOBILE',mcc_mnc:'46000',rom:'eng.root.20231116.160340',rom_version:'CP2A.260605.012',cdid:cdid,sig_hash:'56a962410c494bbaf0b58dba20cae56f',openudid:HG_hx(HG_rnd(8)),clientudid:HV_uuid(),ipv6_list:[],region:'CN',tz_name:'Asia/Shanghai',tz_offset:28800,sim_region:'cn',sim_serial_number:[],oaid_may_support:false,req_id:HV_uuid(),device_platform:'android',custom:{account_region_src:'fallback',account_region:'cn',host_bit:64,dragon_device_type:'phone'},pre_installed_channel:'',apk_first_install_time:now,is_system_app:0,sdk_flavor:'china',guest_mode:0};
    var compressed=HV_gzip(HG_u8(JSON.stringify({magic_tag:'ss_app_log',header:header,_gen_time:now}))),random=HG_rnd(32);
    var salt=HG_h2b('4dd4c2e6b83162090e52b3c7a6733ba41cb2462b829ab58a196b39db57177524f49baf7f08e8d68d26a72e37c1a95a2f1f05a51892aef2949732b62a38aadd58');
    function sha512(b){return HG_bytes(CryptoJS.SHA512(HG_words(b)));}
    var derived=sha512(HG_cat(sha512(random),salt)),data=HG_cat(HG_h2b('746305100000'),random,HG_aesE(HG_cat(sha512(compressed),compressed),HG_copy(derived,0,16),HG_copy(derived,16,32)));
    var json=HV_json(fetch('https://log5-applog-lf.fqnovel.com/service/2/device_register/?tt_data=a&cronet_version=8d40f833_2026-03-03&ttnet_version=4.2.243.31-douyin&use_store_region_cookie=1',{
        method:'POST',timeout:10000,body:Blob.fromBase64(HG_b64(data),'application/octet-stream'),headers:{'User-Agent':'com.phoenix.read/73932 (Linux; U; Android 17; zh_CN; WKL-AN20; Build/CP2A.260605.012)',Accept:'application/json','Content-Type':'application/octet-stream;tt-data=a','log-encode-type':'gzip','x-ss-dp':'8662','x-ss-req-ticket':String(now),'x-vc-bdturing-sdk-version':'4.0.3.cn',lc:'101','sdk-version':'2','passport-sdk-version':'5051452','x-neptune':'-8|50:51:59:30:40:47:49:39','x-ss-stub':HG_hx(HG_md5(data)).toUpperCase()}
    }),'Đăng ký thiết bị khách Hongguo');
    var device=String(json.device_id_str||json.device_id||''),iid=String(json.install_id_str||json.install_id||'');
    if(!/^[1-9]\d{0,29}$/.test(device)||!/^[1-9]\d{0,29}$/.test(iid))throw new Error('Hongguo chưa cấp định danh thiết bị khách hợp lệ.');
    return {device_id:device,iid:iid,cdid:cdid};
}
function HG_sign551(url,options){
    options=options||{};var ts=options.timestamp===undefined?Math.floor(Date.now()/1000):options.timestamp,query=HG_qs(url),aid=Number(HG_qp(url,'aid')||1967),stub=HG_hdr(options.headers||{},'x-ss-stub'),nonce=options.argusRandom===undefined?(HG_r32(HG_rnd(4))&0x7fffffff):options.argusRandom;
    var body=stub?HG_h2b(stub):new Uint8Array(16),sub15=HG_cat(HG_pbv(1,1),HG_pbv(2,1),HG_pbv(3,1),HG_pbv(7,0xc792eccc)),sub23=HG_cat(HG_pbb(1,'NX551J'),HG_pbv(2,8196),HG_pbv(4,0x80e0d800));
    var bean=HG_cat(HG_pbv(1,1077940818),HG_pbv(2,2),HG_pbv(3,nonce),HG_pbb(4,String(aid)),HG_pbb(5,HG_qp(url,'device_id')||''),HG_pbb(6,String(HG_LID)),HG_pbb(7,HG_qp(url,'version_name')||''),HG_pbb(8,'v04.04.05-ov-android'),HG_pbv(9,134744640),HG_pbb(10,new Uint8Array(8)),HG_pbv(11,0),HG_pbv(12,ts*2),HG_pbb(13,HG_copy(HG_sm3(body),0,6)),HG_pbb(14,HG_copy(HG_sm3(query?HG_u8(query):new Uint8Array(16)),0,6)),HG_pbb(15,sub15),HG_pbb(16,''),HG_pbb(20,'none'),HG_pbv(21,738),HG_pbb(23,sub23),HG_pbv(25,2));
    var padded=HG_pad(bean),keys=HG_srk(HG_h2b('fc78e0a9657a0c748ce51559903ccf03510e51d3cff232d71343e88a321c5304')),blocks=[];
    for(var p=0;p<padded.length;p+=16)blocks.push(HG_sEnc(HG_copy(padded,p,p+16),keys));
    var magic=HG_h2b('f2f7fcfff2f7fcff'),un=HG_cat(magic,HG_cat.apply(null,blocks),HG_h2b('eafb2cfe8568519154'));
    for(var i=8;i<un.length;i++)un[i]^=magic[i%8];
    var framed=HG_cat(HG_rev(un),HG_u8('ao')),argus=HG_b64(HG_cat(HG_h2b('f281'),HG_aesE(framed,HG_h2b('d31e3718288a1027baab59f146a09a9c'),HG_h2b('ea180a0336ed352fcd24e4d50018ae54'))));
    var random=options.ladonRandom?new Uint8Array(options.ladonRandom):HG_rnd(4),ladonData=HG_pad(HG_u8(ts+'-'+HG_LID+'-'+aid)),ladonKeys=HG_lrk(random,aid),ladonBlocks=[];
    for(var j=0;j<ladonData.length;j+=16)ladonBlocks.push(HG_lEnc(HG_copy(ladonData,j,j+16),ladonKeys));
    var result={'X-Argus':argus,'X-Ladon':HG_b64(HG_cat(random,HG_cat.apply(null,ladonBlocks))),'X-Khronos':String(ts),'x-ss-req-ticket':String(ts*1000)};return result;
}

function HV_model(payload,episode) {
    var data=payload.data||{},rows=data['1004']||data['1']||data.video_model_data||data,entry=data.video_model?data:rows[episode];
    if (!entry) {
        var error = new Error('API V5 chưa trả đúng tập yêu cầu.');
        // A model for another episode is a mismatch. An empty payload can still recover on another route.
        if (Object.keys(rows).some(function(id) { return rows[id] && rows[id].video_model; })) error.hgTerminal = true;
        throw error;
    }
    var model=typeof entry.video_model==='string'?JSON.parse(entry.video_model):entry.video_model;
    [entry,model||{}].forEach(function(object){
        ['code','Code','error_code'].forEach(function(key){if(object[key]!==undefined&&Number(object[key])!==0){var error=new Error('API V5 từ chối nguồn phát: '+key+'='+object[key]+'.');error.hgTerminal=true;throw error;}});
        if(object.is_trial_video!==undefined&&object.is_trial_video!==false){var error=new Error('API V5 chỉ cung cấp bản xem thử hoặc trạng thái chưa xác định.');error.hgTerminal=true;throw error;}
    });
    if(!model||(!model.video_list&&!model.fallback_api)||(model.video_list&&typeof model.video_list!=='object'))throw new Error('API V5 chưa trả danh sách nguồn phát.');
    if(!model.video_list)model.video_list=[];
    if(!Array.isArray(model.video_list))model.video_list=Object.keys(model.video_list).map(function(key){return model.video_list[key];});
    model.hg_v5=true;return model;
}
// v2 protocol reference: openhongguo/ichiwa-hongguo (Apache-2.0); see OPENHONGGUO-NOTICE.txt.
function HV_spade(value) {
    var binary=decodeBase64(String(value||'').trim().replace(/-/g,'+').replace(/_/g,'/'));if(binary.length<4)return '';
    var marker=binary.charCodeAt(0)^binary.charCodeAt(1)^binary.charCodeAt(2),tagLength=marker-48,n=binary.length-marker+47;
    if(tagLength<1||tagLength>binary.length-2||n<33||n>binary.length-1)return '';
    var tail=binary.length-tagLength,tag='',mask=binary.charCodeAt(tail-2)^binary.charCodeAt(tail-1),bytes=[],i;
    for(i=tail;i<binary.length;i++)tag+=String.fromCharCode(binary.charCodeAt(i)^mask);
    var v2=/^(?:app|web)_v2/.test(tag);
    for(i=0;i<n;i++)bytes.push(binary.charCodeAt(i+1));
    if(v2)for(i=0;i+1<n;i+=2){var swap=bytes[i];bytes[i]=bytes[i+1];bytes[i+1]=swap;}
    // Preserve the current b=246 variant, then try legacy v1; v2 uses b=250.
    var variants=v2?[250]:[246,250];
    for(var attempt=0;attempt<variants.length;attempt++){
        var a=85,b=variants[attempt],decoded='';
        for(i=0;i<n;i++){
            var v=bytes[i],bits=0,j=i;while(j){bits+=j&1;j>>>=1;}
            decoded+=String.fromCharCode(((v^(i%2?a:b))-(v2?a:0)-21-bits)&255);
            if(i%2)a=v;else b=v;
        }
        var versionLength=parseInt(decoded.charAt(0),16),key='';
        if(versionLength>0&&versionLength<n)key=decoded.substring(1,n-versionLength);
        else if(!v2&&decoded.charAt(0)==='0'&&n===33)key=decoded.substring(1);
        if(/^[0-9a-f]{32}$/i.test(key))return key;
    }
    return '';
}
// The single-model reading API still returns full CENC renditions when V5 is empty.
// Mirrors follow hongguoTV/PhoenixReadApi; keep the same episode on every attempt.
function hongguoAppModel(episode) {
    var hosts = ['sinfonlinec', 'sinfonlineb', 'sinfonlinea'], lastError;
    for (var i = 0; i < hosts.length; i++) {
        try {
            var json = request('/bookapi/video_tab/video_model/v:version/', {
                video_id: episode, video_id_type: 0, video_platform: 3, need_all_video_definition: true
            }, 5000, 'https://api5-normal-' + hosts[i] + '.fqnovel.com/reading');
            var data = json.data || {}, model = data.video_model;
            if (typeof model === 'string') model = JSON.parse(model);
            [data, model || {}].forEach(function(value) {
                ['code', 'Code', 'error_code'].forEach(function(key) {
                    if (value[key] !== undefined && Number(value[key]) !== 0) {
                        var error = new Error('API Hongguo từ chối nguồn phát: ' + key + '=' + value[key] + '.');
                        error.hgTerminal = true;
                        throw error;
                    }
                });
                if (value.is_trial_video !== undefined && value.is_trial_video !== false) {
                    var error = new Error('API Hongguo chỉ cung cấp bản xem thử hoặc trạng thái chưa xác định.');
                    error.hgTerminal = true;
                    throw error;
                }
            });
            if (!model || !model.video_list || typeof model.video_list !== 'object') throw new Error('API Hongguo chưa trả danh sách nguồn phát.');
            if (!Array.isArray(model.video_list)) model.video_list = Object.keys(model.video_list).map(function(key) { return model.video_list[key]; });
            if (!model.video_list.length) throw new Error('API Hongguo trả danh sách nguồn phát trống.');
            return model;
        } catch (e) {
            if (e.hgTerminal) throw e;
            lastError = e;
        }
    }
    throw lastError;
}
// Current single-episode protocol: hongguoTV b993185 / HongGuo-PC e5c77af.
// Registration stays independent; resolve only on track load, never in chap.
function hongguoV5Model(episode){
    var who=HV_register(),values={aid:'8662',app_name:'novelread',version_code:'74732',version_name:'7.4.7.32',update_version_code:'74732',manifest_version_code:'74732',os:'android',ssmix:'a',channel:'update_64',device_platform:'android',device_type:'25053RT47C',device_brand:'Redmi',os_version:'16',os_api:'36',ac:'wifi',language:'zh',host_abi:'arm64-v8a',iid:who.iid,cdid:who.cdid,device_id:who.device_id};
    var routes=[
        {host:'sinfonlinea',path:'/novel/player/video_model/v1/',kind:'single'},
        {host:'lf',path:'/novel/player/video_model/v1/',kind:'single'},
        {host:'sinfonlinea',path:'/novel/player/multi_video_model/player/v1',kind:'player'},
        {host:'sinfonlinea',path:'/reading/bookapi/video_tab/multi_video_model/v1/',kind:'tab'},
        {host:'sinfonlinea',path:'/novel/player/multi_video_model/preload/v1',kind:'preload'},
        {host:'sinfonlinea',path:'/novel/player/multi_video_model/v1',kind:'group'}
    ],lastError,deadline=Date.now()+30000;
    for(var i=0;i<routes.length;i++){
        var route=routes[i],remaining=deadline-Date.now();if(remaining<1000)break;
        var tab=route.kind==='tab',query={},groups={};Object.keys(values).forEach(function(k){query[k]=values[k];});groups[route.kind==='group'?'1':'1004']=[episode];
        if(tab){var extra={video_id:episode,video_id_type:'0',device_level:'3',need_all_video_definition:'1',need_mp4_align:'0',use_os_player:'0',video_platform:'1024',source:'0',from_video_id:''};Object.keys(extra).forEach(function(k){query[k]=extra[k];});}
        var payload=route.kind==='single'?{video_id:episode,video_id_type:0,device_level:4,need_all_video_definition:true,need_mp4_align:false,use_os_player:false,video_platform:1024,source:4,from_video_id:''}:
            {dr_scene:route.kind==='preload'?'preload':'player',biz_param:{detail_page_version:0,device_level:3,disable_digg_stat:false,disable_video_relate_book:false,need_all_video_definition:true,need_mp4_align:false,use_os_player:false,use_server_dns:false,video_platform:1024},mixed_video_id_map:groups,video_id:episode,content_type:1};
        var body=tab?new Uint8Array(0):HV_gzip(HG_u8(JSON.stringify(payload)));
        var signed=HV_sign('https://api5-normal-'+route.host+'.fqnovel.com'+route.path,query,body,Date.now());
        signed.headers['User-Agent']='com.phoenix.read/74732 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';signed.headers.Accept='application/json';
        var options={headers:signed.headers,timeout:Math.min(12000,Math.max(1000,deadline-Date.now()))};
        if(tab){delete signed.headers['x-ss-stub'];}
        else{
            var legacy=HG_sign551(signed.url,{headers:{'x-ss-stub':signed.headers['x-ss-stub']},timestamp:Number(signed.headers['x-khronos'])});
            ['X-Argus','X-Ladon'].forEach(function(k){if(legacy[k])signed.headers[k]=legacy[k];});
            signed.headers['x-ss-dp']='8662';signed.headers['sdk-version']='2';signed.headers['passport-sdk-version']='5051452';signed.headers.lc='101';
            signed.headers['Content-Type']='application/json; charset=utf-8';signed.headers['Content-Encoding']='gzip';
            options.method='POST';options.body=Blob.fromBase64(HG_b64(body),'application/json');
        }
        try{
            return HV_model(HV_json(fetch(signed.url,options),'API phát Hongguo V5 '+route.host+'/'+route.kind),episode);
        }catch(e){if(e.hgTerminal)throw e;lastError=e;}
    }
    throw lastError||new Error('API phát Hongguo V5 hết thời gian chờ.');
}
