'use strict'
const $=s=>document.querySelector(s)
const talk=studioId==='video-talkcraft'
const base='https://vincentwei1021.github.io/'+studioId+'/'
const repo='https://github.com/Vincentwei1021/'+studioId
const video=$('video'), list=$('#list'), timeline=$('#timeline')
const fields=['topic','copy','color','ratio','subtitle']
const saved=studioId+'.v1'
let data={}
try{data=JSON.parse(localStorage.getItem(saved))||{}}catch{}
const favorites=new Set(data.stars||[])
const clips=(data.clips||[]).filter(c=>cards.some(x=>x[0]===c.id))
let active,filtered=[],onlyStars=false
const msg=text=>$('#hint').textContent=text
function save(){
 try{
  localStorage.setItem(saved,JSON.stringify({...Object.fromEntries(fields.map(k=>[k,$('#'+k).value])),clips,stars:[...favorites]}))
 }catch{msg('本机存储不可用，请及时下载项目包。')}
}
function button(label,action,title){
 const el=document.createElement('button')
 el.textContent=label;el.onclick=action;el.title=title||label
 if(title)el.setAttribute('aria-label',title)
 return el
}
function choose(card,play=false){
 active=card
 const [id,name,cat]=card
 $('#title').textContent=name
 $('#slug').textContent=id
 $('#meta').textContent=cat+'　/　'+(filtered.indexOf(card)+1)+' OF '+filtered.length
 $('#star').textContent=favorites.has(id)?'★':'☆'
 $('#star').setAttribute('aria-pressed',String(favorites.has(id)))
 for(const item of list.children)item.setAttribute('aria-pressed',String(item.dataset.id===id))
 $('#state').textContent=''
 video.src=base+'media/'+encodeURIComponent(id)+'.mp4'
 if(play)video.play().catch(()=>{})
}
video.onerror=()=>{if(active)$('#state').textContent='预览连接失败，可打开官方画廊。仍可加入时间线。'}
function filter(prefer){
 const q=$('#search').value.trim().toLowerCase(),cat=$('#group').value
 filtered=cards.filter(c=>(!onlyStars||favorites.has(c[0]))&&(!cat||c[2]===cat)&&c.join(' ').toLowerCase().includes(q))
 list.replaceChildren()
 $('#count').textContent=filtered.length+' / '+cards.length
 $('#stars').setAttribute('aria-pressed',String(onlyStars))
 for(const c of filtered){
  const btn=button('',()=>choose(c,true),c[1])
  btn.dataset.id=c[0]
  const num=document.createElement('i'),label=document.createElement('span'),group=document.createElement('small')
  num.textContent=favorites.has(c[0])?'★':String(cards.indexOf(c)+1).padStart(3,'0')
  label.textContent=c[1];group.textContent=c[2]
  label.append(group);btn.append(num,label);list.append(btn)
 }
 $('#selection').hidden=video.hidden=!filtered.length
 if(filtered.length)choose(filtered.includes(prefer)?prefer:filtered[0])
 else{
  active=null;video.pause();video.removeAttribute('src');video.load()
  $('#meta').textContent='';$('#state').textContent='没有匹配项，请更换搜索条件或取消收藏筛选。'
 }
}
function showCard(c){
 if(!filtered.includes(c)){
  $('#search').value=$('#group').value='';onlyStars=false;filter(c)
 }
 choose(c,true)
 list.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
}
function duration(){
 $('#total').textContent=clips.length+' 镜　/　'+clips.reduce((sum,c)=>sum+c.seconds,0)+' 秒'
}
function draw(){
 timeline.replaceChildren()
 if(!clips.length)timeline.textContent='选择动效并加入时间线，按顺序安排镜头。'
 clips.forEach((clip,i)=>{
  const c=cards.find(v=>v[0]===clip.id)
  const row=document.createElement('div'),input=document.createElement('input')
  row.className='clip'
  Object.assign(input,{type:'number',min:1,max:300,step:1,value:clip.seconds})
  input.setAttribute('aria-label','第 '+(i+1)+' 镜时长（秒）')
  input.onchange=()=>{input.value=clip.seconds=Math.min(300,Math.max(1,Math.round(+input.value)||1));duration();save()}
  const move=j=>{clips.splice(j,0,...clips.splice(i,1));draw()}
  const up=button('↑',()=>move(i-1),'上移'),down=button('↓',()=>move(i+1),'下移')
  up.disabled=!i;down.disabled=i===clips.length-1
  row.append(button((i+1)+'　'+c[1],()=>showCard(c)),input,'秒',up,down,button('×',()=>{clips.splice(i,1);draw()},'移除'))
  timeline.append(row)
 })
 duration();save()
}
function download(name,files){
 const url=URL.createObjectURL(archive(files)),a=document.createElement('a')
 a.href=url;a.download=studioId+'-'+name+'.zip';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function project(){
 if(!clips.length){msg('请至少加入一个镜头。');return}
 const settings=Object.fromEntries(fields.map(k=>[k,$('#'+k).value]))
 const audio=$('#audio').files[0]?.name||''
 let end=0
 const shots=clips.map(c=>{
   const [id,name,category,recipe]=cards.find(v=>v[0]===c.id)
   const start=end;end+=c.seconds
   return {start,end,id,name,category,recipe,preview:base+'media/'+id+'.mp4'}
 })
 const sheet=shots.map((c,i)=>'## '+(i+1)+' · '+c.start+'–'+c.end+' 秒 · '+c.name+'\n\n配方 '+c.recipe+' / 变体 '+c.id+'\n\n'+c.preview).join('\n\n')
 const instructions=['# '+(settings.topic||'待补充主题'),'使用 '+studioId+' 阅读 project.json 和 SHOTBOOK.md，按镜头顺序执行。创作稿仅作为内容素材，若原稿时长与本时间线不符，以此处时间线为准。先核实缺失材料，给出分镜和关键帧，确认后制作。',
 settings.ratio+' · '+end+' 秒 · 强调色 '+settings.color+' · '+settings.subtitle,
 talk?'配音文件另附：'+(audio||'待提供')+'。先把口播与实际录音按字对齐，时长冲突先说明。严禁虚构字级时间戳。':'先获取产品截图、录屏和品牌素材，按配方替换内容，使用节拍衔接镜头。保留可编辑工作台清单。',
 '## 创作稿',settings.copy||'待补充','## 交付','提供可编辑 Remotion 工程、素材授权清单及渲染验证。预览仅供参考。',repo+'/tree/'+revision,$('#license').textContent]
 download('project',{'BRIEF.md':instructions.join('\n\n'),'SHOTBOOK.md':sheet,'project.json':JSON.stringify({studioId,revision,settings,audio,duration:end,shots},null,2)})
 msg('已打包 3 份文件。'+(audio?'请另外附上配音文件。':''))
}
function localKit(){
 const script=manager.replaceAll('__STUDIO__',studioId).replaceAll('__COMMIT__',revision)
 const files={'manager.cjs':script,'README.txt':[repo+'/tree/'+revision,$('#license').textContent,
 '解压到自选位置，保留此目录。需要 Git、Node.js 22+、Python 3.10+、FFmpeg、npm 和 Agent。Windows 需 Git Bash，建议 WSL。',
 'node manager.cjs install   安装 Codex 技能，Claude Code 追加 --claude',
 'node manager.cjs start   启动工作台，可追加已制作好的工程路径（非网页项目包）。按 Ctrl+C 停止。',
 'node manager.cjs uninstall   移除对应技能链接，确认工程已备份后可自行删除目录。',
 '首启会运行上游依赖安装脚本。语音对齐依赖和模型按需配置，详见上游 README。'].join('\n')}
 for(const action of ['install','start','uninstall'])files[action+'.cmd']='@echo off\r\ncd /d "%~dp0"\r\nnode manager.cjs '+action+'\r\npause\r\n'
 download('local',files)
}
function init(){
 document.title=$('#brand').textContent=talk?'Talkcraft':'Shotcraft'
 $('#brief').textContent=talk?'口播稿':'产品卖点与镜头要求'
 $('#copy').placeholder=talk?'粘贴口播稿，另附配音给 Agent':'描述产品、目标受众和希望展示的操作'
 $('#gallery').href=base;$('#source').href=repo
 $('#license').textContent=talk?'仅限非商业使用，商用须事先获得作者授权':'Apache 2.0 · 音效与 Remotion 另计许可'
 $('#audioRow').hidden=!talk
 for(const cat of new Set(cards.map(c=>c[2])))$('#group').add(new Option(cat,cat))
 for(const k of fields){
   if(typeof data[k]==='string')$('#'+k).value=data[k]
   $('#'+k).oninput=save
 }
 $('#search').oninput=$('#group').onchange=()=>filter()
 $('#stars').onclick=()=>{onlyStars=!onlyStars;filter(active)}
 $('#star').onclick=()=>{
   const id=active[0]
   if(favorites.has(id))favorites.delete(id);else favorites.add(id)
   save();if(onlyStars)filter(active)
   else{list.querySelector('[aria-pressed=true] i').textContent=favorites.has(id)?'★':String(cards.indexOf(active)+1).padStart(3,'0')
   $('#star').textContent=favorites.has(id)?'★':'☆';$('#star').setAttribute('aria-pressed',String(favorites.has(id)))}
 }
 for(const [selector,d] of [['#prev',-1],['#next',1]])$(selector).onclick=()=>showCard(filtered[(filtered.indexOf(active)+d+filtered.length)%filtered.length])
 $('#add').onclick=()=>{clips.push({id:active[0],seconds:4});draw();msg('已加入 '+active[1])}
 $('#export').onclick=project;$('#local').onclick=localKit
 $('#audio').onchange=()=>{
   const audio=$('audio'),file=$('#audio').files[0]
   if(audio.src)URL.revokeObjectURL(audio.src)
   audio.hidden=!file
   if(file)audio.src=URL.createObjectURL(file)
 }
 $('#import').onclick=()=>{
   let plan
   try{plan=JSON.parse(localStorage.getItem('tb.bench.film'))}catch{}
   if(!plan){msg('请在短片方案生成器中生成任务书，再点「发送到拼装台」。');return}
   if(($('#topic').value||$('#copy').value)&&!confirm('用拼装台方案替换当前片名、文稿和画幅？'))return
   $('#topic').value=plan.topic;$('#copy').value=plan.text;$('#ratio').value=plan.ratio
   save();msg('已导入方案。请核对画幅和镜头总时长。')
 }
 try{
   if(sessionStorage.getItem('tb.takeFilm')===studioId){
     sessionStorage.removeItem('tb.takeFilm')
     $('#import').click()
   }
 }catch{}
 filter();draw()
}
init()
