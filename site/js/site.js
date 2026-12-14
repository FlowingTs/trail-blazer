/* 公共页面控件。独立入口与预览共用。 */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const page = $('#main').dataset.page;
  const icons = {
    blocks:'M3 13h18v8H3zM5 13V10h4v3m6 0V10h4v3M6 6l10-4 2 5-10 4z',
    list:'M3 5h.5M3 12h.5M3 19h.5M8 5h13M8 12h13M8 19h13',
    launch:'M5 19 19 5M6 5h13v13',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a8 7 0 0 1 16 0v1',
    arrow:'M4 12h16m-7-7 7 7-7 7',
    moon:'M20.4 14A8.8 8.8 0 0 1 10 3.6 8.8 8.8 0 1 0 20.4 14Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    star:'m12 2.5 2.95 6.05 6.65.95-4.8 4.7 1.13 6.62L12 17.7l-5.93 3.12L7.2 14.2 2.4 9.5l6.65-.95Z',
    tool:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  };
  const icon = name => '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
  const links = [['index','工具箱'],['catalog','目录与下载'],['how','使用帮助'],['numbers','关于']];
  const nav = links.map(([key,label]) =>
    '<a href="/trail-blazer/site/'+key+'.html"'+(page===key?' aria-current="page"':'')+'>'+label+'</a>').join('');
  $('#top').innerHTML = `
    <div class="wrap bar">
      <a class="brand" href="/trail-blazer/site/index.html" aria-label="Trail Blazer 首页">
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <path fill="currentColor" d="M16 0C18 11 21 14 32 16C21 18 18 21 16 32C14 21 11 18 0 16C11 14 14 11 16 0Z"/>
        </svg>
        <img width="131" height="24" src="/trail-blazer/site/assets/logo.png" alt="Trail Blazer">
      </a>
      <nav aria-label="主导航">${nav}</nav>
      <div class="account">
        <button id="theme-btn" class="icon-button" type="button"></button>
        <span id="who-chip"></span>
        <button type="button" class="solid" id="login-btn"></button>
      </div>
    </div>`;
  $('#footer').innerHTML = `<div class="wrap foot"><span>© 2026 Trail Blazer</span>
    <a href="/trail-blazer/site/numbers.html">本机体验版</a>
    <a href="/trail-blazer/site/how.html#add">接入工具</a></div>`;
  document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
  const theme = $('#theme-btn');
  function themeLabel() {
    const dark = document.documentElement.dataset.theme === 'dark';
    theme.title = dark ? '切换到浅色' : '切换到深色';
    theme.setAttribute('aria-label',theme.title);
    theme.innerHTML = icon(dark?'sun':'moon');
  }
  theme.onclick = () => {
    const root=document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('tb.theme',root.dataset.theme); } catch {}
    themeLabel();
    window.dispatchEvent(new Event('tb:theme'));
  };
  themeLabel();

  const toastBox = document.createElement('div');
  toastBox.className = 'toast';
  toastBox.setAttribute('role','status');
  document.body.append(toastBox);
  let hide;
  function toast(msg) {
    clearTimeout(hide);
    toastBox.textContent = msg;
    hide = setTimeout(()=>toastBox.textContent='',3500);
  }
  const login = $('#login-btn');
  function paintWho() {
    const owner = window.TB.session().role === 'owner';
    $('#who-chip').textContent = owner ? '已登录':'游客';
    login.innerHTML = icon('person') + (owner ? '退出':'登录');
    login.title = owner ? '退出本机登录':'仅在当前浏览器体验登录';
    login.onclick = owner ? signOut : signIn;
  }
  function signIn() {
    try { window.TB.login('owner'); toast('已在本机登录，使用次数不限'); }
    catch { toast('无法保存本机身份，请检查浏览器存储设置'); }
  }
  function signOut() {
    try { window.TB.logout(); toast('已退出，恢复游客身份'); }
    catch { toast('未能退出，请检查浏览器存储设置'); }
  }
  window.addEventListener('tb:session',paintWho);
  window.addEventListener('pageshow',paintWho);
  paintWho();
  function showDetail() {
    const detail = document.getElementById(location.hash.slice(1));
    if (detail?.tagName==='DETAILS') {
      detail.open=true;
      detail.scrollIntoView();
    }
  }
  showDetail();
  window.addEventListener('hashchange', showDetail);
  window.SITE = {icon,toast};
})();
