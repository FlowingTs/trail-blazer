'use strict';
function drafts(s,b){
 const {topic,times,beats,special}=outline(s,b);
 const context=[topic,s.cn,b.dur+' 秒',b.ratio,b.sound].join(' · ');
 const notes=b.notes||'素材待确认，请补充来源与授权。';
 const treatment=[
  '# 创作方案草稿 · '+context,
  '## 观众与重点',b.aud||'普通观众，首次接触本主题',notes,
  '## 叙事选择',
  '1. 从细节设问，逐步揭示「'+topic+'」的变化。适合首次接触该题材的观众。',
  '2. 先展示结果，再倒叙关键动作。开场信息更直接，需提前准备有说服力的结果画面。',
  '3. 并列两种状态，交替呈现差异。需要两组可比的材料。',
  '暂选第一种，让首尾重复的细节串起四段。请结合素材与观众重新判断。',
  '## 画面与节奏',s.dir+'。'+craft[s.cat],special,
  ...beats.map((v,i)=>times[i]+'–'+times[i+1]+' 秒 · '+v),
  '## 制作前确认','补齐真实主体、色板、关键事实和素材授权。对照任务书确认交付范围。'
 ];
 const board=['# 分镜表草稿 · '+context,'素材和限制　'+notes,'每段可拆分为多镜。细化后核对起止时间连续、声音与画面同步。'];
 for(let i=0;i<4;i++){
   board.push('## 0'+(i+1)+'　'+times[i]+'–'+times[i+1]+' 秒 · '+['特写','全景','中近景','特写'][i],
    '画面与动作　'+beats[i],
    '转场　'+['匹配主体轮廓切至全景','沿动作方向切入细节','动作完成后切回开场构图','保持画面至结束'][i],
    '声音　'+b.sound+'。'+['引出主题','交代背景','突出关键变化','留出收束时间'][i]+'。',
    '所需素材　'+['开场细节','环境全貌','变化过程','结尾对照画面'][i]+'。文件名、来源和授权待核实。');
 }
 return {'BRIEF.md':plan(s,b),'TREATMENT.md':treatment.join('\n\n'),'STORYBOARD.md':board.join('\n\n')};
}

// ZIP store method. File names are fixed ASCII strings, contents are UTF-8.
function archive(files){
 const bytes=new TextEncoder(),local=[],directory=[];
 let offset=0,size=0;
 const u16=n=>[n&255,n>>>8&255], u32=n=>[...u16(n),...u16(n>>>16)];
 for(const [key,text] of Object.entries(files)){
   const name=bytes.encode(key),body=bytes.encode(text);
   let crc=-1;
   for(const byte of body){
     crc^=byte;
     for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
   }
   const fields=[20,0,0,8,0,0,0,0,33,0,...u32(~crc),...u32(body.length),...u32(body.length),...u16(name.length),0,0];
   const header=Uint8Array.of(80,75,3,4,...fields,...name);
   const entry=Uint8Array.of(80,75,1,2,20,0,...fields,...Array(10).fill(0),...u32(offset),...name);
   local.push(header,body);
   directory.push(entry);
   offset+=header.length+body.length;
   size+=entry.length;
 }
 const n=u16(directory.length);
 return new Blob([...local,...directory,Uint8Array.of(80,75,5,6,0,0,0,0,...n,...n,...u32(size),...u32(offset),0,0)],{type:'application/zip'});
}
