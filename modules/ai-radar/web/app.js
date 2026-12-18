'use strict'
const tabs=[...document.querySelectorAll('nav button')]
const feed=document.querySelector('#feed'), statusLine=document.querySelector('#status')
const endpoints=['hot-topics','items?limit=6','dailies/latest','weeklies/latest','monthlies/latest']
const pages=['hot','','daily','weekly','monthly']
const key='tb.radar.saved.v1'
let active=0, saved=[], waitUntil=0
const requests=new Map(), cache=new Map()
try{
  const list=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(list))saved=list.filter(x=>x?.title && safe(x.url))
  waitUntil=Number(sessionStorage.getItem('tb.radar.wait'))||0
}catch{}
function safe(value){
  try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}
}
function node(tag,text,cls=''){
  const el=document.createElement(tag)
  el.className=cls
  if(text)el.textContent=text
  return el
}
function link(text,url){
  if(!safe(url))return node('span',text)
  return Object.assign(node('a',text),{href:safe(url),target:'_blank',rel:'noopener noreferrer'})
}
function normalize(data){
  const r=data.report
  if(r)return [{title:r.lead?.title||r.headline||'阅读本期',url:r.links.aihot,
    summary:r.lead?.leadParagraph||r.overview,date:r.date||[r.periodStart,r.periodEnd].join(' — '),source:r.attribution?.name||'AIHOT'}]
  return data.items.slice(0,6).map(i=>({
    title:i.title,url:i.links.story||i.links.aihot,canonical:i.links.aihot,original:i.links.original,
    source:i.source?.name,summary:i.summary, count:i.sourceCount,
    date:new Date(i.latestAt||i.publishedAt||i.discoveredAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
  }))
}
async function request(path){
  const old=cache.get(path)
  if(old?.expires>Date.now())return old
  if(waitUntil>Date.now())throw Error('请求频繁，请稍后再试')
  const res=await fetch('https://aihot.news/api/v1/'+path,{
    headers:old?.etag?{'If-None-Match':old.etag}:{},signal:AbortSignal.timeout(18000),credentials:'omit'
  })
  if([429,503,566,567].includes(res.status)){
    const retry=res.headers.get('Retry-After')||'60'
    waitUntil=Math.max(Date.now()+(res.status>=566?3600000:60000),Number(retry)*1000+Date.now()||Date.parse(retry)||0)
    try{sessionStorage.setItem('tb.radar.wait',waitUntil)}catch{}
    throw Error('来源繁忙，请稍后再试')
  }
  if(!res.ok&&res.status!==304)throw Error('暂时无法读取本栏')
  const control=res.headers.get('Cache-Control')||''
  const ttl=Number(control.match(/s-maxage=(\d+)/)?.[1]||control.match(/max-age=(\d+)/)?.[1])
  const result=res.status===304?old:{rows:normalize(await res.json()),etag:res.headers.get('ETag')}
  result.expires=Date.now()+Math.max(60,ttl||60)*1000
  result.time=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})
  if(!control.includes('no-store'))cache.set(path,result)
  return result
}
function draw(rows){
  feed.replaceChildren()
  if(!rows.length)feed.append(node('p',active===5?'还没有收藏。点击资讯旁的「收藏」即可保存在此浏览器。':'本栏暂时没有内容。','empty'))
  rows.forEach((item,index)=>{
    const article=node('article'),body=node('div'),title=node('h2'),meta=node('div','','meta'),actions=node('div','','actions')
    title.append(link(item.title+' ↗',item.url))
    body.append(title)
    if(item.summary)body.append(node('p',item.summary))
    if(item.date)meta.append(node('span',item.date))
    if(item.count)meta.append(node('span',item.count+' 个来源'))
    if(item.original)meta.append(link((item.source||'原文')+' ↗',item.original))
    meta.append(link('AIHOT ↗',item.canonical||item.url))
    if(item.url!==item.canonical&&item.canonical)meta.append(link('事件追踪 ↗',item.url))
    body.append(meta)
    const star=node('button')
    function reflect(){
      const on=saved.some(x=>x.url===item.url)
      star.textContent=on?'★ 已收藏':'☆ 收藏'
      star.setAttribute('aria-pressed',String(on))
    }
    reflect()
    star.onclick=()=>{
      const next=star.getAttribute('aria-pressed')==='true'?saved.filter(x=>x.url!==item.url):
        [{...item,summary:undefined},...saved]
      try{localStorage.setItem(key,JSON.stringify(next))}catch{statusLine.textContent='无法写入浏览器收藏';return}
      saved=next
      if(active===5)show(5)
      else reflect()
    }
    const target=new URL('../../opuscar/web/index.html',location.href)
    target.hash=new URLSearchParams({topic:item.title,source:item.url}).toString()
    actions.append(star,Object.assign(node('a','短片选题 ↗'),{href:target.href,target:'_blank',rel:'noopener'}))
    article.append(node('span',String(index+1).padStart(2,'0'),'num'),body,actions)
    feed.append(article)
  })
}
async function show(index){
  active=index
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)))
  feed.replaceChildren()
  if(index===5){
    statusLine.textContent='本机 · '+saved.length+' 条'
    return draw(saved)
  }
  statusLine.textContent='正在读取…'
  const path=endpoints[index]
  try{
    if(!requests.has(path))requests.set(path,request(path).finally(()=>requests.delete(path)))
    const result=await requests.get(path)
    if(index!==active)return
    statusLine.textContent=result.time+' 读取'
    draw(result.rows)
  }catch(e){
    if(index!==active)return
    statusLine.textContent=waitUntil>Date.now()?'来源繁忙，请稍后再试':'连接失败'
    const retry=node('button','重新读取 ↻')
    retry.onclick=()=>show(index)
    const box=node('div','','empty')
    box.append(node('h2','暂时无法读取'+tabs[index].textContent),
      node('p','当前网络或来源站限制了访问。你仍可在来源站阅读，或查看本机收藏。'),
      link('打开 AIHOT '+tabs[index].textContent+' ↗','https://aihot.news/'+pages[index]),'　　 ',retry)
    feed.replaceChildren(box)
  }
}
tabs.forEach((tab,i)=>tab.onclick=()=>show(i))
show(0)
