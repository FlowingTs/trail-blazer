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

  $('sample').onclick=()=>{
    if($('input').value&&!confirm('用示例替换当前表格？'))return;
    $('input').value='城市,月份,订单数\n杭州,四月,128\n上海,四月,206\n成都,四月,175';
    $('delimiter').value='';
    $('header').checked=true;
    changed();
  };
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file) return;
    $('file').value='';
    if(file.size>2097152) return say('请选择小于 2 MB 的文件。',true);
    const stamp=generation;
    try {
      const bytes=await file.arrayBuffer();
      if(stamp!==generation) return;
      $('input').value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      changed();
      say('已读取 '+file.name);
    } catch { say('无法读取，请确认文件编码为 UTF-8。',true); }
  };
  async function processInput() {
    const raw=$('input').value.replace(/^\uFEFF/,'');
    if(!raw.trim()) throw Error('请粘贴表格或导入文件。');
    if(new Blob([raw]).size>2097152) throw Error('表格超过 2 MB，请拆分后转换。');
    const sep=$('delimiter').value;
    const parsed=Papa.parse(raw,{delimiter:sep==='tab'?'\t':sep,skipEmptyLines:true});
    const problem=parsed.errors.find(e=>e.code!=='UndetectableDelimiter');
    if(problem) throw Error('解析失败，请检查引号、分隔符和换行。');
    const rows=parsed.data;
    if(!rows.length) throw Error('没有可转换的数据。');
    const cols=rows[0].length;
    const bad=rows.findIndex(r=>r.length!==cols);
    if(bad>=0) throw Error('第 '+(bad+1)+' 行的列数与首行不一致。');
    let data=rows;
    if($('header').checked) {
      const names=rows.shift().map(h=>h.trim());
      if(names.some(x=>!x)||new Set(names).size!==cols) throw Error('标题为空或重复，请修改标题或取消首行标题。');
      if(!rows.length) throw Error('表格只有标题，请补充数据。');
      data=rows.map(r=>Object.fromEntries(names.map((name,i)=>[name,r[i]])));
    }
    const value=JSON.stringify(data,null,2);
    const el=document.createElement('textarea');
    el.id='json';el.readOnly=true;el.value=value;
    el.setAttribute('aria-label','JSON 结果');
    return {element:el,blob:new Blob([value],{type:'application/json'}),label:data.length+' 行 · '+cols+' 列'};
  }
}
