/**
 * bridge.js —— 模块与站之间的唯一通道
 *
 * 站加载它，为自己判断"能不能下载"；
 * 模块加载它，为自己判断"还能不能用、要不要登录"。
 *
 * 引入方式（模块里）：
 *   <script src="../../../site/js/bridge.js" data-module="<你的id>"></script>
 *
 * 调用铁律：可选链 + await
 *   const res = await window.TB?.consume?.(1);
 *   if (res && !res.ok) { ... }        // 安装包里 res 是 undefined，安静跳过
 *
 * ⚠️ 下面三处标了 [阶段0] 的实现是脚手架，不是权限控制。见 ADR 0004。
 */

(function () {
  'use strict';

  const SESSION_KEY = 'tb.session';
  const QUOTA_PREFIX = 'tb.quota.';
  // 阶段 0 站点固定在根路径；阶段 1 换成服务端接口时一并改这里
  const REGISTRY_URL = '/trail-blazer/site/modules.json';

  const moduleId = (document.currentScript && document.currentScript.dataset.module) || null;

  const embedded = !!moduleId && window.parent !== window && location.protocol !== 'file:';
  function tellHost(type, value) {
    if (embedded) window.parent.postMessage({ channel: 'tb', type, value }, location.origin);
  }
  function setDirty(value) { tellHost('dirty', !!value); }

  function changed() { window.dispatchEvent(new Event('tb:session')); }
  addEventListener('storage', e => {
    if (!e.key || e.key === SESSION_KEY) changed();
    else if (e.key.startsWith(QUOTA_PREFIX)) window.dispatchEvent(new Event('tb:quota'));
  });

  if (embedded) {
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault();
        tellHost('close');
      }
    });
    addEventListener('message', e => {
      if (e.source !== parent || e.origin !== location.origin || e.data?.channel !== 'tb') return;
      if (e.data.type === 'session') changed();
      if (e.data.type === 'theme') document.documentElement.dataset.theme = e.data.value;
    });
  }

  let registryPromise = null;

  function validTool(m) {
    if (!m || ![m.id,m.name,m.version,m.entry,m.summary].every(v => typeof v==='string' && v.trim()))
      return false;
    if (m.guestQuota != null && !(Number.isSafeInteger(m.guestQuota.limit) && m.guestQuota.limit>=0))
      return false;
    if (m.shortcuts != null && (!Array.isArray(m.shortcuts) ||
        !m.shortcuts.every(s=>s && [s.id,s.name,s.summary,s.cover].every(v=>typeof v==='string' && v.trim()))))
      return false;
    if (m.source!=null && (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(m.source.repo) ||
        m.source.notice!=='/trail-blazer/modules/'+m.id+'/web/vendor/LICENSE.txt')) return false;
    if (m.usage!=null && !Array.isArray(m.usage)) return false;
    const d=m.download;
    return d==null || (typeof d.available==='boolean' && (!d.available ||
      (typeof d.url==='string' && !!d.url && typeof d.version==='string' &&
       Array.isArray(d.platforms) && Number.isSafeInteger(d.size) && d.size>0)));
  }

  function registry(refresh = false) {
    if (!registryPromise || refresh) {
      registryPromise = fetch(REGISTRY_URL, {cache:'no-store'})
        .then(async r => {
          if (!r.ok) throw Error('列表暂时不可用');
          const data = await r.json();
          if (!Array.isArray(data?.modules) ||
              !data.modules.every(validTool)) {
            throw Error('列表格式有误');
          }
          return data;
        })
        .catch(err => { registryPromise = null; throw err; });
    }
    return registryPromise;
  }
  if (!moduleId) window.loadToolList = registry;

  // ---------- 身份 ----------

  // [阶段0] 假登录：值存在本地，谁都能改。只用于把流程走通，不构成权限控制。
  function session() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.role) return { role: parsed.role, at: parsed.at || null };
    } catch {
      /* 坏数据当游客 */
    }
    return { role: 'guest', at: null };
  }

  // [阶段0] 本地切换身份，阶段 1 换成服务端登录接口
  function login(role) {
    const target = role === 'owner' ? 'owner' : 'guest';
    localStorage.setItem(SESSION_KEY, JSON.stringify({ role: target, at: Date.now() }));
    changed();
    return session();
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    changed();
    return session();
  }

  // ---------- 额度 ----------

  function todayKey() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function usedToday(id) {
    let raw;
    try { raw = localStorage.getItem(QUOTA_PREFIX + id + '.' + todayKey()); }
    catch { return 0; }
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  async function quotaRule(id) {
    if (location.protocol === 'file:') return null;
    const reg = await registry();
    const found = (reg.modules || []).find((m) => m.id === id);
    return (found && found.guestQuota) || null; // null = 不限
  }

  async function consume(n, id) {
    const targetId = id || moduleId;
    const count = Number.isFinite(n) && n > 0 ? n : 1;

    if (!targetId) return { ok: true, remaining: null };

    const who = session();
    if (who.role === 'owner') return { ok: true, remaining: null };

    let rule;
    try { rule = await quotaRule(targetId); }
    catch { return { ok:false, reason:'unavailable' }; }
    if (!rule || !Number.isFinite(rule.limit)) return { ok: true, remaining: null };

    const used = usedToday(targetId);
    if (used + count > rule.limit) {
      return { ok: false, remaining: 0, reason: 'guest_quota_exceeded', who };
    }

    // [阶段0] 本地计数，清缓存归零。阶段 1 由服务端裁定。
    try { localStorage.setItem(QUOTA_PREFIX + targetId + '.' + todayKey(), String(used + count)); }
    catch { return { ok: false, reason: 'storage_unavailable', who }; }
    return { ok: true, remaining: rule.limit - used - count, who };
  }

  async function quotaOf(id) {
    const targetId = id || moduleId;
    if (!targetId) return null;
    const used = usedToday(targetId);
    let rule;
    try { rule = await quotaRule(targetId); }
    catch { return null; }
    if (!rule || !Number.isFinite(rule.limit)) return { limit: null, used: 0, remaining: null };
    return { limit: rule.limit, used, remaining: Math.max(0, rule.limit - used) };
  }

  // ---------- 下载 ----------

  // [阶段0] 只查本地角色：只要本地写着 owner 就放行。不构成下载权限控制。
  function canDownload(id) {
    const who = session();
    if (who.role === 'owner') return { ok: true, reason: null, who };
    return { ok: false, reason: 'login_required', who };
  }

  window.TB = {
    version: '0.1.0',
    stage: 0,
    moduleId,
    session,
    login,
    logout,
    consume,
    quotaOf,
    setDirty,
    embedded,
    canDownload,
  };
})();
