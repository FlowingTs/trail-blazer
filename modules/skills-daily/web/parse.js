// Only read text fields. Never mount remote markup or load its resources.
function readDaily(html) {
  const date=html.match(/<title>Skills Daily · (\d{4}-\d\d-\d\d)/)?.[1]
  const archive=[...new Set(Array.from(html.matchAll(/href="archive\/(\d{4}-\d\d-\d\d)\.html"/g),m=>m[1]))]
  const boards={}
  const panels=html.split(/data-(rise-)?panel="(skills|mcp|aigc)(?:-(day|week|month|all))?"/)
  for(let i=1;i<panels.length;i+=4){
    const key=panels[i+1]+'-'+(panels[i]?'rise':panels[i+2])
    const rows=boards[key]=[]
    for(const [,repo,body] of panels[i+3].split('</section>')[0].matchAll(/<a href="https:\/\/github\.com\/([\w-]+\/[\w.-]+)"[^>]*>([\s\S]*?)<\/a>/g)){
      const value=body.match(/class="(?:leader-fig|entry-fig|rise-num)">([+\d.,kKmM-]+)</)?.[1]
      if(!value || repo.endsWith('/..') || repo.endsWith('/.')) continue
      const meta=body.match(/class="(?:entry|rise)-meta">([^<]+)/)?.[1]||''
      const stars=meta.match(/([\d.,kKmM]+) star/)?.[1]||''
      const note=body.match(/class="(?:leader|entry|rise)-note">([^<]+)/)?.[1]||''
      rows.push({repo,value,stars,note:note.replaceAll('&amp;','&').replaceAll('&quot;','"')})
    }
    if(!rows.length && !panels[i+3].includes('class="col-count">0')) throw Error('未识别的榜单')
  }
  if(!date || Object.keys(boards).length!==15 || !boards['skills-day'].length) throw Error('日报格式变化')
  return {date,archive,boards}
}
if(typeof module!=='undefined') module.exports=readDaily
