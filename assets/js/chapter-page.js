/* =========================================================================
   assets/js/chapter-page.js — หน้าบท (chapter.html?id=...)
   1) อ่าน id จาก URL → โหลด data/chapters/{id}.js (ใช้ <script> จึงเปิดจาก file:// ได้)
   2) สร้างหัวเรื่อง, ตัวเล่นคลิป, กล่อง "อยู่ตรงไหนของเส้นทาง", เนื้อหาตาม blocks
   3) ผูกเนื้อหากับคลิป (ดูในคลิป, การ์ดที่กำลังเล่น, แผนภาพ flow)
   4) ผูกกับบทบาท (ย่อ/ไฮไลต์, แบนเนอร์, chip, ลิงก์ดูเพิ่มเติม)
   5) สารบัญขวา + scrollspy, lightbox, บทก่อนหน้า/ถัดไป, ค้นหาในหน้า
   ========================================================================= */
(function (M) {
  'use strict';
  const { $, $$, esc, md, fmt, reduceMotion, chapterUrl, chapterById } = M.util;
  const Role = M.Role;
  const id = new URLSearchParams(location.search).get('id') || 'er-overview';
  const meta = chapterById(id);

  M.shell({ currentId: id });
  M.heroBackdrop($('#heroCanvas'));

  if (!meta) { renderMissing('ไม่พบบทนี้ในสารบัญ (data/manifest.js)'); return; }
  document.title = `${meta.title} · คู่มือการใช้งานระบบห้องฉุกเฉิน (ER)`;
  $('#pageTitle').textContent = meta.title;
  $('#crumb').innerHTML = `<a class="crumb-home" href="index.html"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3.5 10.6 12 3.8l8.5 6.8V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linejoin=\"round\"/></svg>หน้าแรก</a><span class="crumb-sep">›</span>${esc((M.GROUPS.find(g => g.id === meta.group) || {}).title || '')} · บทที่ ${meta.num}`;
  renderPrevNext();

  // โหลดข้อมูลบท
  const s = document.createElement('script');
  s.src = `data/chapters/${encodeURIComponent(id)}.js`;
  s.onload = () => { const data = (M.chapterData || {})[id]; data ? render(data) : renderMissing(); };
  s.onerror = () => renderMissing();
  document.body.append(s);

  /* -------------------------------------------------------------------- */
  function renderMissing(msg) {
    $('#summary').textContent = meta ? meta.summary : '';
    $('#player').remove();
    $('#article').innerHTML = `<div class="callout note"><strong>หัวข้อนี้อยู่ในโครงคู่มือ ER แล้ว</strong>
      <p>${esc(msg || 'รายละเอียดของบทนี้จะเติมเมื่อได้รับข้อมูลจากหน้างาน')}</p></div>
      <h2 id="draft-status">สถานะเนื้อหา</h2><p>ยังไม่ได้ยืนยันชื่อเมนู หน้าจอ และลำดับการทำงานจริงสำหรับหัวข้อนี้</p>
      <h2 id="needed-info">ข้อมูลที่ช่วยเติมบทนี้</h2><ul>
        <li>ภาพหน้าจอจริง พร้อมชี้ตำแหน่งปุ่มหรือฟิลด์</li>
        <li>ลำดับขั้นตอนและบทบาทผู้ใช้งาน</li>
        <li>สถานะที่ควรเห็นหลังบันทึก และกรณีที่พบบ่อย</li>
        <li>คลิปสาธิตหรือข้อความที่ต้องการให้แสดงในคู่มือ (ถ้ามี)</li></ul>`;
    buildTOC();
  }

  function renderPrevNext() {
    const i = M.CHAPTERS.findIndex(c => c.id === id), prev = M.CHAPTERS[i - 1], next = M.CHAPTERS[i + 1];
    $('#prevNext').innerHTML =
      (prev ? `<a class="pn prev" href="${chapterUrl(prev.id)}"><small>บทก่อนหน้า</small>${esc(prev.title)}</a>` : '<span></span>') +
      (next ? `<a class="pn next" href="${chapterUrl(next.id)}"><small>บทถัดไป</small>${esc(next.title)}</a>` : '<span></span>');
  }

  function render(data) {
    $('#summary').textContent = data.summary || meta.summary || '';
    const player = data.scene ? M.ScenePlayer($('#player'), data.scene, { onSegment }) : null;
    if (!player) $('#player').remove();
    if ($('#heroPlay')) $('#heroPlay').hidden = !player;
    const SEGS = player ? player.segments : [];
    const art = $('#article');

    /* ---------- blocks → HTML ---------- */
    const roleAttr = b => b.roles ? ` data-roles="${esc(b.roles.join(' '))}"` : '';
    const R = {
      p: b => `<p${roleAttr(b)}>${md(b.text)}</p>`,
      callout: b => `<aside class="callout ${b.tone === 'warn' ? '' : 'note'}"${roleAttr(b)}>${b.title ? `<strong>${esc(b.title)}</strong>` : ''}${md(b.text)}</aside>`,
      table: b => `<div class="table-wrap"${roleAttr(b)} data-title="${esc(b.title || 'ตาราง: ' + b.head.join(' / '))}"><table class="stack"><thead><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${b.rows.map(r => `<tr>${r.map((c, k) => `<td data-l="${esc(b.head[k])}">${md(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
      figure: b => {
        if (b.src) return `<figure${roleAttr(b)}><button class="fig-btn" type="button" data-img="${esc(b.src)}" aria-label="ขยายภาพ: ${esc(b.caption || '')}"><img src="${esc(b.src)}" alt="${esc(b.caption || '')}" loading="lazy"></button><figcaption>${md(b.caption || '')}</figcaption></figure>`;
        return `<figure${roleAttr(b)}><button class="fig-btn" type="button" data-lb="${b.segment}" aria-label="ขยายภาพ: ${esc(b.caption || '')}"><canvas data-still="${b.segment}"></canvas></button><figcaption>${md(b.caption || '')}</figcaption></figure>`;
      },
      faq: b => b.items.map(it => `<div class="faq-wrap"${roleAttr(it)}><details class="faq"><summary>${esc(it.q)}</summary><p>${md(it.a)}</p></details></div>`).join(''),
      links: b => `<ul class="more-links">${b.items.map(cid => { const c = chapterById(cid); return c ? `<li data-roles="${c.roles.join(' ')}"><a href="${chapterUrl(c.id)}">${esc(c.title)}</a> <small>${esc(c.summary)}</small></li>` : ''; }).join('')}</ul>`,
      flow: () => SEGS.length ? `<div class="flow" aria-label="แผนภาพเส้นทาง">${SEGS.map((sg, k) => (k ? '<span class="arr" aria-hidden="true">→</span>' : '') +
        `<button type="button" data-seek="${sg.i}" title="ไปที่ ${fmt(sg.start)}">${esc(sg.label)}</button>`).join('')}</div>` : '',
      steps: () => SEGS.map(sg => `
        <section class="step" id="step-${sg.i + 1}" data-roles="${(sg.roles || ['all']).join(' ')}">
          <button class="step-thumb" type="button" data-lb="${sg.i}" aria-label="ขยายภาพ: ${esc(sg.screen && sg.screen.title || sg.label)}"><canvas data-still="${sg.i}"></canvas><span>ขยาย</span></button>
          <div>
            <div class="step-meta"><span class="step-no">ขั้นที่ ${sg.i + 1}</span>
              <button class="seek" type="button" data-seek="${sg.i}">${M.ICON.play} ดูในคลิป ${fmt(sg.start)}</button></div>
            <h3>${esc(sg.label)}</h3>
            <p>${esc(sg.subtitle)}</p>
            <div class="role-tags">${(sg.roles || []).map(r => `<span data-r="${r}">${esc(Role.name(r))}</span>`).join('')}</div>
          </div>
        </section>`).join(''),
    };
    const where = data.where ? `<aside class="callout note where"><strong>อยู่ตรงไหนของเส้นทาง</strong>
        ${data.where.before && data.where.before.length ? `<div>ก่อนหน้า: ${data.where.before.map(cid => link(cid)).join(' · ')}</div>` : ''}
        ${data.where.after && data.where.after.length ? `<div>ถัดไป: ${data.where.after.map(cid => link(cid)).join(' · ')}</div>` : ''}</aside>` : '';
    function link(cid) { const c = chapterById(cid); return c ? `<a href="${chapterUrl(cid)}">${esc(c.title)}</a>` : esc(cid); }

    art.innerHTML = `<div class="role-banner" id="roleBanner" role="status"></div>${where}` + data.sections.map(sec =>
      `<h2 id="${esc(sec.id)}">${esc(sec.title)}</h2>` + sec.blocks.map(b => (R[b.type] || (() => `<!-- unknown block: ${esc(b.type)} -->`))(b)).join('')).join('');

    /* ---------- ภาพนิ่ง (lazy) ---------- */
    if (player) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return; const c = e.target; player.paintStill(c, +c.dataset.still, c.parentElement.clientWidth || 220, false); io.unobserve(c);
      }));
      $$('canvas[data-still]', art).forEach(c => io.observe(c));
    }

    /* ---------- แถบย่อสำหรับบล็อกที่ไม่ใช่บทบาทนี้ ---------- */
    $$('[data-roles]', art).forEach(el => {
      if (el.tagName === 'LI') return;   // ลิงก์ในรายการ: ซ่อนเฉย ๆ
      const stub = document.createElement('div'); stub.className = 'role-stub';
      stub.innerHTML = `<span>ส่วนนี้สำหรับ: ${esc(el.dataset.roles.split(' ').map(r => Role.name(r)).join(', '))}</span><button type="button">แสดง</button>`;
      stub.querySelector('button').addEventListener('click', () => { const on = el.classList.toggle('role-peek'); stub.querySelector('button').textContent = on ? 'ซ่อน' : 'แสดง'; });
      el.prepend(stub);
    });

    /* ---------- คลิกในบทความ ---------- */
    art.addEventListener('click', e => {
      const sk = e.target.closest('[data-seek]'); if (sk && player) { seekAndShow(+sk.dataset.seek); return; }
      const lb = e.target.closest('[data-lb]'); if (lb && player) { openLightbox(+lb.dataset.lb); return; }
      const im = e.target.closest('[data-img]'); if (im) openImage(im.dataset.img, im.getAttribute('aria-label'));
    });
    function seekAndShow(i) {
      player.stepTo(i); $('#player').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      if (!player.playing) player.play();
    }
    $('#heroPlay') && $('#heroPlay').addEventListener('click', () => { if (player) seekAndShow(-1); });

    /* ---------- sync คลิป → บทความ ---------- */
    function onSegment(i) {
      $$('.step.playing').forEach(x => x.classList.remove('playing'));
      const card = $('#step-' + (i + 1)); if (card && i >= 0) card.classList.add('playing');
      $$('.flow button').forEach(b => b.classList.toggle('now', +b.dataset.seek === i));
    }

    /* ---------- lightbox ---------- */
    let lbIndex = 0;
    function openLightbox(i) {
      lbIndex = i; const d = $('#lightbox'); d.showModal(); $('#lbSeek').hidden = false;
      $('#lbImg').hidden = true; const c = $('#lbCanvas'); c.hidden = false;
      player.paintStill(c, i, (c.parentElement.clientWidth || 900) - 24, true);
      $('#lbCap').textContent = `ขั้นที่ ${i + 1} · ${SEGS[i].screen && SEGS[i].screen.title || SEGS[i].label}`;
    }
    function openImage(src, cap) {
      const d = $('#lightbox'); d.showModal(); $('#lbSeek').hidden = true; $('#lbCanvas').hidden = true;
      const im = $('#lbImg'); im.hidden = false; im.src = src; im.alt = cap || ''; $('#lbCap').textContent = (cap || '').replace(/^ขยายภาพ:\s*/, '');
    }
    $('#lbSeek').addEventListener('click', () => { $('#lightbox').close(); seekAndShow(lbIndex); });
    $('#lightbox').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    $('#lightbox').addEventListener('keydown', e => {
      if ($('#lbCanvas').hidden) return;
      if (e.key === 'ArrowRight' && lbIndex < SEGS.length - 1) openLightbox(lbIndex + 1);
      if (e.key === 'ArrowLeft' && lbIndex > 0) openLightbox(lbIndex - 1);
    });

    /* ---------- ค้นหาในหน้านี้ ---------- */
    const own = el => [...el.childNodes].filter(n => !(n.classList && n.classList.contains('role-stub'))).map(n => n.textContent).join(' ');
    M.search.add([
      ...SEGS.map(sg => ({ title: `ขั้นที่ ${sg.i + 1}: ${sg.label}`, text: sg.subtitle, roles: sg.roles, where: 'คลิปในหน้านี้ · ' + fmt(sg.start), weight: 2, go: () => seekAndShow(sg.i) })),
      ...$$('h2[id]', art).map(h => ({ title: h.textContent, roles: ['all'], where: 'หัวข้อในหน้านี้', weight: 1, go: () => h.scrollIntoView() })),
      ...$$('[data-roles]:not(.step):not(li)', art).map(el => ({
        title: (el.dataset.title || ($('strong,summary', el) || { textContent: own(el) }).textContent).trim().slice(0, 80), text: own(el), roles: el.dataset.roles.split(' '),
        where: 'เนื้อหาในหน้านี้', weight: 1,
        go: () => { el.classList.add('role-peek'); const d = $('details', el); if (d) d.open = true; el.scrollIntoView({ block: 'center' }); },
      })),
    ]);

    /* ---------- บทบาท ---------- */
    Role.on(role => {
      const isAll = role === 'all';
      $$('[data-roles]', art).forEach(el => {
        const roles = el.dataset.roles.split(' '), ok = Role.match(roles, role);
        if (el.tagName === 'LI') { el.hidden = !ok; return; }
        el.classList.toggle('role-hidden', !ok); el.classList.remove('role-peek');
        const b = $('.role-stub button', el); if (b) b.textContent = 'แสดง';
        el.classList.toggle('role-mine', Role.mine(roles, role));
      });
      $$('.role-tags span', art).forEach(x => x.classList.toggle('me', x.dataset.r === role));
      $$('.flow button', art).forEach(b => b.classList.toggle('dim', !Role.match(SEGS[+b.dataset.seek].roles, role)));
      if (player) player.applyRole(role);

      const mine = SEGS.filter(sg => Role.mine(sg.roles, role)), bn = $('#roleBanner');
      bn.classList.toggle('show', !isAll);
      bn.innerHTML = isAll ? '' : `<div><p><strong>มุมมองของ${esc(Role.name(role))}</strong> — ${mine.length
        ? 'ขั้นที่เกี่ยวกับคุณ: ' + mine.map(sg => `<a href="#step-${sg.i + 1}">${sg.i + 1}. ${esc(sg.label)}</a>`).join(', ')
        : 'ไม่มีขั้นที่ลงมือเองในเส้นทางนี้ ดูภาพรวมได้ตามปกติ'}</p>
        <div class="rb-actions">${mine.length && player ? '<button class="btn" type="button" data-rb="mine">▶ เล่นเฉพาะขั้นของฉัน</button>' : ''}
        <button class="btn ghost" type="button" data-rb="all">ดูทุกบทบาท</button></div></div>`;
      buildTOC();
    });
    $('#roleBanner').addEventListener('click', e => {
      const b = e.target.closest('[data-rb]'); if (!b) return;
      if (b.dataset.rb === 'all') Role.set('all');
      else { player.setMineOnly(true); seekAndShow(SEGS.find(sg => Role.mine(sg.roles)).i); }
    });
  }

  /* ---------- สารบัญขวา + scrollspy ---------- */
  let tocIO;
  function buildTOC() {
    const hs = $$('#article h2[id]');
    $('#toc').innerHTML = hs.map(h => `<a href="#${esc(h.id)}" data-id="${esc(h.id)}">${esc(h.textContent)}</a>`).join('');
    if (tocIO) tocIO.disconnect();
    tocIO = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) $$('#toc a').forEach(a => a.classList.toggle('active', a.dataset.id === e.target.id));
    }), { rootMargin: '-15% 0px -75% 0px' });
    hs.forEach(h => tocIO.observe(h));
  }
})(window.Manual);
