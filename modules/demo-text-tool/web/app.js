'use strict';

{
  if (window.TB?.embedded) document.querySelector('h1').textContent='编辑文本';
  const input = document.getElementById('input');
  const note = document.getElementById('note');
  const quotaEl = document.getElementById('quota');

  const sChars = document.getElementById('s-chars');
  const sNoWs = document.getElementById('s-nows');
  const sLines = document.getElementById('s-lines');
  const sUnique = document.getElementById('s-unique');

  // ---------- 统计 ----------

  const graphemes = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;

  function charCount(value) {
    if (!graphemes || !/[^\x00-\x7f]/.test(value)) return Array.from(value).length;
    let n = 0;
    for (const part of graphemes.segment(value)) n++;
    return n;
  }

  function lines() {
    return input.value.length ? input.value.split(/\r?\n/) : [];
  }

  function updateStats() {
    const v = input.value;
    sChars.textContent = String(charCount(v));
    sNoWs.textContent = String(charCount(v.replace(/\s/g, '')));
    const ls = lines();
    sLines.textContent = String(ls.length);
    sUnique.textContent = String(new Set(ls).size);
  }

  const pending = () => window.TB?.setDirty?.(input.value.length > 0);
  input.addEventListener('input', () => {
    pending();
    updateStats();
  });

  // ---------- 额度 ----------
  // 铁律：可选链 + await。安装包里没有 bridge，这里会安静跳过。

  async function spend(n) {
    const res = await window.TB?.consume?.(n);
    if (res && !res.ok) {
      if (res.reason === 'unavailable') say('暂时读不到工具信息，请重试。', true);
      else if (res.reason === 'storage_unavailable') say('无法保存使用次数，请检查浏览器存储设置。', true);
      else say(window.TB?.embedded
        ? '今天的次数已用完。点击上方「登录」即可继续，文字会保留。'
        : '今天的次数已用完。请先复制文字，再到工具箱登录。', true);
      return false;
    }
    if (res && Number.isFinite(res.remaining)) {
      say(`还剩 ${res.remaining} 次（游客额度）`);
    }
    return true;
  }

  let noteTimer = null;
  function say(msg, warn) {
    note.textContent = msg;
    note.classList.toggle('warn', !!warn);
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      note.textContent = '';
      note.classList.remove('warn');
    }, warn ? 10000 : 3600);
  }

  async function paintQuota() {
    const q = await window.TB?.quotaOf?.();
    if (!q || !Number.isFinite(q.limit)) return;
    quotaEl.hidden = false;
    const who = window.TB?.session?.();
    quotaEl.textContent =
      who && who.role === 'owner'
        ? '已登录：不限次'
        : `游客额度：今天还剩 ${q.remaining} / ${q.limit} 次`;
  }

  // ---------- 操作 ----------

  const OPS = {
    upper: (t) => t.toUpperCase(),
    lower: (t) => t.toLowerCase(),
    dedupe: (t) => {
      const seen = new Set();
      return t
        .split(/\r?\n/)
        .filter((line) => {
          if (seen.has(line)) return false;
          seen.add(line);
          return true;
        })
        .join('\n');
    },
    sort: (t) => t.split(/\r?\n/).sort((a, b) => a.localeCompare(b, 'zh')).join('\n'),
    reverse: (t) => t.split(/\r?\n/).sort((a,b)=>b.localeCompare(a,'zh')).join('\n'),
    trim: (t) => t.split(/\r?\n/).filter((line) => line.trim() !== '').join('\n'),
  };

  const modes = {count:[],case:['upper','lower'],dedupe:['dedupe','trim'],sort:['sort','reverse']};
  const tabs = document.querySelectorAll('[data-mode]');
  function activate(key) {
    const mode = Object.hasOwn(modes,key) ? key : '';
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.mode===mode));
    for (const btn of document.querySelectorAll('[data-op]')) {
      const op=btn.dataset.op;
      btn.hidden=!!mode && !['copy','clear'].includes(op) && !modes[mode].includes(op);
    }
    document.body.dataset.mode=mode;
  }
  tabs.forEach(tab=>tab.onclick=()=>activate(tab.dataset.mode));
  activate(location.hash.slice(1));

  function replaceValue(next) {
    input.value = next;
    pending();
    updateStats();
  }

  document.querySelectorAll('.actions .btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const op = btn.dataset.op;

      if (op === 'clear') {
        if (input.value && !window.confirm('确定清空输入框中的文字吗？')) return;
        replaceValue('');
        say('已清空');
        return;
      }

      if (op === 'copy') {
        if (!input.value) return say('没有内容可复制', true);
        try {
          await navigator.clipboard.writeText(input.value);
          window.TB?.setDirty?.(false);
          say('已复制到剪贴板');
        } catch {
          input.select();
          say('按 Ctrl+C 复制（浏览器不让直接写剪贴板）', true);
        }
        return;
      }

      const fn = OPS[op];
      if (!fn) return;
      if (!input.value) return say('先粘点文本进来', true);

      // 额度在这儿扣：一次转换算一次
      if (!(await spend(1))) return;

      replaceValue(fn(input.value));
      await paintQuota();
    });
  });

  window.addEventListener('tb:session', () => {
    say(window.TB?.session?.().role === 'owner' ? '已登录，可以继续处理。' : '已切换为游客。');
    paintQuota();
  });
  window.addEventListener('tb:quota', paintQuota);
  window.addEventListener('focus', paintQuota);

  updateStats();
  paintQuota();
}
