'use strict';
{
 const $=id=>document.getElementById(id);
 const incoming=new URLSearchParams(location.hash.slice(1));
 if(incoming.has('topic')&&/^https:\/\/aihot\.news\//.test(incoming.get('source'))){
   $('topic').value=incoming.get('topic').slice(0,240);
   $('notes').value='选题来源（AIHOT） '+incoming.get('source').split(/\s/)[0]+'\n请核实原始报道，独立撰写。商用或客户交付前须取得授权。';
 }
 const lead=['glass-product','silent-film','ink-wash','blueprint','spy-titles','ukiyoe','one-bit-dither','firefly-pointillism','bauhaus-shapes','tilt-shift'];
 const catalog=[...lead.map(key=>window.styles.find(s=>s.slug===key)).filter(Boolean),...window.styles.filter(s=>!lead.includes(s.slug))];
 let selected=catalog[0],matches=catalog,segment=0;
 let edited=false;
 const list=$('list');
 for(const cat of new Set(window.styles.map(s=>s.cat))) $('cat').add(new Option(cat,cat));
 const gallery='https://lemomo-ai.github.io/lemo-opuscar/';
 const cover=(s,large=true)=>s.pic?'vendor/'+s.pic:gallery+'media/thumb/'+s.slug+(large?'-960.webp':'-480.webp');
 function art(s,full=false){
   const img=new Image();
   img.alt=full?s.cn+'参考画面':'';
   img.loading=full?'eager':'lazy';
   img.referrerPolicy='no-referrer';
   img.onerror=()=>{
     if(full && !s.pic && img.src===cover(s)){img.src=cover(s,false);return;}
     const box=document.createElement('span');
     box.id=img.id;box.className='tile';box.textContent=full?'封面加载失败 · 可尝试播放样片':s.cn;
     if(img.id==='still')$('monitor').disabled=true;
     img.replaceWith(box);
   };
   img.src=cover(s,full);
   return img;
 }
 const film=$('film');
 function stopFilm(){
   film.pause();film.removeAttribute('src');film.load();
   film.hidden=true;$('monitor').hidden=false;
   $('watch').textContent='▶ 播放样片';
   $('notice').textContent='';
 }
 $('watch').onclick=()=>{
   if(!film.hidden){stopFilm();return;}
   $('monitor').hidden=true;film.hidden=false;
   $('watch').textContent='返回封面';
   $('notice').textContent='正在加载官方样片…';
   film.src='https://lemomo-ai.github.io/lemo-opuscar-films/'+selected.slug+'.mp4';
   film.play().catch(e=>{if(e.name==='NotAllowedError')$('notice').textContent='请点播放器内的播放键。';});
 };
 film.onplaying=()=>{$('notice').textContent='';};
 film.onerror=()=>{
   if(!film.hasAttribute('src'))return;
   stopFilm();$('notice').textContent='样片加载失败，请检查网络或打开 LemoLab 原片。';
 };
 function brief(){
   const data={};
   for(const key of ['topic','aud','notes','dur','sound']) data[key]=$(key).value.trim();
   const ratios=Array.from($('ratio').querySelectorAll('input'));
   data.ratioIndex=ratios.findIndex(el=>el.checked);
   data.ratio=ratios[data.ratioIndex].value;
   data.soundIndex=$('sound').selectedIndex;
   data.goal=$('goal').selectedIndex;
   return data;
 }
 function rhythm(){
   const b=brief();
   if(!$('dur').validity.valid){$('rhythm').hidden=true;return;}
   $('rhythm').hidden=false;
   const {times,beats}=outline(selected,b);
   $('spec').textContent=b.dur+' 秒　/　'+b.ratio;
   const group=$('beats');
   group.style.gridTemplateColumns=beats.map((_,i)=>(times[i+1]-times[i])+'fr').join(' ');
   function activate(index){
     segment=index;
     $('shot').textContent=beats[index].replace('{{填写短片主题}}','短片主题');
     [...group.children].forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===index)));
   }
   ['引入','铺垫','转折','收束'].forEach((label,i)=>{
     const button=group.children[i]||document.createElement('button');
     button.type='button';
     const time=document.createElement('small');
     time.textContent=times[i]+'–'+times[i+1]+'s';
     button.replaceChildren(label,time);
     button.onclick=()=>activate(i);
     if(!button.parentNode)group.append(button);
   });
   activate(segment);
 }
 function choose(s){
   selected=s;
   $('position').textContent=String(matches.indexOf(s)+1).padStart(2,'0')+' / '+matches.length;
   $('name').textContent=s.cn;
   $('type').textContent=s.cat+'　/　'+s.en;
   $('tip').textContent=s.dir+'。';
   const el=art(s,true);el.id='still';$('still').replaceWith(el);
   $('monitor').disabled=false;
   if(!film.hidden)stopFilm();
   $('notice').textContent='';
   $('original').href=gallery+'zh/styles/'+s.slug+'/';
   for(const btn of list.querySelectorAll('button')) btn.setAttribute('aria-pressed',String(btn.dataset.id===s.slug));
   rhythm();
 }
 function step(delta){
   if(!matches.length)return;
   choose(matches[(matches.indexOf(selected)+matches.length+delta)%matches.length]);
   const active=list.querySelector('[aria-pressed=true]');
   const a=active.getBoundingClientRect(),r=list.getBoundingClientRect();
   if(a.top<r.top||a.bottom>r.bottom)list.scrollTop+=a.top-r.top;
   if(a.left<r.left||a.right>r.right)list.scrollLeft+=a.left-r.left;
 }
 $('prev').onclick=()=>step(-1);
 $('next').onclick=()=>step(1);
 $('monitor').onclick=()=>{
   const dialog=$('enlarge');
   dialog.querySelector('img').src=$('still').src;
   dialog.querySelector('img').alt=selected.cn+'参考画面';
   dialog.showModal();
 };
 $('enlarge').onclick=()=>$('enlarge').close();
 $('enlarge').addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
 function filter(){
   const term=$('find').value.trim().toLowerCase();
   const cat=$('cat').value;
   matches=catalog.filter(s=>(!cat||s.cat===cat)&&[s.cn,s.en,s.cat,s.aka,s.slug,s.uses,s.dir].join(' ').toLowerCase().includes(term));
   list.replaceChildren();
   $('count').textContent=(matches.length===catalog.length?'':matches.length+' / ')+catalog.length+' 种';
   for(const s of matches){
     const btn=document.createElement('button');
     btn.dataset.id=s.slug;
     const title=document.createElement('span'),en=document.createElement('small');
     title.textContent=s.cn;en.textContent=s.en;title.append(en);
     btn.append(art(s),title);btn.onclick=()=>choose(s);
     list.append(btn);
   }
   if(!matches.length) list.textContent='请更换关键词或分类。';
   $('hero').hidden=!matches.length;
   $('nothing').hidden=!!matches.length;
   $('prev').disabled=$('next').disabled=matches.length<2;
   if(matches.length)choose(matches.includes(selected)?selected:matches[0]);
   else {stopFilm();$('position').textContent='0 / 0';}
   $('brief').querySelector('.main').disabled=!matches.length;
   list.scrollTop=list.scrollLeft=0;
   const active=list.querySelector('[aria-pressed=true]');
   if(active){list.scrollTop=active.offsetTop-list.firstChild.offsetTop;list.scrollLeft=active.offsetLeft-list.firstChild.offsetLeft;}
 }
 $('reset').onclick=()=>{$('find').value=$('cat').value='';filter();$('find').focus();};
 $('find').oninput=$('cat').onchange=filter;
 filter();
 $('sample').onclick=()=>{
   if(($('topic').value||$('notes').value||$('aud').value)&&!confirm('用示例替换当前主题、观众和素材要求？')) return;
   $('topic').value='一粒咖啡豆如何变成一杯手冲咖啡';
   $('aud').value='第一次在家冲咖啡的人';
   $('notes').value='以同一只杯子贯穿全片，突出研磨、注水、萃取三个动作。';
   rhythm();window.TB?.setDirty?.(true);
 };
 $('brief').oninput=()=>{rhythm();window.TB?.setDirty?.(true);};
 function chapters(){
   const field=$('text');
   $('chapters').replaceChildren();
   for(const entry of field.value.matchAll(/^## (.+)$/gm)){
     const jump=document.createElement('button');
     jump.textContent=entry[1];
     jump.onclick=()=>{
       field.focus();
       field.setSelectionRange(entry.index,entry.index+entry[0].length);
       const mirror=field.cloneNode();
       mirror.removeAttribute('id');
       mirror.style.cssText='position:absolute;visibility:hidden;inset:0;min-height:0;height:0;overflow:hidden;width:'+field.clientWidth+'px';
       const css=getComputedStyle(field);
       Object.assign(mirror.style,{font:css.font,lineHeight:css.lineHeight,padding:css.padding,border:'none'});
       mirror.value=field.value.slice(0,entry.index);
       document.body.append(mirror);
       field.scrollTop=mirror.scrollHeight-2*parseFloat(css.paddingTop)-parseFloat(css.lineHeight);
       mirror.remove();
     };
     $('chapters').append(jump);
   }
 }
 let files,current;
 function openFile(name){
   current=name;
   $('text').value=files[name];
   $('text').scrollTop=0;
   $('text').ariaLabel='编辑 '+name;
   $('msg').textContent='';
   for(const button of $('files').children)button.setAttribute('aria-pressed',String(button.dataset.name===name));
   chapters();
 }
 $('brief').onsubmit=e=>{
   e.preventDefault();
   if(!matches.length)return;
   const data=brief();
   stopFilm();
   files=drafts(selected,data);
   $('files').replaceChildren();
   Object.keys(files).forEach((name,i)=>{
     const btn=document.createElement('button'),small=document.createElement('small');
     btn.dataset.name=name;btn.textContent=['任务书','创作方案','分镜表'][i];
     small.textContent=name;btn.append(small);
     btn.onclick=()=>openFile(name);
     $('files').append(btn);
   });
   openFile('BRIEF.md');
   $('poster').replaceChildren(art(selected,true));
   $('result-name').textContent=selected.cn;
   $('summary').textContent=data.dur+' 秒　/　'+data.ratio;
   edited=false;$('msg').textContent='';
   $('editor').hidden=true;$('result').hidden=false;
   $('text').scrollTop=0;$('back').focus();window.TB?.setDirty?.(true);
 };
 $('back').onclick=()=>{
   if(edited&&!confirm('返回后重新生成会覆盖手动编辑，确定返回？'))return;
   $('result').hidden=true;$('editor').hidden=false;
   $('topic').focus();
 };
 $('text').oninput=()=>{files[current]=$('text').value;chapters();edited=true;$('msg').textContent='已编辑';window.TB?.setDirty?.(true);};
 function done(msg){$('msg').textContent=msg;}
 $('share').onclick=()=>{
   const b=brief();
   try{
     localStorage.setItem('tb.bench.film',JSON.stringify({topic:b.topic,ratio:b.ratio.split(' ')[0],text:Object.values(files).join('\n\n')}));
     savedAll('已存本机。在产品或口播工作室点「导入短片方案」。');
   }catch{done('本机存储失败，请下载 ZIP。');}
 };
 function savedAll(msg){edited=false;$('msg').textContent=msg;window.TB?.setDirty?.(false);}
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText($('text').value);done('已复制，可粘贴给 Agent');}
   catch{$('text').select();$('msg').textContent='请按 Ctrl+C 复制';}
 };
 $('save').onclick=()=>{
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([$('text').value],{type:'text/markdown;charset=utf-8'}));
   link.download=current;link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),5000);done('已发起下载');
 };
 $('pack').onclick=()=>{
   const link=document.createElement('a');
   link.href=URL.createObjectURL(archive(files));
   link.download='opuscar-'+selected.slug+'.zip';
   link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),5000);
   savedAll('已打包 3 份文件');
 };
}
