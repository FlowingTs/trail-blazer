'use strict';

{
  const $=id=>document.getElementById(id);
  const form=$('controls');
  const heading=document.querySelector('h1');
  if(window.TB?.embedded)heading.textContent=heading.dataset.panel;
  const run=$('run');
  const preview=$('preview');
  const download=$('download');
  const copy=$('copy');
  const note=$('note');
  let objectURL=null;
  let generation=0;

  function say(text,bad=false) {
    note.textContent=text;
    note.classList.toggle('warn',bad);
  }

  function resetResult() {
    generation++;
    if(objectURL) URL.revokeObjectURL(objectURL);
    objectURL=null;
    download.hidden=copy.hidden=true;
    preview.replaceChildren();
    $('empty').hidden=false;
    $('result').textContent='预览';
    say('');
  }

  async function quota() {
    const q=await window.TB?.quotaOf?.();
    if(q?.limit==null) return;
    document.querySelector('header span').textContent=window.TB?.session?.().role==='owner'
      ? '仅在本机处理':'仅在本机处理，每次成功操作计 1 次';
    $('quota').textContent=window.TB?.session?.().role==='owner'
      ? '已登录 · 不限次':'今日剩余 '+q.remaining+' / '+q.limit+' 次';
  }

  function changed() {
    resetResult();
    window.TB?.setDirty?.(!!$('input')?.value);
  }
  form.addEventListener('input',changed);
  window.addEventListener('tb:session',()=>{say('');quota();});
  window.addEventListener('tb:quota',quota);
  quota();
  download.onclick=()=>window.TB?.setDirty?.(false);
  copy.onclick=async()=>{
    const text=$('json').value;
    try {
      await navigator.clipboard.writeText(text);
      if ($('json')?.value===text) { window.TB?.setDirty?.(false);say('已复制结果'); }
    } catch { $('json')?.select();say('请按 Ctrl+C 复制已选中的结果'); }
  };

  function imageBlob(canvas,type='image/png') {
    return new Promise((resolve,reject)=>canvas.toBlob(
      blob=>blob?resolve(blob):reject(Error('图片导出失败，请减小尺寸。')),type,0.92));
  }

  form.onsubmit=async event=>{
    event.preventDefault();
    if(run.disabled) return;
    if(objectURL) return say('结果已生成，无需重复处理。可直接下载。');
    resetResult();
    const stamp=generation;
    run.disabled=true;
    say('正在处理…');
    try {
      const out=await processInput();
      if(stamp!==generation) return;
      const res=await window.TB?.consume?.(1);
      if(stamp!==generation) return;
      if(res && !res.ok) {
        if(res.reason==='guest_quota_exceeded')
          say(window.TB?.embedded?'今日次数已用完，点击面板上方的「登录」继续。':'今日次数已用完，请在工具箱登录后继续。',true);
        else say('暂时无法确认次数，请检查浏览器设置或稍后重试。',true);
        return;
      }
      $('empty').hidden=true;
      preview.replaceChildren(out.element);
      $('result').textContent=out.label;
      objectURL=URL.createObjectURL(out.blob);
      download.href=objectURL;
      if(out.filename) download.download=out.filename;
      download.hidden=false;
      copy.hidden=out.element.id!=='json';
      say('处理完成');
      if(matchMedia('(max-width:740px)').matches)$('viewer').scrollIntoView({block:'start'});
      await quota();
    } catch(error) {
      if(stamp===generation) say(error.message || '处理失败，请检查输入。',true);
    } finally { run.disabled=false; }
  };

  async function processInput() {
    const text=$('input').value;
    if(!text.trim()) throw Error('请先输入网址或文字。');
    if(new TextEncoder().encode(text).length>2300) throw Error('内容过长，请缩短文字。');
    const size=Number($('size').value);
    qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
    const code=qrcode(0,$('level').value);
    code.addData(text,'Byte');
    try { code.make(); }
    catch { throw Error('内容超出二维码容量，请缩短文字或调低纠错等级。'); }
    const count=code.getModuleCount();
    const step=Math.floor(size/(count+8));
    const pad=Math.floor((size-count*step)/2);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    canvas.setAttribute('aria-label','二维码预览');
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';
    ctx.fillRect(0,0,size,size);
    ctx.fillStyle='black';
    for(let y=0;y<count;y++) for(let x=0;x<count;x++)
      if(code.isDark(y,x)) ctx.fillRect(pad+x*step,pad+y*step,step,step);
    return {element:canvas,blob:await imageBlob(canvas),label:size+' × '+size+' px'};
  }
}
