const $=s=>document.querySelector(s)
const groups={skills:'Skills',mcp:'MCP',aigc:'AIGC'}
const periods={day:'日榜',week:'周榜',month:'月榜',all:'总榜',rise:'潜力榜'}
const labels={day:'昨日新增',week:'近 7 天新增',month:'近 30 天新增',all:'累计',rise:'近 7 天新建 · 日均新增'}
const base=$('#source').href
const cacheKey='tb.skills-daily.v1'
let latest=snapshot, group='skills', period='day'
try{
  const saved=JSON.parse(localStorage.getItem(cacheKey))
  if(saved?.date>=snapshot.date && saved.boards?.['skills-day']?.length) latest=saved
}catch{}
let report=latest
function el(tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function tabs(selector,items,choose){
  for(const [key,title] of Object.entries(items)){
    const button=el('button',title)
    button.dataset.key=key
    button.onclick=()=>{
      choose(key)
      $('input').value=''
      render()
    }
    $(selector).append(button)
  }
}
tabs('#groups',groups,key=>group=key)
tabs('#periods',periods,key=>period=key)
function row(item,rank,key,search){
  const [domain,range]=key.split('-')
  const link=el('a','')
  link.href='https://github.com/'+item.repo
  link.target='_blank'
  link.rel='noopener noreferrer'
  const body=el('div','')
  const [owner,name]=item.repo.split('/')
  const title=el('strong',name)
  title.prepend(el('span',owner+' / '))
  body.append(title)
  if(item.note) body.append(el('p',item.note))
  const stats=el('b',item.value+(range==='rise'?'/天':''))
  stats.append(el('small',range==='all'?'★ Stars':item.stars?'★ '+item.stars:'Star 增量'))
  link.append(el('i',String(rank).padStart(2,'0')),body,stats,el('span','↗'))
  if(search) body.prepend(el('small',groups[domain]+' · '+periods[range]))
  return link
}
function render(){
  const query=$('input').value.trim().toLowerCase()
  for(const b of document.querySelectorAll('nav button'))
    b.setAttribute('aria-pressed',!query && [group,period].includes(b.dataset.key))
  const list=$('section')
  list.replaceChildren()
  for(const [key,items] of Object.entries(report.boards)){
    if(!query && key!==group+'-'+period) continue
    items.forEach((item,i)=>{
      if(!query || (item.repo+' '+(item.note||'')).toLowerCase().includes(query))
        list.append(row(item,i+1,key,query))
    })
  }
  $('#caption').textContent=query?'本期匹配 '+list.childElementCount+' 条':labels[period]+' Star'+(period==='all'&&group==='skills'?' · 近一年新建':'')
  if(!list.children.length) list.append(el('p',query?'没有匹配的项目，试试仓库名或作者名。':'本期暂无上榜项目。'))
}
function dates(){
  const select=$('#date')
  select.replaceChildren(new Option('最新 · '+latest.date,''))
  for(const date of [...new Set([...latest.archive,report.date])].sort().reverse())
    if(date<latest.date) select.add(new Option(date,date))
  select.value=report.date===latest.date?'':report.date
  $('#source').href=base+(select.value?'archive/'+select.value+'.html':'')
}
async function load(date){
  $('#refresh').disabled=$('#date').disabled=true
  $('#status').textContent='正在更新…'
  try{
    const response=await fetch(base+(date?'archive/'+date+'.html':''),{
      signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer',credentials:'omit',cache:'no-cache'
    })
    if(!response.ok) throw Error()
    const data=readDaily(await response.text())
    if(date?data.date!==date:data.date<latest.date) throw Error()
    if(!date){
      latest=data
      try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
    }
    report=data
    $('#status').textContent=date?'往期日报':'已同步'
  }catch{
    if(!date) report=latest
    $('#status').textContent='更新失败 · 显示 '+report.date+' 数据'
  }finally{
    dates()
    render()
    $('#refresh').disabled=$('#date').disabled=false
  }
}
$('input').oninput=render
$('#date').onchange=()=>load($('#date').value)
$('#refresh').onclick=()=>load($('#date').value)
dates()
render()
load('')
