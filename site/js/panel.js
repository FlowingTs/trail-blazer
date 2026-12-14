/* 工具只通过 bridge 发送状态。面板不会读取、持久化工具正文。 */
(() => {
  'use strict';
  const panel = document.createElement('dialog');
  panel.id = 'panel';
  panel.setAttribute('aria-labelledby', 'panel-title');
  panel.innerHTML = `
    <div class="panel-bar">
      <strong id="panel-title"></strong>
      <span id="panel-status" role="status"></span>
      <button type="button" id="panel-login" class="solid" title="仅在本机登录">登录</button>
      <a id="panel-open" target="_blank" rel="noopener" title="在新窗口打开空白工具，不会带入当前输入">新窗口</a>
      <button type="button" id="panel-close" autofocus>关闭</button>
    </div>
    <iframe id="panel-frame" title="工具"></iframe>`;
  document.body.append(panel);
  const get = id => panel.querySelector(id);
  const frame = get('#panel-frame');
  const login = get('#panel-login');
  let dirty = false;
  let opener;
  function send(type, value) {
    if (panel.open) frame.contentWindow?.postMessage({channel:'tb', type, value}, location.origin);
  }
  function sync() {
    login.hidden = window.TB.session().role === 'owner';
    get('#panel-status').textContent = login.hidden ? '已登录' : '';
    send('session');
  }
  function open(mod) {
    if (panel.open) return;
    opener = document.activeElement;
    dirty = false;
    panel.classList.toggle('workspace',mod.source?.kind==='hybrid');
    get('#panel-title').textContent = frame.title = mod.name;
    get('#panel-open').href = mod.entry;
    frame.src = mod.entry;
    panel.showModal();
    document.body.classList.add('locked');
    sync();
    get('#panel-close').focus();
  }
  function close() {
    if (!panel.open) return;
    if (dirty && !window.confirm('还有未复制的内容。关闭工具会清空输入，确定关闭吗？')) return;
    panel.close();
    frame.src = 'about:blank';
    document.body.classList.remove('locked');
    if (opener?.isConnected) opener.focus({preventScroll:true});
    window.dispatchEvent(new Event('tb:closed'));
  }
  frame.addEventListener('load', () => send('theme', document.documentElement.dataset.theme));
  login.onclick = () => {
    try { window.TB.login('owner'); }
    catch { get('#panel-status').textContent = '无法保存本机身份'; return; }
    get('#panel-close').focus();
  };
  get('#panel-close').onclick = close;
  panel.addEventListener('cancel', e => { e.preventDefault(); close(); });
  window.addEventListener('message', e => {
    if (!panel.open || e.origin !== location.origin || e.source !== frame.contentWindow ||
        e.data?.channel !== 'tb') return;
    if (e.data.type === 'close') close();
    if (e.data.type === 'dirty') dirty = e.data.value === true;
  });
  window.addEventListener('tb:session', sync);
  window.addEventListener('tb:theme', () => send('theme', document.documentElement.dataset.theme));
  window.Panel = { open };
})();
