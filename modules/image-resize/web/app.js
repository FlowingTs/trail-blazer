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
    $('source').hidden=!original;
    $('empty').hidden=!!original;
    $('result').textContent=original?'原图预览':'预览';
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
      $('source').hidden=true;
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

  let original,sourceURL;
  const w=$('width'),h=$('height');
  $('file').onchange=async()=>{
    original?.close();
    original=null;
    if(sourceURL)URL.revokeObjectURL(sourceURL);
    $('source').removeAttribute('src');
    resetResult();
    w.value=h.value='';
    w.disabled=h.disabled=true;
    $('original').textContent='最多 20 MB，按原图比例缩放';
    const file=$('file').files[0];
    if(!file) return;
    if(file.size>20971520 || !['image/jpeg','image/png','image/webp'].includes(file.type))
      return say('请选择 20 MB 以内的 PNG、JPEG 或 WebP 图片。',true);
    try {
      const image=await createImageBitmap(file);
      if($('file').files[0]!==file) {image.close();return;}
      if(image.width*image.height>16000000 || Math.max(image.width,image.height)>16384) {
        image.close();
        return say('图片过大，请选择 1600 万像素以内的图片。',true);
      }
      original=image;
      $('source').src=sourceURL=URL.createObjectURL(file);
      resetResult();
      w.disabled=h.disabled=false;
      w.value=image.width;h.value=image.height;
      $('original').textContent='原图 '+w.value+' × '+h.value+' px · 锁定比例';
      say('');
    } catch {say('图片读取失败，请尝试其他文件。',true);}
  };
  w.oninput=()=>{if(original&&+w.value>0) h.value=Math.max(1,Math.round(w.value*original.height/original.width));};
  h.oninput=()=>{if(original&&+h.value>0) w.value=Math.max(1,Math.round(h.value*original.width/original.height));};

  async function processInput() {
    if(!original) throw Error('请先选择一张图片。');
    const width=Number(w.value),height=Number(h.value);
    if(width*height>16000000 || Math.max(width,height)>8192)
      throw Error('请将目标尺寸限制在 1600 万像素内，每边不超过 8192 像素。');
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    canvas.width=original.width;canvas.height=original.height;
    ctx.drawImage(original,0,0);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height);
    const bytes=await window.resizeImage(new Uint8Array(data.data.buffer),data.width,data.height,width,height,3,true,true);
    canvas.width=width;canvas.height=height;
    ctx.putImageData(new ImageData(bytes,width,height),0,0);
    const format=$('format').value;
    if(format==='jpeg'){
      ctx.globalCompositeOperation='destination-over';
      ctx.fillStyle='#fff';
      ctx.fillRect(0,0,width,height);
    }
    const blob=await imageBlob(canvas,'image/'+format);
    return {element:canvas,blob,filename:'resized.'+format,label:width+' × '+height+' px · '+Math.ceil(blob.size/1024)+' KB'};
  }
}
