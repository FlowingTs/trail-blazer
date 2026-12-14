'use strict';
{
  const $=id=>document.getElementById(id);
  const audio=$('audio'), seek=$('seek');
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const bars=Array.from({length:96},(_,i)=>{
    const bar=document.createElement('i');
    const wave=Math.sin(i*.35)+.58*Math.cos(i*1.43)+.28*Math.sin(i*4.91);
    bar.style.setProperty('--length',Math.min(100,9+48*Math.abs(wave))+'%');
    bar.style.setProperty('--speed',(.18+.52*Math.abs(Math.cos(i*3.48)))+'s');
    $('levels').append(bar);
    return bar;
  });
  function sync(){
    const duration=Number.isFinite(audio.duration)?audio.duration:0;
    const playing=!audio.paused;
    document.body.classList.toggle('playing',playing);
    $('play').setAttribute('aria-label',playing?'暂停':'播放');
    $('elapsed').textContent=clock(audio.currentTime);
    $('total').textContent=clock(duration);
    seek.disabled=!duration;
    seek.max=duration||1;
    seek.value=audio.currentTime;
    seek.setAttribute('aria-valuetext',clock(audio.currentTime)+' / '+clock(duration));
    const lit=duration?audio.currentTime/duration*bars.length:0;
    bars.forEach((bar,i)=>bar.classList.toggle('lit',i<lit));
  }
  $('play').onclick=()=>{
    if(audio.paused)audio.play().catch(()=>{$('message').textContent='无法播放，请检查音频格式。';});
    else audio.pause();
  };
  $('volume').oninput=e=>{audio.volume=Number(e.target.value);};
  seek.oninput=()=>{audio.currentTime=Number(seek.value);};
  for(const event of ['play','pause','loadedmetadata','timeupdate','ended','emptied'])audio.addEventListener(event,sync);
  sync();
  audio.hidden=true;
  $('transport').hidden=false;
}
