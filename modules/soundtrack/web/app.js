'use strict';
{
  const $=id=>document.getElementById(id);
  const audio=$('audio');
  const message=$('message');
  const status=$('status');
  const queue=[];
  let current=-1;
  let url;
  const media=MediaControls.connect(audio,{
    play:resume, pause:()=>audio.pause(), stop:()=>{audio.pause();audio.currentTime=0;},
    previous:()=>select(current-1), next:()=>select(current+1)
  });
  function resume(){
    if(!url) return;
    audio.play().catch(error=>{
      if(error.name!=='AbortError') message.textContent='无法播放，请选择浏览器支持的音频文件。';
    });
  }
  function select(index) {
    if(!queue.length) return;
    current=(index+queue.length)%queue.length;
    const file=queue[current];
    if(url) URL.revokeObjectURL(url);
    audio.src=url=URL.createObjectURL(file);
    const name=file.name.replace(/\.[^.]+$/,'');
    $('title').textContent=name;
    media.metadata({song_name:name});
    message.textContent='共 '+queue.length+' 首 · 关闭工具后清空队列';
    [...$('tracks').children].forEach((row,i)=>row.firstChild.setAttribute('aria-current',String(current===i)));
    resume();
  }
  $('choose').onclick=()=>$('files').click();
  $('files').onchange=()=>{
    const start=queue.length;
    for(const file of $('files').files){
      if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|flac|wav|ogg|aac|opus)$/i.test(file.name)) continue;
      const index=queue.push(file)-1;
      const item=document.createElement('li');
      const play=document.createElement('button');
      play.textContent=file.name;
      play.onclick=()=>select(index);
      item.append(play);
      $('tracks').append(item);
    }
    $('files').value='';
    if(queue.length===start) {message.textContent='请选择音频文件。';return;}
    $('player').hidden=false;
    if(!start) select(0);
    else message.textContent='共 '+queue.length+' 首 · 关闭工具后清空队列';
  };
  $('next').onclick=()=>select(current+1);
  $('previous').onclick=()=>select(current-1);
  audio.onplay=()=>media.state(true);
  audio.onpause=()=>media.state(false);
  audio.onloadedmetadata=audio.onseeked=()=>media.position();
  audio.onended=()=>{if(current+1<queue.length) select(current+1);};
  audio.onerror=()=>{message.textContent='无法播放此文件，请尝试其他格式。';};
  window.addEventListener('pagehide',event=>{if(!event.persisted&&url) URL.revokeObjectURL(url);});

  function showApp(base){
    audio.pause();
    media.clear();
    $('expand').href=base;
    $('app').src=base;
    $('online').hi}
