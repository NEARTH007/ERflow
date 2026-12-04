/* =========================================================================
   assets/js/core.js — ส่วนกลางที่ทุกหน้าใช้ร่วมกัน
     Manual.util    : $, $$, esc, md, fmt, clamp, store, toast
     Manual.Role    : สถานะบทบาท (จำค่า, ?role=, sync ข้ามแท็บ, subscribe)
     Manual.shell() : เมนูข้าง + ตัวเลือกบทบาท + ค้นหา Ctrl+K + เมนูมือถือ + แถบอ่าน
     Manual.search  : ระบบค้นหา (หน้าใดก็ add รายการเข้ามาได้)
     Manual.heroBackdrop(canvas) : พื้นหลังส่วนหัวแบบเคลื่อนไหว
   โหลดก่อนสคริปต์อื่นทุกตัว ยกเว้น data/*.js
   ========================================================================= */
window.Manual = window.Manual || {};
(function (M) {
  'use strict';

  /* ---------------- utilities ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** markdown แบบย่อ: escape ก่อนเสมอ แล้วค่อยแปลง **b**, `code`, [text](url) */
  const md = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\(((?:https?:\/\/|\.?\/|#|chapter\.html)[^)\s]*)\)/g, '<a href="$2">$1</a>');
  const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'er-manual:';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode / sandbox */ } },
  };
  function toast(msg) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1900);
  }
  const chapterUrl = id => 'chapter.html?id=' + encodeURIComponent(id);
  const chapterById = id => (M.CHAPTERS || []).find(c => c.id === id);
  M.util = { $, $$, clamp, esc, md, fmt, reduceMotion, store, toast, chapterUrl, chapterById };

  /* ---------------- ROLE ---------------- */
  const Role = {
    current: 'all',
    subs: [],
    name(id) { return ((M.ROLES || []).find(r => r.id === id) || {}).name || id; },
    parent(id) { return ((M.ROLES || []).find(r => r.id === id) || {}).parent || ''; },
    related(a, b) {
      const ancestorOf = (child, ancestor) => {
        let parent = this.parent(child);
        while (parent) { if (parent === ancestor) return true; parent = this.parent(parent); }
        return false;
      };
      return a === b || ancestorOf(a, b) || ancestorOf(b, a);
    },
    /** roles ว่าง หรือมี 'all' = ทุกคนเห็น */
    match(roles, role = this.current) { return role === 'all' || !roles || !roles.length || roles.includes('all') || roles.some(tag => this.related(tag, role)); },
    /** เป็นของบทบาทนี้ "โดยเฉพาะ" (ไม่นับ all) — ใช้ไฮไลต์ "สำหรับคุณ" */
    mine(roles, role = this.current) { return role !== 'all' && !!roles && roles.some(tag => this.related(tag, role)); },
    init() {
      const q = new URLSearchParams(location.search).get('role');
      const valid = id => (M.ROLES || []).some(r => r.id === id);
      this.current = valid(q) ? q : (valid(store.get('role')) ? store.get('role') : 'all');
      if (valid(q)) store.set('role', q);
      document.documentElement.dataset.role = this.current;
      addEventListener('storage', e => {              // เปลี่ยนในแท็บอื่น → แท็บนี้ตาม
        if (e.key === KEY + 'role' && e.newValue) this.set(JSON.parse(e.newValue), { quiet: true, noStore: true });
      });
    },
    set(role, opt = {}) {
      if (role === this.current && !opt.force) return;
      this.current = role;
      if (!opt.noStore) store.set('role', role);
      document.documentElement.dataset.role = role;
      try {                                            // ให้ลิงก์ที่ copy ไปมีบทบาทติดไปด้วย
        const u = new URL(location.href);
        role === 'all' ? u.searchParams.delete('role') : u.searchParams.set('role', role);
        history.replaceState(null, '', u);
      } catch { /* sandbox */ }
      this.subs.forEach(f => f(role));
      if (!opt.quiet) toast('แสดงสำหรับ: ' + this.name(role));
    },
    /** ลงทะเบียน callback — ถูกเรียกทันทีหนึ่งครั้ง และทุกครั้งที่เปลี่ยนบทบาท */
    on(fn) { this.subs.push(fn); fn(this.current); },
  };
  M.Role = Role;

  /* ---------------- SEARCH ---------------- */
  const search = {
    items: [],
    add(list) { this.items.push(...list); },
    open() {
      const d = $('#search'); if (!d) return;
      d.showModal(); $('#q').value = ''; this.run(); $('#q').focus();
    },
    run() {
      const q = $('#q').value.trim().toLowerCase(), all = $('#qAll').checked;
      this.hits = this.items
        .filter(x => !q || (x.title + ' ' + (x.text || '')).toLowerCase().includes(q))
        .map(x => ({ ...x, ok: Role.match(x.roles) }))
        .filter(x => all || x.ok)
        .sort((a, b) => (b.ok - a.ok) || ((b.weight || 0) - (a.weight || 0)))
        .slice(0, 40);
      this.sel = 0;
      const rx = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
      const hl = s => rx ? esc(s).replace(rx, m => `<mark>${m}</mark>`) : esc(s);
      $('#results').innerHTML = this.hits.length
        ? this.hits.map((h, i) => `<li><button type="button" role="option" data-k="${i}" class="${h.ok ? '' : 'other'}" aria-selected="${i === 0}">${hl(h.title)}<small>${esc(h.where || '')}${h.ok ? '' : ' · บทบาทอื่น'}</small></button></li>`).join('')
        : '<li class="empty">ไม่พบ ลองติ๊ก "รวมของบทบาทอื่น"</li>';
    },
    pick(i) { const h = this.hits && this.hits[i]; if (!h) return; $('#search').close(); h.go(); },
  };
  M.search = search;

  /* ---------------- SHELL: เมนูข้าง + ค้นหา + มือถือ ---------------- */
  M.GROUP_SVG = {
    start: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/></svg>',
    patient: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.5" cy="8" r="3.5"/><path d="M3 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M18.5 8v6M15.5 11h6"/></svg>',
    assessment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5V3.5h6v1"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/></svg>',
    treatment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v5a4 4 0 0 0 8 0V3"/><path d="M10 12v2.5a5 5 0 0 0 10 0V12"/><circle cx="20" cy="10" r="2"/></svg>',
    disposition: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h9"/></svg>',
    quality: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><rect x="6" y="11" width="3" height="6" rx="1"/><rect x="11" y="7" width="3" height="10" rx="1"/><rect x="16" y="13" width="3" height="4" rx="1"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  };
  M.GROUP_ICON = M.GROUP_SVG;
  M.shell = function ({ currentId } = {}) {
    Role.init();
    const side = $('#sidebar');
    side.innerHTML = `
      <a class="brand brand-v2" href="index.html" aria-label="คู่มือการใช้งาน HOSxP ER — หน้าแรก"><span class="bv-logo" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff"/><path d="M4 23h6l2-4 3 8 3-12 2 8h8" fill="none" stroke="#7ff0e0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/></svg></span><span class="bv-text"><b>HOSxP ER</b><small>คู่มือการใช้งาน</small></span><span class="bv-tag">v1.0</span></a>
      <a class="side-home${currentId ? '' : ' is-on'}" href="index.html"${currentId ? '' : ' aria-current="page"'}><span class="sh-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.6 12 3.8l8.5 6.8V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg></span><span>หน้าแรก</span><small>ภาพรวมคู่มือ</small></a>
      <button class="side-btn" id="openSearch" type="button"><span aria-hidden="true">⌕</span> ค้นหาในคู่มือ</button>
      <div class="role-pick" role="group" aria-label="แสดงสำหรับบทบาท"><span class="rp-label">แสดงสำหรับ</span>
        <div class="rp-main">${M.ROLES.filter(r => !r.parent).map(r => `<button type="button" class="rp-btn" data-role="${r.id}" aria-pressed="false">${r.id === 'all' ? '<span class="rp-av rp-all"><img src="assets/images/roles/er_nurse.png" alt=""><img src="assets/images/roles/er_doctor.png" alt=""></span>' : `<span class="rp-av"><img src="assets/images/roles/${r.id}.png" alt=""></span>`}<span>${esc(r.id === 'all' ? 'ทั้งหมด' : r.name.replace(' ER', ''))}</span></button>`).join('')}</div>
        <div class="rp-sub" hidden>${M.ROLES.filter(r => r.parent === 'er_nurse').map(r => `<button type="button" class="rp-chip" data-role="${r.id}" aria-pressed="false">${esc(r.name.replace('พยาบาล', '').trim() || r.name)}</button>`).join('')}</div>
      </div>
      <div class="nav-prog"><div class="np-row"><span>เนื้อหาพร้อมใช้</span><b>${(M.READY || []).length}/${M.CHAPTERS.length} บท</b></div><span class="np-bar"><i style="width:${Math.round((M.READY || []).length / M.CHAPTERS.length * 100)}%"></i></span></div>
      <div class="nav-count" id="navCount" aria-live="polite"></div>
      <nav id="nav" aria-label="บทในคู่มือ">${M.GROUPS.map((g, gi) => {
        const items = M.CHAPTERS.filter(c => c.group === g.id);
        if (!items.length) return '';
        return `<div class="nav-group" data-group="${g.id}"><button class="ng-head g${gi % 7}" type="button" aria-expanded="true"><span class="ng-ic" aria-hidden="true">${M.GROUP_ICON[g.id] || '＋'}</span><span class="ng-t">${esc(g.title)}</span><span class="ng-n">${items.length}</span><span class="ng-chev" aria-hidden="true"></span></button><ul>${items.map(c =>
          `<li data-roles="${c.roles.join(' ')}" class="${(M.READY || []).includes(c.id) ? 'is-ready' : 'is-draft'}"><a href="${chapterUrl(c.id)}" ${c.id === currentId ? 'aria-current="page"' : ''}><span class="nv-dot" aria-hidden="true"></span><span class="nv-t">${esc(c.title)}</span>${(M.READY || []).includes(c.id) ? '' : '<span class="nv-soon">เร็ว ๆ นี้</span>'}</a></li>`).join('')}</ul></div>`;
      }).join('')}</nav>`;
    $$('.role-pick [data-role]').forEach(b => b.addEventListener('click', () => {
      const r = b.dataset.role;
      // กดบทบาทย่อยที่เลือกอยู่ซ้ำ = กลับไปพยาบาล ER
      Role.set(b.classList.contains('rp-chip') && b.getAttribute('aria-pressed') === 'true' ? 'er_nurse' : r);
    }));

    // เลื่อนเมนูข้างให้เห็นบทที่เปิดอยู่
    setTimeout(() => { const cur = $('#nav a[aria-current="page"]'); if (cur && side.scrollHeight > side.clientHeight) { const r = cur.getBoundingClientRect(), sr = side.getBoundingClientRect(); if (r.top < sr.top || r.bottom > sr.bottom) side.scrollTop += r.top - sr.top - sr.height / 3; } }, 60);

    // หมวดในเมนูข้าง: พับ/กางได้ จำค่าที่ผู้ใช้เลือก
    const navKey = id => 'erNavOpen:' + id;
    $$('#nav .nav-group').forEach(g => {
      const id = g.dataset.group, ids = M.CHAPTERS.filter(c => c.group === id).map(c => c.id);
      let open = currentId ? ids.includes(currentId) : ids.some(x => (M.READY || []).includes(x));
      try { const v = localStorage.getItem(navKey(id)); if (v !== null && !(currentId && ids.includes(currentId))) open = v === '1'; } catch (e) {}
      const btn = $('.ng-head', g), set = o => { g.classList.toggle('is-open', o); btn.setAttribute('aria-expanded', String(o)); };
      set(open);
      btn.addEventListener('click', () => { const o = !g.classList.contains('is-open'); set(o); try { localStorage.setItem(navKey(id), o ? '1' : '0'); } catch (e) {} });
    });

    // เมนูข้างตอบสนองบทบาท
    Role.on(role => {
      const par = Role.parent(role);
      $$('.rp-btn').forEach(b => { const on = b.dataset.role === role || b.dataset.role === par; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      $$('.rp-chip').forEach(b => { const on = b.dataset.role === role; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      const sub = $('.rp-sub'); if (sub) sub.hidden = !(role === 'er_nurse' || par === 'er_nurse');
      let shown = 0;
      const lis = $$('#nav li');
      lis.forEach(li => {
        const roles = li.dataset.roles.split(' ');
        const ok = Role.match(roles) || !!$('[aria-current]', li);   // บทที่เปิดอยู่ไม่ซ่อน
        li.hidden = !ok; if (ok) shown++;
        li.classList.toggle('for-you', Role.mine(roles));
      });
      $$('.nav-group').forEach(g => g.hidden = !$$('li', g).some(li => !li.hidden));
      $('#navCount').textContent = role === 'all' ? `ทั้งหมด ${lis.length} บท` : `แสดง ${shown} จาก ${lis.length} บทสำหรับบทบาทนี้`;
    });

    // ค้นหา
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="search" class="search-box" aria-label="ค้นหา">
        <input id="q" type="search" placeholder="พิมพ์เพื่อค้นหา เช่น คัดแยก, visit, Workbench" autocomplete="off" aria-controls="results">
        <ul id="results" role="listbox"></ul>
        <div class="search-foot"><span>↑↓ เลือก</span><span>Enter ไป</span><span>Esc ปิด</span>
          <label><input type="checkbox" id="qAll"> รวมของบทบาทอื่น</label></div>
      </dialog>
      <button class="menu-btn" id="menuBtn" type="button" aria-controls="sidebar" aria-expanded="false">☰ เมนู</button>
      <div id="readbar" aria-hidden="true"></div>`);
    search.add(M.CHAPTERS.map(c => ({
      title: `บทที่ ${c.num}: ${c.title}`, text: c.summary, roles: c.roles, where: 'บท · ' + (M.GROUPS.find(g => g.id === c.group) || {}).title,
      go: () => { location.href = chapterUrl(c.id); },
    })));
    $('#openSearch').addEventListener('click', () => search.open());
    $('#q').addEventListener('input', () => search.run());
    $('#q').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); $('#search').close(); } }); // Esc ปิดทันที แม้ช่องค้นหามีข้อความ
    $('#qAll').addEventListener('change', () => search.run());
    $('#results').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) search.pick(+b.dataset.k); });
    $('#search').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    $('#search').addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); search.sel = clamp(search.sel + (e.key === 'ArrowDown' ? 1 : -1), 0, search.hits.length - 1);
        $$('#results [data-k]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === search.sel)); if (i === search.sel) b.scrollIntoView({ block: 'nearest' }); });
      } else if (e.key === 'Enter') { e.preventDefault(); search.pick(search.sel); }
    });
    document.addEventListener('keydown', e => {
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !e.target.closest('input,select,textarea'))) { e.preventDefault(); search.open(); }
    });

    // มือถือ
    $('#menuBtn').addEventListener('click', () => { const o = side.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', String(o)); });
    document.addEventListener('click', e => { if (side.classList.contains('open') && !e.target.closest('#sidebar,#menuBtn')) { side.classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); } });

    // แถบความคืบหน้าการอ่าน
    addEventListener('scroll', () => {
      const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      $('#readbar').style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
    }, { passive: true });

    // ส่วนท้ายเว็บ (ทุกหน้า)
    const main = $('#main');
    if (main && !$('.site-foot', main)) {
      const ready = (M.READY || []).length, total = M.CHAPTERS.length;
      const foot = document.createElement('footer');
      foot.className = 'site-foot';
      foot.innerHTML = `
        <div class="sf-top">
          <div class="sf-brand"><b>คู่มือการใช้งาน HOSxP ER</b><span>คู่มือแอปห้องฉุกเฉิน สำหรับพยาบาล แพทย์ และเจ้าหน้าที่ ER</span>
            <span class="sf-progress"><i style="width:${Math.round(ready / total * 100)}%"></i></span><small>เนื้อหาพร้อมใช้ ${ready} จาก ${total} บท · อัปเดตล่าสุด ${M.UPDATED || '-'}</small></div>
          <nav class="sf-links" aria-label="ลิงก์ส่วนท้าย"><b>ไปที่</b><a href="index.html">หน้าแรก</a><a href="index.html#patient-journey">เส้นทางผู้ป่วย</a><a href="index.html#readyTitle">บทแนะนำ</a><a href="index.html#tocTitle">สารบัญทั้งหมด</a></nav>
          <div class="sf-help"><b>ต้องการความช่วยเหลือ</b><span>พบปัญหาการใช้งานหรือเนื้อหาไม่ตรงกับหน้าจอจริง แจ้งผู้ดูแลระบบ HOSxP ของโรงพยาบาล</span><button type="button" class="sf-top-btn">↑ กลับขึ้นด้านบน</button></div>
        </div>`;
      main.appendChild(foot);
      $('.sf-top-btn', foot).addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
    }
  };

  /* ---------------- HERO BACKDROP ---------------- */
  M.heroBackdrop = function (c) {
    if (!c) return;
    const g = c.getContext('2d'); let on = true;
    const io = new IntersectionObserver(e => { on = e[0].isIntersecting; }); io.observe(c);
    const blobs = [['#168bff', .2, .3], ['#33c9f3', .7, .2], ['#2255cc', .5, .9], ['#54e4ff', .9, .7]];
    function frame(ts) {
      if (on && c.clientWidth) {
        const w = c.width = Math.max(1, c.clientWidth / 3 | 0), h = c.height = Math.max(1, c.clientHeight / 3 | 0), t = reduceMotion ? 0 : ts / 4000;
        g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
        g.fillStyle = 'rgba(60,160,255,.06)';
        for (let x = 0; x < w; x += 18) for (let y = 0; y < h; y += 18) { g.beginPath(); g.arc(x, y, .6, 0, Math.PI * 2); g.fill(); }
        blobs.forEach(([col, x, y], i) => {
          const cx = (x + Math.sin(t + i * 1.7) * .15) * w, cy = (y + Math.cos(t * 1.3 + i) * .2) * h, r = Math.max(w, h) * .45;
          const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, col + '88'); gr.addColorStop(1, col + '00');
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
        });
        g.globalCompositeOperation = 'source-over';
      }
      if (!reduceMotion) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
})(window.Manual);
