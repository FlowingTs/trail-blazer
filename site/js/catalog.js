/* 首页、目录和关于均使用 bridge 的注册表读取器。 */
(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const state = $('#state');
  if (!state) return;
  const {toast,icon} = window.SITE;
  const list = $('#cards, #rows');
  const isDirectory = !!$('#rows');
  const metrics = $('#numbers');
  const query = $('#query');
  const category=$('#category');
  const storageKey = 'tb.saved';
  const views = Array.from(document.querySelectorAll('.views button'));
  function chooseView(view) {
    list.dataset.view=view==='list'?'list':'grid';
    views.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===list.dataset.view)));
  }
  const params = new URLSearchParams(location.search);
  const detailId = isDirectory && params.get('tool');
  if (detailId) {
    $('.heading').hidden=$('.list-nav').hidden=true;
    list.classList.remove('compact');
  }
  const filters = Array.from(document.querySelectorAll('.switcher button'));
  let mode = filters.find(b=>b.id===params.get('filter'))?.id || 'all';
  let items = null;
  let saved = readSaved();

  // 分类由注册表生成。已知类别沿用封面主色，其他类别按名称稳定取色。
  const families=$('#families');
  const familyColors=new Map([['文本处理',0],['图片处理',1],['创意设计',2],['实用工具',3],['音乐音频',4],['数据处理',5]]);
  function colorFor(label) {
    if(familyColors.has(label)) return familyColors.get(label);
    let hash=0;
    for(const c of label) hash=(hash*31+c.codePointAt(0))>>>0;
    return hash%8;
  }
  function showLibrary() {
    if(!bench) return;
    const library=bench.parentElement;
    const y=library.getBoundingClientRect().top-$('#top').offsetHeight-12;
    if(y<0) window.scrollBy(0,y);
  }
  function buildFamilies() {
    const counts=new Map([['',items.length]]);
    for(const m of items) {
      const key=m.category || '其他';
      counts.set(key,(counts.get(key)||0)+1);
    }
    for(const [label,count] of counts) {
      const key=button('family',null,()=>{
        category.value=category.value===label?'':label;
        render(); showLibrary();
      });
      key.dataset.label=label;
      key.dataset.color=label?colorFor(label):'all';
      key.append(node('i','studs'),node('span','',label||'全部分类'),node('small','',count));
      families.append(key);
    }
  }

  // 拼装台独立于收藏。只保存模块 ID 和位置，入口始终从当前注册表解析。
  const bench=$('#bench'), rack=$('#rack'), toggle=$('#bench-toggle');
  const benchKey='tb.bench.v1';
  let layout=[], modules=new Map();
  const motionOK=()=>!matchMedia('(prefers-reduced-motion:reduce)').matches;
  function setBench(open) {
    bench.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }
  function restoreBench() {
    let ids;
    try { ids=JSON.parse(localStorage.getItem(benchKey)); } catch {}
    layout=Array.isArray(ids)?[...new Set(ids)].filter(id=>modules.has(id)):[];
    drawBench();
  }
  function storeBench(next) {
    try { localStorage.setItem(benchKey,JSON.stringify(next)); }
    catch { toast('当前浏览器无法保存拼装台'); return false; }
    layout=next;
    drawBench();
    return true;
  }
  function reflect(btn) {
    const id=btn.dataset.pin, on=layout.includes(id);
    btn.setAttribute('aria-pressed',String(on));
    btn.textContent=on?'− 拆下':'+ 装入';
    btn.title=on?'从拼装台拆下「'+modules.get(id).name+'」':'将「'+modules.get(id).name+'」装入拼装台';
    btn.setAttribute('aria-label',btn.title);
  }
  function mount(m) {
    const pin=button('pin',null,()=>{
      const add=!layout.includes(m.id);
      const old=pin.getBoundingClientRect();
      if(!storeBench(add?[...layout,m.id]:layout.filter(id=>id!==m.id))) return;
      if(add) {
        if(bench.parentElement.getBoundingClientRect().top>=0) setBench(true);
        const move=pin.getBoundingClientRect().top-old.top;
        if(move) window.scrollBy(0,move);
        const destination=rack.lastElementChild.getBoundingClientRect();
        if(!bench.hidden && destination.top>0 && destination.bottom<innerHeight && motionOK()) {
          rack.lastElementChild.animate([
            {transform:'translate('+(old.left-destination.left)+'px,'+(old.top-destination.top)+'px) scale(.35)',opacity:.5},
            {transform:'translateY(-5px) scale(1.04)',offset:.83},
            {transform:'none'}
          ],{duration:390,easing:'cubic-bezier(.2,.8,.3,1)'});
        }
      }
      toast(m.name+(add?'已装入拼装台':'已从拼装台拆下'));
    });
    pin.dataset.pin=m.id;
    reflect(pin);
    return pin;
  }
  function moveBlock(from,to) {
    if(from===to || to<0 || to>=layout.length) return;
    const next=layout.slice();
    next.splice(to,0,next.splice(from,1)[0]);
    const oldPositions=new Map([...rack.children].map((el,index)=>[layout[index],el.getBoundingClientRect()]));
    if(storeBench(next)) {
      if(motionOK()) for(const [index,el] of [...rack.children].entries()) {
        const old=oldPositions.get(next[index]), now=el.getBoundingClientRect();
        if(index!==to) el.animate([{transform:'translate('+(old.left-now.left)+'px,'+(old.top-now.top)+'px)'},{transform:'none'}],{duration:180,easing:'ease-out'});
      }
      rack.children[to].querySelector('.grip').focus({preventScroll:true});
      toast('已移到第 '+(to+1)+' 位');
    }
  }
  function drawBench() {
    $('#bench-count').textContent=layout.length;
    list.querySelectorAll('[data-pin]').forEach(reflect);
    rack.replaceChildren();
    if(!layout.length) rack.append(node('p','empty-bench','点击工具卡片上的「＋ 装入」，在这里组合常用工具。'));
    layout.forEach((id,i)=>{
      const m=modules.get(id);
      const block=node('div','piece');
      block.dataset.color=colorFor(m.category||'其他');
      const grip=button('grip',null,()=>{});
      grip.title='拖动排序，或用左右方向键移动「'+m.name+'」';
      grip.setAttribute('aria-label',grip.title);
      grip.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
        e.preventDefault(); moveBlock(i,i+(e.key==='ArrowLeft'?-1:1));
      };
      grip.onpointerdown=e=>{
        if(!e.isPrimary || e.button!==0) return;
        grip.setPointerCapture(e.pointerId);
        block.classList.add('moving');
        let target=null;
        function finish(commit) {
          grip.onpointermove=grip.onlostpointercapture=grip.onpointerup=null;
          block.style.transform='';
          block.classList.remove('moving');
          target?.classList.remove('slot');
          if(commit && target) moveBlock(i,[...rack.children].indexOf(target));
        }
        grip.onpointermove=event=>{
          const dx=event.clientX-e.clientX, dy=event.clientY-e.clientY;
          block.style.transform='translate('+dx+'px,'+dy+'px)';
          target?.classList.remove('slot');
          target=document.elementFromPoint(event.clientX,event.clientY)?.closest('#rack .piece');
          target?.classList.add('slot');
        };
        grip.onpointerup=()=>finish(true);
        grip.onlostpointercapture=()=>finish(false);
      };
      const run=button('run-piece',m.name,()=>window.Panel.open(m));
      if(m.cover || m.icon) {
        const img=node('img','');img.src=m.cover||m.icon;img.alt='';run.prepend(img);
      }
      const remove=button('eject','×',()=>{
        if(!storeBench(layout.filter(key=>key!==id))) return;
        (rack.children[Math.min(i,layout.length-1)]?.querySelector('.eject')||toggle).focus();
        toast('已拆下「'+m.name+'」');
      });
      remove.title='拆下「'+m.name+'」';
      remove.setAttribute('aria-label',remove.title);
      block.append(grip,run,remove);
      rack.append(block);
    });
  }
  if(bench) {
    const top=$('#top');
    new ResizeObserver(()=>bench.parentElement.style.setProperty('--bar-height',top.offsetHeight+'px')).observe(top);
    toggle.onclick=()=>{
      const outside=bench.getBoundingClientRect().bottom<=toggle.getBoundingClientRect().bottom;
      setBench(bench.hidden || outside);
      if(!bench.hidden) showLibrary();
    };
    $('#fold').onclick=()=>{setBench(false);toggle.focus();};
    window.addEventListener('storage',e=>{
      if(!e.key || e.key===benchKey) restoreBench();
    });
  }
  function readSaved() {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey));
      return new Set(Array.isArray(parsed)?parsed:[]);
    } catch { return new Set(); }
  }

  function node(type, cls, text) {
    const el = document.createElement(type);
    el.className = cls;
    if (text!=null) el.textContent = text;
    return el;
  }
  function button(cls, label, action) {
    const el = node('button', cls, label);
    el.type = 'button';
    el.onclick=action;
    return el;
  }
  function ready(m) {
    return !!(m.download?.available && m.download.url);
  }
  function message(title, action, label) {
    state.replaceChildren();
    state.hidden = !title;
    if (!title) return;
    state.append(node('p','',title));
    if (action) state.append(button('text-link',label,action));
  }
  function download(m) {
    if (!ready(m)) return;
    if (m.download.public!==true && !window.TB.canDownload(m.id).ok) {
      toast('请先在右上角登录，再下载安装包。');
      $('#login-btn').focus();
      return;
    }
    location.href=m.download.url;
  }
  function mark(btn,m) {
    const active=saved.has(m.id);
    btn.setAttribute('aria-pressed',String(active));
    btn.title=(active?'取消收藏':'收藏')+'「'+m.name+'」';
    btn.setAttribute('aria-label',btn.title);
  }
  function bookmark(m) {
    const btn=button('icon-button save',null,()=>{
      const next=new Set(saved);
      if (next.has(m.id)) next.delete(m.id); else next.add(m.id);
      try { localStorage.setItem(storageKey,JSON.stringify([...next])); }
      catch { toast('浏览器无法保存收藏'); return; }
      saved=next;
      mark(btn,m);
      if (mode==='saved') { render(); $('#saved').focus(); }
      toast(saved.has(m.id)?'已添加到我的收藏':'已取消收藏');
    });
    btn.innerHTML=icon('star');
    mark(btn,m);
    return btn;
  }

  async function paintQuota(el,m) {
    if (window.TB.session().role==='owner') { el.textContent='已登录 · 不限次'; return; }
    if (!m.guestQuota) { el.textContent='游客不限次'; return; }
    const q=await window.TB.quotaOf(m.id);
    if (!el.isConnected) return;
    el.textContent=q?.limit!=null ? '今日剩余 '+q.remaining+' / '+q.limit+' 次' : '次数暂不可用';
  }
  function updateQuotas() {
    if (!list || !items) return;
    const byId = new Map(items.map(m=>[m.id,m]));
    list.querySelectorAll('[data-quota]').forEach(el=>paintQuota(el,byId.get(el.dataset.quota)));
  }

  function shortcut(m,item) {
    const btn=button('shortcut',null,()=>window.Panel.open({
      ...m,entry:m.entry+'#'+item.id
    }));
    const preview=node('span','preview');
    const img=node('img','');
    img.alt='';
    img.src=item.cover;
    img.loading='lazy';
    preview.append(img);
    const label=node('strong','',item.name);
    label.insertAdjacentHTML('beforeend',icon('launch'));
    btn.append(preview,label,node('span','hint',item.summary));
    return btn;
  }
  function matchingShortcuts(m) {
    const term=query.value.trim().toLowerCase();
    return (m.shortcuts || []).filter(s=>(s.name+' '+s.summary).toLowerCase().includes(term));
  }
  function row(m) {
    const entry=node('article','tool');
    const line=node('div','tool-line');
    entry.dataset.id=m.id;
    const picture=node('div','tool-art');
    picture.innerHTML=icon('tool');
    if (m.icon || m.cover) {
      const img=node('img',m.icon?'':'thumb');
      img.alt='';
      img.onload=()=>picture.replaceChildren(img);
      img.src=m.icon || m.cover;
    }
    const info=node('div','info');
    const title=node('h2','',m.name);
    if (m.status==='deprecated') {
      entry.classList.add('retired');
      title.append(node('span','retired-label','已停止维护'));
    }
    const meta=node('div','meta');
    const quota=node('span','quota');
    quota.dataset.quota=m.id;
    if (isDirectory) meta.append(node('span','version','v'+m.version));
    meta.append(quota,node('span','availability',ready(m)?'可下载':m.download?'安装包待上传':m.source?.kind==='hybrid'?'可选本机服务':'仅网页版'));
    info.append(title,node('p','desc',m.summary),meta);
    if (isDirectory && ready(m)) {
      const d=m.download;
      const size=d.size<1024*1024 ? Math.ceil(d.size/1024)+' KB' : (d.size/1024/1024).toFixed(1)+' MB';
      info.append(node('p','package-info','安装包 v'+d.version+' · '+d.platforms.join(' / ')+' · '+size));
    }
    const actions=node('div','actions');
    const open=button('solid open','打开工具',()=>window.Panel.open(m));
    open.setAttribute('aria-label','打开工具 · '+m.name);
    open.dataset.open=m.id;
    open.insertAdjacentHTML('beforeend',icon('arrow'));
    if (ready(m)) {
      const dl=button('secondary','下载',()=>download(m));
      dl.title=m.download.platforms.join(' / ')+' · '+m.download.version;
      dl.insertAdjacentHTML('afterbegin',icon('download'));
      actions.append(dl);
    }
    actions.append(open);
    line.append(picture,info,bookmark(m),actions);
    entry.append(line);
    if (detailId && m.shortcuts?.length) {
      const group=node('div','shortcuts');
      const matched=matchingShortcuts(m);
      group.append(...(matched.length?matched:m.shortcuts).map(item=>shortcut(m,item)));
      entry.classList.add('featured');
      entry.append(group);
    }
    if (!detailId) info.append(detailsLink(m));
    return entry;
  }
  function link(href,label,cls='') {
    const a=node('a',cls,label);
    a.href=href;
    return a;
  }
  function detailsLink(m) {
    const a=link('/trail-blazer/site/catalog.html?tool='+encodeURIComponent(m.id),'详情','details-link');
    a.setAttribute('aria-label',m.name+'详情');
    return a;
  }
  const tilt = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  function enableTilt(open) {
    let frame=0;
    function rest() {
      cancelAnimationFrame(frame);
      frame=0;
      open.style.removeProperty('--rx');
      open.style.removeProperty('--ry');
    }
    open.addEventListener('pointermove',event=>{
      if(!tilt.matches || event.pointerType==='touch') return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const rect=open.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const unit=value=>Math.min(1,Math.max(-1,value*2-1)).toFixed(3);
        open.style.setProperty('--rx',unit((event.clientX-rect.left)/rect.width));
        open.style.setProperty('--ry',unit((event.clientY-rect.top)/rect.height));
      });
    });
    open.addEventListener('pointerleave',rest);
    open.addEventListener('pointercancel',rest);
  }
  function card(m) {
    const entry=node('article','tool project');
    entry.dataset.color=colorFor(m.category||'其他');
    entry.dataset.id=m.id;
    const open=button('project-art open',null,()=>window.Panel.open(m));
    open.dataset.open=m.id;
    open.setAttribute('aria-label','打开工具 · '+m.name);
    const cover=m.cover || m.icon;
    if(cover) {
      const img=node('img',m.cover?'':'fallback');
      const depth=m.layeredCover && m.cover;
      img.src=depth?cover+'#back':cover;
      img.alt='';img.loading='lazy';
      open.append(img);
      if(depth) {
        const front=node('img','foreground');
        front.alt='';front.loading='lazy';front.src=cover+'#front';
        open.append(front);
      }
      enableTilt(open);
    } else open.innerHTML=icon('tool');
    const about=node('div','project-info');
    const title=node('h2','',m.name);
    const quota=node('span','quota');
    quota.dataset.quota=m.id;
    const fields=node('div','project-fields');
    fields.append(node('span','',m.category || '其他'),quota);
    if (m.status==='deprecated') {
      entry.classList.add('retired');
      title.append(node('span','retired-label','已停止维护'));
    }
    about.append(title,node('p','desc',m.summary),fields);
    const bar=node('div','project-actions');
    const start=button('go','打开工具',()=>window.Panel.open(m));
    start.insertAdjacentHTML('beforeend',icon('launch'));
    bar.append(start,mount(m),detailsLink(m));
    const crown=node('div','connectors');
    crown.setAttribute('aria-hidden','true');
    for(let i=0;i<4;i++) crown.append(node('i',''));
    entry.append(crown,open,about,bookmark(m),bar);
    return entry;
  }
  function detail(m) {
    const wrap=node('section','detail');
    const back=link('/trail-blazer/site/catalog.html','← 返回目录','details-link');
    wrap.append(back);
    if (!m) {
      wrap.append(node('h1','','工具未找到或已下架'));
      return wrap;
    }
    document.title=m.name+' · Trail Blazer';
    const summary=row(m);
    summary.classList.remove('featured');
    const heading=summary.querySelector('h2');
    const h=node('h1','');h.append(...heading.childNodes);heading.replaceWith(h);
    wrap.append(summary);
    const body=node('div','detail-body');
    const help=node('section','');
    help.append(node('h2','','使用方法'));
    const steps=node('ol','');
    for(const step of m.usage || ['点击「打开工具」，根据页面提示操作。']) steps.append(node('li','',step));
    help.append(steps);
    const source=node('section','');
    source.append(node('h2','','项目信息'));
    if (m.source) {
      const src=m.source;
      const repo=link(src.repo,src.repo.split('/').slice(-2).join('/'),'details-link');
      repo.target='_blank';repo.rel='noopener';
      const notice=link(src.notice,src.license+' · 许可原文','details-link');
      notice.target='_blank';notice.rel='noopener';
      source.append(repo,node('p','',src.author+' · '+src.version),notice,node('p','',src.changes));
    } else source.append(node('p','',m.owner || '本站工具'));
    body.append(help,source);
    wrap.append(body);
    return wrap;
  }
  function matches() {
    const term = query.value.trim().toLowerCase();
    const shown=items.filter(m=>{
      if(category?.value && (m.category || '其他')!==category.value) return false;
      if(mode==='saved' && !saved.has(m.id)) return false;
      if(mode==='downloads' && !ready(m)) return false;
      if(mode==='featured' && !m.featured) return false;
      if(mode==='newest' && !m.added) return false;
      const words=[m.name,m.summary,m.category,m.source?.repo,m.source?.author].join(' ');
      return words.toLowerCase().includes(term) || matchingShortcuts(m).length;
    });
    return mode==='newest'?shown.sort((a,b)=>b.added.localeCompare(a.added)):shown;
  }
  function renderGrid(shown) {
    const batch=24;
    const more=$('#load-more');
    more.hidden=true;
    list.replaceChildren();
    let count=0;
    function append() {
      const page=shown.slice(count,count+batch);
      list.append(...page.map(card));
      count+=page.length;
      more.hidden=count===shown.length;
      more.textContent='加载更多模块（'+count+' / '+shown.length+'）';
    }
    more.onclick=()=>{
      const start=count;
      append();
      list.children[start]?.querySelector('.open').focus({preventScroll:true});
      for(const el of [...list.querySelectorAll('[data-quota]')].slice(start)) paintQuota(el,modules.get(el.dataset.quota));
    };
    append();
  }
  function render() {
    if (!items) return;
    if (metrics) {
      metrics.replaceChildren();
      for (const [n,label] of [[items.length,'已收录工具'],[items.filter(ready).length,'可下载安装包']]) {
        const area=node('div','stat');
        area.append(node('strong','n',n),node('span','',label));
        metrics.append(area);
      }
      message('');
      return;
    }
    if (detailId) {
      list.replaceChildren(detail(items.find(m=>m.id===detailId)));
      updateQuotas();
      message('');
      return;
    }
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b.id===mode)));
    $('#total').textContent=items.length;
    if(families) for(const key of families.children) {
      key.setAttribute('aria-pressed',String(category.value===key.dataset.label));
    }
    const shown=matches();
    if(isDirectory) list.replaceChildren(...shown.map(row));
    else renderGrid(shown);
    updateQuotas();
    if (shown.length) message('');
    else if (!items.length) message('还没有上架的工具。');
    else if (category?.value || mode==='featured' || mode==='newest')
      message('当前筛选下没有匹配的工具。',()=>{mode='all';category.value='';query.value='';render();$('#all').focus();},'清除筛选');
    else if (query.value.trim()) message('没有匹配的工具，换个关键词试试。',()=>{query.value='';render();query.focus();},'清空搜索');
    else message(mode==='saved'?'还没有收藏，点击工具旁的星标即可收藏。':'目前没有可下载的安装包，所有工具都能在网页使用。',
      ()=>{mode='all';render();$('#all').focus();},'查看全部工具');
  }
  async function load(refresh=false) {
    message('正在读取工具列表…');
    try { items=(await window.loadToolList(refresh)).modules; }
    catch {
      message('工具列表暂时无法读取，请稍后重试。',()=>load(true),'重新加载');
      return;
    }
    if (category) {
      for(const label of new Set(items.map(m=>m.category || '其他'))) category.add(new Option(label,label));
      category.onchange=()=>{render();showLibrary();};
      if(bench) {
        modules=new Map(items.map(m=>[m.id,m]));
        buildFamilies();
        restoreBench();
      }
    }
    render();
  }
  if (list && !detailId) {
    if (views.length) {
      if (/mac/i.test(navigator.platform)) $('#search kbd').textContent='⌘ K';
      let view;
      try { view=localStorage.getItem('tb.view'); } catch {}
      chooseView(view);
      views.forEach(b=>b.onclick=()=>{
        chooseView(b.dataset.view);
        try { localStorage.setItem('tb.view',list.dataset.view); } catch {}
      });
    }
    filters.forEach(b=>b.onclick=()=>{mode=b.id;render();showLibrary();});
    query.oninput=render;
    $('#search').onsubmit=e=>{
      e.preventDefault();
      if (!items) return;
      render();
      const found = matches();
      if (query.value.trim() && found.length===1) {
        const [m]=found;
        const options=matchingShortcuts(m);
        if (options.length===1) window.Panel.open({...m,entry:m.entry+'#'+options[0].id});
        else list.querySelector('.open').click();
      }
      else list.querySelector('.open')?.focus();
    };
    window.addEventListener('keydown',e=>{
      const combo=(e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k';
      if ((combo || (e.key==='/' && !e.metaKey && !e.ctrlKey && !e.altKey && e.target!==query)) && !$('#panel').open) {
        e.preventDefault();query.focus();if(combo) query.select();
      }
    });
    window.addEventListener('storage',e=>{
      if (!e.key || e.key===storageKey) { saved=readSaved();render(); }
    });
  }
  if (list) {
    for (const name of ['tb:session','tb:closed','tb:quota','focus','pageshow'])
      window.addEventListener(name,updateQuotas);
  }
  load();
})();
