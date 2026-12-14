'use strict';
{
 const $=id=>document.getElementById(id);
 const lead=['glass-product','silent-film','ink-wash','blueprint','spy-titles','ukiyoe','one-bit-dither','firefly-pointillism','bauhaus-shapes','tilt-shift'];
 const catalog=[...lead.map(key=>window.styles.find(s=>s.slug===key)).filter(Boolean),...window.styles.filter(s=>!lead.includes(s.slug))];
 let selected=catalog[0],matches=catalog,segment=0;
 let edited=false;
 const list=$('list');
 for(const cat of new Set(window.styles.map(s=>s.cat))) $('cat').add(new Option(cat,cat));
 function art(s,full=false){
   if(s.pic){const img=new Image();img.alt=full?s.cn+'参考画面':'';img.loading=full?'eager':'lazy';img.src='vendor/'+s.pic;return img;}
   const box=document.createElement('span');
   box.className='tile';box.textContent=full?s.cn:s.cn.slice(0,2);
   if(full){const tag=document.createElement('small');tag.textContent='风格文字卡 · 暂无样片';box.append(tag);}
   return box;
 }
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
   $('monitor').disabled=!s.pic;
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
   dialog.querySelector('img').src='vendor/'+selected.pic;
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
   else $('position').textContent='0 / 0';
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
 $('brief').onsubmit=e=>{
   e.preventDefault();
   if(!matches.length)return;
   const data=brief();
   $('text').value=plan(selected,data);
   $('poster').replaceChildren(art(selected,true));
   $('result-name').textContent=selected.cn;
   $('summary').textContent=data.dur+' 秒　/　'+data.ratio;
   chapters();
   edited=false;$('msg').textContent='';
   $('editor').hidden=true;$('result').hidden=false;
   $('text').scrollTop=0;$('back').focus();window.TB?.setDirty?.(true);
 };
 $('back').onclick=()=>{
   if(edited&&!confirm('返回后重新生成会覆盖手动编辑，确定返回？'))return;
   $('result').hidden=true;$('editor').hidden=false;
   $('topic').focus();
 };
 $('text').oninput=()=>{chapters();edited=true;$('msg').textContent='已编辑';window.TB?.setDirty?.(true);};
 function done(msg){edited=false;$('msg').textContent=msg;window.TB?.setDirty?.(false);}
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText($('text').value);done('已复制，可粘贴给 Agent');}
   catch{$('text').select();$('msg').textContent='请按 Ctrl+C 复制';}
 };
 $('save').onclick=()=>{
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([$('text').value],{type:'text/markdown;charset=utf-8'}));
   link.download='opuscar-'+selected.slug+'.md';link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),5000);done('已发起下载');
 };
}
