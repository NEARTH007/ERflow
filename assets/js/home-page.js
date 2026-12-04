/* =========================================================================
   assets/js/home-page.js — หน้าแรก (index.html)
   - การ์ดเลือกบทบาท (radiogroup ใช้คีย์บอร์ดได้) → ใช้ state เดียวกับ select ในเมนูข้าง
   - แผนภาพ "เส้นทางผู้ป่วย ER" จาก Manual.JOURNEY
   - การ์ดบทแยกหมวด กรองตามบทบาท หมวดที่ว่างซ่อนเอง
   ========================================================================= */
(function (M) {
  'use strict';
  const { $, $$, esc, chapterUrl, chapterById } = M.util;
  const Role = M.Role;
  M.shell({ currentId: null });
  M.heroBackdrop($('#heroCanvas'));

  /* ---------- การ์ดเลือกบทบาท ---------- */
  const ROLE_VIDEO = {
    er_nurse: 'assets/videos/roles/er_nurse.mp4',
    er_doctor: 'assets/videos/roles/er_doctor.mp4',
  };
  const ROLE_POSTER = {
    er_nurse: 'er_nurse', er_doctor: 'er_doctor', er_head: 'er_head',
    registration: 'registration', lab_staff: 'lab_staff', admin: 'admin',
  };
  const roleArt = kind => {
    if (kind === 'all') return `<span class="role-team-art"><span class="team-orbit"></span><span class="team-orbit orbit-two"></span><img class="team-person team-person--nurse" src="assets/images/roles/er_nurse.png" alt=""><img class="team-person team-person--doctor" src="assets/images/roles/er_doctor.png" alt=""><span class="team-caption">ER CARE TEAM</span></span>`;
    const poster = ROLE_POSTER[kind] || 'er_nurse';
    if (ROLE_VIDEO[kind]) return `<video class="role-portrait role-motion-video" data-motion-role="${kind}" src="${ROLE_VIDEO[kind]}" poster="assets/videos/roles/${kind}-poster.jpg" muted loop playsinline preload="none" aria-hidden="true"></video><span class="role-scene-tag"><i></i>${kind === 'er_nurse' ? 'ER NURSING TEAM' : 'ER · CLINICAL CARE'}</span><span class="role-scene-glint" aria-hidden="true"></span>`;
    return `<img class="role-portrait role-portrait-photo" src="assets/images/roles/${poster}.png" alt="" loading="lazy">`;
  };
  const mainRoles = M.ROLES.filter(r => r.id === 'all' || r.id === 'er_nurse' || r.id === 'er_doctor');
  $('#roleCards').innerHTML = mainRoles.map(r =>
    `<button class="role-card" type="button" role="radio" aria-checked="false" data-role="${r.id}"><span class="role-art role-art-${r.id}" aria-hidden="true">${roleArt(r.id)}</span><span class="role-card-copy"><strong>${esc(r.name)}</strong><small>${esc(r.hint || '')}</small></span><span class="role-check" aria-hidden="true">✓</span></button>`).join('');
  const nurseSubroles = M.ROLES.filter(r => r.parent === 'er_nurse');
  $('#roleCards').insertAdjacentHTML('afterend', `<div class="nurse-subroles" id="nurseSubroles" role="group" aria-label="บทบาทย่อยพยาบาล ER" hidden>
    <span class="nurse-subroles-label">เลือกหน้าที่พยาบาล</span>${nurseSubroles.map(r => `<button type="button" class="nurse-subrole" data-subrole="${r.id}" aria-pressed="false">
      <div class="subrole-art subrole-art-${r.id}" aria-hidden="true">${r.id === 'er_nurse_triage' ? '<video class="subrole-portrait" src="assets/videos/roles/er_nurse_triage.mp4?v=20261202e" poster="assets/images/roles/er_nurse_triage.jpg?v=20261202e" muted loop autoplay playsinline preload="metadata"></video>' : '<video class="subrole-portrait" src="assets/videos/roles/er_nurse_screening.mp4?v=20261202d" poster="assets/images/roles/er_nurse_screening.jpg?v=20261202d" muted loop autoplay playsinline preload="metadata"></video>'}<span class="subrole-art-glow"></span>${r.id === 'er_nurse_triage' ? '<span class="subrole-levels"><i></i><i></i><i></i><i></i><i></i></span><span class="subrole-art-label">TRIAGE</span>' : '<span class="subrole-monitor"><i></i><i></i><i></i></span><span class="subrole-art-label">SCREENING</span>'}</div>
      <div class="subrole-copy"><span class="subrole-kicker">${r.id === 'er_nurse_triage' ? 'ASSESS · PRIORITIZE' : 'CHECK · RECORD'}</span><strong>${esc(r.name)}</strong><small>${esc(r.hint || '')}</small></div><b class="subrole-arrow" aria-hidden="true">↗</b></button>`).join('')}
  </div>`);
  const syncRoleVideos = role => {
    $$('.role-motion-video').forEach(video => {
      const motionRole = video.dataset.motionRole || video.closest('.role-card')?.dataset.role || '';
      const active = Role.related(motionRole, role);
      if (active) video.play().catch(() => {});
      else { video.pause(); try { video.currentTime = 0; } catch {} }
    });
  };
  const syncNurseSubroles = role => {
    const panel = $('#nurseSubroles');
    const nurseRole = role === 'er_nurse' || Role.parent(role) === 'er_nurse';
    panel.hidden = !nurseRole;
    $$('[data-subrole]', panel).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.subrole === role)));
    $$('video.subrole-portrait', panel).forEach(video => {
      if (nurseRole) video.play().catch(() => {});
      else { video.pause(); try { video.currentTime = 0; } catch {} }
    });
  };
  $('#roleCards').addEventListener('click', e => { const b = e.target.closest('[data-role]'); if (b) { Role.set(b.dataset.role); syncRoleVideos(b.dataset.role); } });
  $('#nurseSubroles').addEventListener('click', e => { const b = e.target.closest('[data-subrole]'); if (b) Role.set(b.dataset.subrole); });
  $('#roleCards').addEventListener('keydown', e => {           // ลูกศรเลื่อนตัวเลือก (แบบ radio group)
    if (!/Arrow(Left|Right|Up|Down)/.test(e.key)) return;
    e.preventDefault();
    const cards = $$('.role-card'), i = cards.indexOf(document.activeElement), d = /Right|Down/.test(e.key) ? 1 : -1;
    const n = cards[(i + d + cards.length) % cards.length]; n.focus(); n.click();
  });

  /* ---------- เส้นชีพจรใต้ส่วนหัว (มอนิเตอร์): หางค่อย ๆ จาง + จุดหัวเรืองแสง + วงวาบตอนผ่านยอด ---------- */
  (function ecgLine() {
    const box = $('#ecgLine');
    if (!box || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    // สีไล่ตามความสูง: บนพื้นน้ำเงินของหัวเว็บ = ฟ้าสว่าง, ช่วงเส้นฐาน = น้ำเงิน · จางเข้า-ออกที่ขอบซ้ายขวา
    svg.innerHTML = '<defs><linearGradient id="ecgG" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="150"><stop offset="0" stop-color="#e8fdff"/><stop offset=".55" stop-color="#8ff0ff"/><stop offset=".68" stop-color="#3b9be8"/><stop offset="1" stop-color="#1d6fd0"/></linearGradient>'
      + '<linearGradient id="ecgF" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff"/><stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<mask id="ecgM" maskUnits="userSpaceOnUse"><rect class="mk" x="0" y="-20" height="200" fill="url(#ecgF)"/></mask></defs>'
      + '<g mask="url(#ecgM)"><path class="trace"/><path class="t3"/><path class="t2"/><path class="t1"/><circle class="halo" r="10"/><circle class="hd" r="3"/></g>';
    box.appendChild(svg);
    const tails = [['t3', 460], ['t2', 220], ['t1', 70]];
    const rnd = (a, b) => a + Math.random() * (b - a);
    let anims = [], L = 1, dur = 1, span = 1, peaks = [], passed = 0;
    // สร้างเส้นใหม่ทุกรอบ: ระยะห่าง/ความสูงยอด/คลื่น P-T สุ่ม เหมือนหัวใจจริง ไม่ซ้ำกัน
    const build = () => {
      const W = Math.max(300, box.clientWidth), H = 150, base = 130;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
      $('.mk', svg).setAttribute('width', W);
      let d = `M0 ${base}`, x = 0, n = 0; peaks = [];
      // ปกติเต้นสม่ำเสมอ · บางรอบมีช่วงรัวถี่ (แบบผู้ป่วยฉุกเฉิน) · บางจังหวะยอดพุ่งสูง
      const burstAt = Math.random() < 0.6 ? Math.floor(rnd(1, 4)) : -1, burstLen = Math.floor(rnd(4, 6));
      let bigCount = 0;
      while (x < W + 60) {
        const fast = burstAt >= 0 && n >= burstAt && n < burstAt + burstLen;
        const gap = fast ? 14 : 80;
        d += ` h${gap}`; x += gap;
        if (!fast) { d += ' q8 -6 16 0 h12'; x += 28; }                       // คลื่น P (ช่วงรัวไม่มี)
        // ยอดสูงพุ่งเข้าไปในหัวเว็บ: เฉพาะฝั่งขวา (ฝั่งภาพแอป) ไม่ไปใกล้ตัวหนังสือ/ปุ่มทางซ้าย · ทุกรอบมีอย่างน้อย 1 ยอด
        const right = x > W * 0.52;
        const big = !fast && right && (Math.random() < 0.3 || (bigCount === 0 && x > W * 0.78));
        if (big) bigCount++;
        const r = big ? Math.round(rnd(75, 112)) : fast ? 26 : 30;
        d += ` l4 4 l7 -${r + 4} l7 ${r + 10} l5 -10`;                          // QRS
        x += 11; peaks.push(x); x += 12;
        d += fast ? ' h6 q7 -5 14 0' : ' h20 q13 -9 26 0';                     // คลื่น T
        x += fast ? 20 : 46; n++;
      }
      $$('path', svg).forEach(p => p.setAttribute('d', d));
      L = $('.t1', svg).getTotalLength(); span = L + 460; dur = span / 0.22; passed = 0;
    };
    const run = () => {
      build();
      anims.forEach(a => a.cancel());
      anims = tails.map(([c, len]) => {
        const p = $('.' + c, svg); p.style.strokeDasharray = `${len} ${L + 1000}`;
        return p.animate([{ strokeDashoffset: len }, { strokeDashoffset: len - span }], { duration: dur, iterations: 1, easing: 'linear', fill: 'forwards' });
      });
      anims[2].onfinish = () => setTimeout(run, rnd(200, 900));
    };
    run();
    let rw = box.clientWidth;
    if (window.ResizeObserver) new ResizeObserver(() => { if (Math.abs(box.clientWidth - rw) > 40) { rw = box.clientWidth; run(); } }).observe(box);
    const halo = $('.halo', svg), hd = $('.hd', svg), t1 = $('.t1', svg);
    const tick = () => {
      const an = anims[2];
      if (an && an.currentTime != null && an.playState === 'running') {
        const s = (an.currentTime / dur) * span;
        if (s <= L) {
          const pt = t1.getPointAtLength(s);
          [halo, hd].forEach(c => { c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); });
          svg.classList.add('run');
          if (passed < peaks.length && pt.x >= peaks[passed]) { passed++; svg.classList.remove('beat'); void svg.getBoundingClientRect(); svg.classList.add('beat'); }
        } else svg.classList.remove('run');
      } else svg.classList.remove('run');
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })();

  /* ---------- หัวเว็บ: ภาพจำลองหน้า "ภาพรวมห้องฉุกเฉิน" ของแอป ---------- */
  (function heroBoard() {
    const hs = $('#heroSearch'); if (hs) hs.addEventListener('click', () => M.search && M.search.open());
    const quick = $('#heroQuick');
    if (quick) quick.innerHTML = (M.READY || []).map(id => chapterById(id)).filter(Boolean).slice(1, 4)
      .map(c => `<a href="${chapterUrl(c.id)}">${esc(c.title.replace(/\s*\(.*?\)\s*/g, ' ').trim())}</a>`).join('');
    const tab = $('#heroTab'); if (!tab) return;
    const now = () => new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    const ESI = { 1: ['Resuscitation', 'r'], 3: ['Urgent', 'o'], 4: ['Less Urgent', 'g'], 0: ['ยังไม่คัดกรอง', 'n'] };
    const pts = [
      { esi: 1, vit: 'RR 23', name: 'นาง สมใจ ตัวอย่าง', qn: 22, stay: '10 นาที', av: 'f2' },
      { esi: 3, vit: 'BP 120/80', name: 'นาย บุญมี สมมติ', qn: 9, stay: '4 ชม. 15 นาที', av: 'm1' },
      { esi: 3, vit: 'BP 128/84', name: 'นาย วีระ ทดลอง', qn: 15, stay: '2 ชม. 21 นาที', av: 'm2' },
      { esi: 4, vit: 'HR 104', name: 'น.ส. ปลา ตัวอย่าง', qn: 7, stay: '4 ชม. 44 นาที', av: 'f1' },
      { esi: 4, vit: 'BT 37.8', name: 'น.ส. ทองดี สมมติ', qn: 17, stay: '54 นาที', av: 'f3' },
    ];
    const card = p => `<div class="tp-card esi-${ESI[p.esi][1]}"><div class="tp-vit"><small>สัญญาณชีพ</small><b>${p.vit}</b><svg viewBox="0 0 90 16"><path d="M0 9h30l5-7 6 13 5-6h44"/></svg></div>
      <div class="tp-body"><span class="tp-av ${p.av}"><i></i></span><small>ฉุกเฉิน ผู้ป่วยตรวจโรคทั่วไป</small><b>${p.name}</b><span class="tp-meta"><span>QN ${p.qn}</span><span>อยู่ใน ER <b>${p.stay}</b></span></span></div></div>`;
    const group = (k, list) => `<div class="tp-group"><span class="tp-tag esi-${ESI[k][1]}"><i></i>${ESI[k][0]} <b>${list.length}</b></span><div class="tp-cards">${list.map(card).join('')}</div></div>`;
    tab.innerHTML = `
      <div class="tp-rail"><span class="on"><i class="ic-grid"></i>ภาพรวม</span><span><i class="ic-list"></i>Triage</span><span><i class="ic-plus"></i>คัดกรอง</span><span><i class="ic-out"></i>หลังการตรวจ</span><span><i class="ic-eye"></i>สังเกตอาการ</span><span class="tp-bell"><i></i><em>3</em></span></div>
      <div class="tp-side"><h5>ภาพรวมห้องฉุกเฉิน</h5><small>อัปเดตข้อมูลทุก 1 นาที</small>
        <div class="tp-btn"><i>＋</i>ส่งตรวจผู้ป่วยใหม่</div>
        <div class="tp-box"><small>รอรับบริการ</small><b id="tpWait">12</b> ราย<div class="tp-ppl"><span>รอคัดกรอง 6</span><span>รอตรวจ 6</span></div></div>
        <div class="tp-two"><div class="tp-box"><small>เวลารอ</small><b>164</b> นาที<div class="tp-bar"><i></i></div><em>เกินเป้า</em></div><div class="tp-box"><small>รอสังเกตอาการ</small><b>0</b> ราย</div></div>
        <div class="tp-box tp-chart"><small>ผู้ป่วยเข้าออกรายชั่วโมง</small><svg viewBox="0 0 160 46"><path class="ln" d="M0 40h70l8-6 10 1 8-4 8 6 8-5 6 6 8-14 6 14h10"/><path class="now" d="M148 4v40"/></svg></div>
      </div>
      <div class="tp-main"><div class="tp-head"><div><small>ผู้ป่วยในห้องฉุกเฉิน</small><b><span id="tpCount">12</span> <em>ราย</em></b><small>เมื่อ <span id="tpTime">${now()}</span></small></div>
        <div class="tp-esibar"><i class="r" style="flex:1"></i><i class="o" style="flex:2"></i><i class="g" style="flex:2"></i></div></div>
        <div class="tp-tabs"><span class="on">▦ การ์ด</span><span>≡</span><span>ESI ▾</span><span class="ft">⏱ Fast track</span></div>
        <div class="tp-scroll"><div class="tp-track" id="tpTrack">${group(1, pts.filter(p => p.esi === 1))}${group(3, pts.filter(p => p.esi === 3))}${group(4, pts.filter(p => p.esi === 4))}${group(1, pts.filter(p => p.esi === 1))}</div></div>
      </div>`;
    // ปรับขนาดแท็บเล็ตให้พอดีพื้นที่
    const frame = tab.parentElement;
    const fit = () => {
      const w = frame.clientWidth, base = w >= 760 ? 1060 : 760, h = w >= 760 ? 500 : 472;
      tab.style.width = base + 'px'; tab.style.height = h + 'px'; tab.classList.toggle('narrow', base < 1060);
      tab.style.transform = `scale(${w / base})`; frame.style.height = (h * w / base) + 'px';
    };
    fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(frame); else addEventListener('resize', fit);
    setInterval(() => { const t = $('#tpTime'); if (t) t.textContent = now(); }, 30000);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // ชิ้นส่วนลอย: การ์ดผู้ป่วย ESI 1
    const fc = $('#fxCard'); if (fc) fc.innerHTML = card(pts[0]);
    const t2 = $('#tpTime2'); if (t2) t2.textContent = now();
    // 3D: เอียงตามเมาส์ + ตั้งตรงเมื่อเลื่อนหน้า
    const hero = $('#hero'), stage = $('#hero3d');
    if (hero && stage && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let raf = 0, mx = 0, my = 0;
      const apply = () => {
        raf = 0;
        const r = hero.getBoundingClientRect(), vh = innerHeight || 800;
        const prog = Math.min(1, Math.max(0, (vh - r.top - r.height * 0.35) / (vh * 0.9)));
        stage.style.setProperty('--p', prog.toFixed(3));
        stage.style.setProperty('--mx', mx.toFixed(3)); stage.style.setProperty('--my', my.toFixed(3));
      };
      const req = () => { if (!raf) raf = requestAnimationFrame(apply); };
      hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; hero.style.setProperty('--sx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--sy', (e.clientY - r.top) + 'px'); hero.classList.add('lit'); req(); });
      hero.addEventListener('pointerleave', () => hero.classList.remove('lit'));
      // คลิก/แตะที่หัวเว็บ: เส้นชีพจร ECG ขีดผ่านจุดที่กด + วงเต้น 2 จังหวะ (ตึก-ตัก)
      hero.addEventListener('pointerdown', e => {
        const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) + 'px', y = (e.clientY - r.top) + 'px';
        const beat = document.createElement('div'); beat.className = 'hx-beat';
        beat.style.left = x; beat.style.top = y;
        beat.innerHTML = '<i></i><i></i><svg viewBox="0 0 180 64" aria-hidden="true"><path class="u" d="M0 34h58l7-12 8 12h6l7 24 10-54 9 44 6-14h8l6 6h55"/><path d="M0 34h58l7-12 8 12h6l7 24 10-54 9 44 6-14h8l6 6h55"/></svg>';
        hero.appendChild(beat); setTimeout(() => beat.remove(), 1300);
        // วงคลื่นใหญ่กระจายออก (ใช้ร่วมกับเส้นชีพจร)
        for (const d of [0, 130]) {
          const rp = document.createElement('i'); rp.className = 'hx-ripple';
          rp.style.left = x; rp.style.top = y; rp.style.animationDelay = d + 'ms';
          hero.appendChild(rp); setTimeout(() => rp.remove(), 1000 + d);
        }
      });
      hero.addEventListener('pointerleave', () => { mx = my = 0; req(); });
      addEventListener('scroll', req, { passive: true }); apply();
    }
    // ช่องค้นหาพิมพ์ตัวอย่างเอง
    const st = $('.hx-search-txt');
    if (st && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const qs = ['ค้นหา เช่น คัดแยกผู้ป่วย ESI 2', 'ค้นหา เช่น ส่งตรวจผู้ป่วยใหม่', 'ค้นหา เช่น สั่งยาใน Workbench', 'ค้นหา เช่น จำหน่ายผู้ป่วยกลับบ้าน'];
      let qi = 0, ci = 0, del = false;
      const type = () => {
        const q = qs[qi];
        st.textContent = q.slice(0, ci) + '▍';
        if (!del && ci < q.length) { ci++; return setTimeout(type, 55); }
        if (!del) { del = true; return setTimeout(type, 1600); }
        if (ci > 7) { ci--; return setTimeout(type, 22); }
        del = false; qi = (qi + 1) % qs.length; setTimeout(type, 300);
      };
      setTimeout(type, 1400);
    }
    // สาธิตอัตโนมัติ: ผู้ป่วยใหม่เข้ามา → เคอร์เซอร์กดคัดแยก → การ์ดเปลี่ยนสีตาม ESI → แจ้งเตือน
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    // แจ้งเตือนแบบแอปจริง: ถึงรอบสังเกตอาการ → กด "บันทึกรอบ" → บันทึกสำเร็จ
    const toast = $('#heroToast');
    const beds = [['MM102', 'น.ส. สมใจ ตัวอย่าง', 'f2', 15, 3, 4], ['OBS 3', 'นาย บุญมี สมมติ', 'm1', 30, 2, 4], ['MM105', 'นาง มาลี ทดลอง', 'f3', 15, 4, 4]];
    let ai = 0;
    const hhmm = (add = 0) => new Date(Date.now() + add * 60000).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    // หน้า "สังเกตอาการ" ในแท็บเล็ตจำลอง (เปิดเมื่อกด "บันทึกรอบ")
    const VITALS = [['ความดันโลหิต', '124/78 mmHg'], ['อัตราการเต้นหัวใจ', '88 ครั้ง/นาที'], ['การหายใจ', '20 ครั้ง/นาที'], ['อุณหภูมิ', '37.2 °C'], ['ออกซิเจนในเลือด', '98 %']];
    const BAR_R = `<span class="ob-chip n">ฉุกเฉิน ผู้ป่วยตรวจโรคทั่วไป</span><span class="ob-chip u">✱ เป็นการรักษาด่วน</span><span class="ob-chip y">☺ Pain 4/10</span>
        <span class="ob-stay"><small>อยู่ใน ER</small><b>3 ชม. 27 น.</b></span><span class="ob-ic ob-bell"><em>12</em></span><span class="ob-ic">✦</span><span class="ob-send">▣ บันทึกส่งต่อ</span>`;
    const RAIL = on => `<div class="tp-rail ob-rail">${[['ic-grid', 'ข้อมูลซักประวัติ'], ['ic-list', 'EMR'], ['ic-list', 'คำสั่งแพทย์'], ['ic-plus', 'กิจกรรมพยาบาล'], ['ic-eye', 'ตรวจร่างกาย'], ['ic-out', 'Lab/X-Ray'], ['ic-out', 'ยา'], ['ic-grid', on === 'obs' ? 'Observe' : 'อื่น ๆ']].map((r, i) => `<span class="${(on === 'pt' && i === 0) || (on === 'obs' && i === 7) ? 'on' : ''}"><i class="${r[0]}"></i>${r[1]}</span>`).join('')}</div>`;
    const STEPS = on => `<div class="ob-steps">${[['ประวัติ', 1], ['ตรวจร่างกาย', 0], ['สั่งการรักษา', 1], ['หัตถการ', 1], ['วินิจฉัย', 1], ['Observe', 1]].map(x => `<span class="${x[1] ? 'ok' : ''}"><i></i>${x[0]}</span>`).join('')}${on === 'obs' ? '<span class="st-on">สังเกตอาการ</span><span>พยาบาล<br>วินิจฉัย</span>' : '<span><i class="st-ic">⌂</i>Admit</span><span><i class="st-ic">▤</i>ใบรับรองแพทย์</span>'}</div>`;
    const obs = document.createElement('div'); obs.className = 'tp-obs';
    obs.innerHTML = `
      <div class="ob-bar"><span class="ob-back">‹ ภาพรวม</span><span class="tp-av ob-av"><i></i></span>
        <div class="ob-who"><b class="ob-name"></b><small class="ob-meta"></small></div>
        <span class="ob-chip o">ESI 3 · Urgent</span>${BAR_R}</div>
      <div class="ob-body">
        ${RAIL('obs')}
        <div class="ob-left">
          <div class="ob-card"><h6>ข้อมูลการรับเข้า</h6><dl><dt>เริ่มสังเกตอาการ</dt><dd class="ob-start"></dd><dt>เตียง</dt><dd class="ob-bed"></dd><dt>แพทย์ผู้สั่ง</dt><dd>แพทย์ ทดสอบ</dd></dl></div>
          <div class="ob-card"><div class="ob-ph"><span class="ob-clock"></span><div><b class="ob-title"></b><small class="ob-every"></small></div></div><div class="ob-tl"></div></div>
        </div>
        <div class="ob-right"><small class="ob-crumb">กิจกรรมพยาบาล / <b class="ob-title"></b></small>
          <div class="ob-form"><h6 class="ob-title"></h6><small>เวลาที่ทำ และผลการสังเกตอาการครั้งนี้</small>
            <div class="ob-row"><span>เวลาที่ทำ</span><b class="ob-time"></b></div>
            ${VITALS.map(v => `<div class="ob-row" data-v="${v[1]}"><span>${v[0]}</span><b>ยังไม่วัด</b></div>`).join('')}
          </div>
          <div class="ob-btn">บันทึก</div>
        </div>
        ${STEPS('obs')}
      </div>
      <div class="ob-ok"><span>✓</span><b class="ob-okt"></b></div>`;
    tab.appendChild(obs);
    const PTV = [['HR', 'hr', '88', 'bpm', '↘ 2'], ['BP', 'bp', '120/80', 'mmHg', '↘ 3'], ['RR', 'rr', '18', '/min', '↗ 1'], ['BT', 'bt', '36.8', '°C', 'คงที่'], ['SpO₂', 'spo2', '98', '%', 'คงที่'], ['DTX', 'dtx', '100', 'mg/dL', '']];
    const pt = document.createElement('div'); pt.className = 'tp-pt';
    pt.innerHTML = `
      <div class="ob-bar"><span class="ob-back">‹ ภาพรวม</span><span class="tp-av ob-av"><i></i></span>
        <div class="ob-who"><b class="pt-name"></b><small class="pt-meta"></small></div>
        <span class="ob-chip pt-esi"></span>${BAR_R}</div>
      <div class="pt-body">
        ${RAIL('pt')}
        <div class="pt-col"><div class="pt-main">
          <div class="pt-head"><span class="pt-ic"></span><div><b>สัญญาณชีพ</b><small>วัดล่าสุด <span class="pt-time"></span></small></div><span class="pt-new">บันทึกครั้งใหม่ <i>＋</i></span></div>
          <div class="pt-meas"><span>น้ำหนัก <b>51</b> kg</span><span>ส่วนสูง <b>164</b> cm</span><span>BMI <b>19.0</b></span><span>BSA <b>1.52</b></span></div>
          <div class="pt-grid">${PTV.map(v => `<div class="pt-card" data-k="${v[1]}"><small>${v[0]}</small><i class="pt-tr">${v[4]}</i><b><span>${v[2]}</span> <em>${v[3]}</em></b></div>`).join('')}</div>
          <div class="pt-row2"><div class="pt-card pt-gcs"><small>GCS</small><b><span>15</span> <em>/15</em></b><small>E4 V5 M6</small><span class="pt-mild">Mild<i></i></span></div><div class="pt-card pt-eye"><small>รูม่านตา</small><b><span>–</span></b><small>ยังไม่ประเมิน</small></div></div>
          <div class="pt-hist"><span>⟲ ประวัติการวัด</span><em>วัดแล้ว 2 ครั้ง</em></div>
          <div class="pt-more">ดูประวัติ ⌄</div>
        </div>
        <div class="pt-ai"><span class="pt-book"></span><div><small>รวบรวมข้อมูลโดย AI</small><b>สรุปภาพรวมผู้ป่วย</b></div><i>✦</i></div></div>
        <div class="pt-fig"><span class="pt-x">✕</span>
          <span class="pt-cc"><i></i><em>CC</em> ศีรษะ ›</span>
          <div class="pt-man"><i class="h"></i><i class="t"></i><i class="al"></i><i class="ar"></i><i class="ll"></i><i class="lr"></i><i class="dot"></i><i class="dot2"></i></div>
          <span class="pt-cc xr"><i></i><em>X-ray</em> ข้อเท้าซ้าย ›</span>
          <div class="pt-tg"><span>กระดูก<i></i></span><span>อวัยวะ<i></i></span><span>หลอดเลือด<i></i></span></div>
          <div class="pt-tg"><span>PE<i></i></span><span>CC<i class="on"></i></span><span>DX<i class="on"></i></span></div>
        </div>
        ${STEPS('pt')}
      </div>`;
    tab.appendChild(pt);
    const openPatient = async (name, v, av) => {
      $('.pt-name', pt).textContent = name; $('.pt-meta', pt).textContent = `QN ${qn} · HN 000${888600 + qn} · เตียง —`;
      $('.ob-av', pt).className = 'tp-av ob-av ' + av;
      const esi = $('.pt-esi', pt); esi.className = 'ob-chip pt-esi ' + v[2]; esi.textContent = `ESI ${v[1]} · ${v[3]}`;
      $('.pt-time', pt).textContent = hhmm();
      const [k, val] = v[0].replace('SpO2', 'spo2').split(' ');
      PTV.forEach(d => { const el = $(`.pt-card[data-k="${d[1]}"]`, pt); $('span', el).textContent = d[2]; $('.pt-tr', el).textContent = d[4]; });
      const hot = $(`.pt-card[data-k="${k.toLowerCase()}"]`, pt);
      if (hot) { $('span', hot).textContent = val.replace('%', ''); $('.pt-tr', hot).textContent = '↗ 1'; }
      tab.classList.add('pt-on'); await sleep(3000);
      const back = $('.ob-back', pt);
      moveTo(back, back.offsetWidth / 2, back.offsetHeight / 2); await sleep(700);
      tap(back); await sleep(300);
      tab.classList.remove('pt-on'); await sleep(500);
    };
    if (toast) tab.appendChild(toast); // กล่องแจ้งเตือนอยู่ในภาพจำลองเหมือนส่วนอื่น
    const setObs = (bed, who, av, every, r, all) => {
      $('.ob-name', obs).textContent = who; $('.ob-meta', obs).textContent = `เตียง ${bed} · HN 0008886${14 + r}`;
      $('.ob-av', obs).className = 'tp-av ob-av ' + av;
      $('.ob-start', obs).textContent = hhmm(-(r - 1) * every - 3); $('.ob-bed', obs).textContent = bed;
      $$('.ob-title', obs).forEach(e => { e.textContent = `วัดสัญญาณชีพทุก ${every} นาที`; });
      $('.ob-every', obs).textContent = `ทุก ${every} นาที · ${all} รอบ · สัญญาณชีพ`;
      $('.ob-time', obs).textContent = hhmm();
      $('.ob-tl', obs).innerHTML = Array.from({ length: all }, (_, k) => {
        const st = k + 1 < r ? 'done' : k + 1 === r ? 'now' : 'next';
        return `<div class="ob-node s-${st}"><i></i><b>${hhmm((k + 1 - r) * every)}</b><small>${st === 'now' ? 'ถึงเวลาแล้ว' : st === 'done' ? 'พยาบาล ทดสอบ' : 'ครั้งที่ ' + (k + 1)}</small></div>`;
      }).join('');
      $$('.ob-row[data-v]', obs).forEach(e => { e.classList.remove('set'); $('b', e).textContent = 'ยังไม่วัด'; });
      $('.ob-okt', obs).textContent = `บันทึกรอบที่ ${r}/${all} แล้ว`;
      obs.classList.remove('saved'); $('.ob-btn', obs).textContent = 'บันทึก';
    };
    const openObs = async (r, every) => {
      tab.classList.add('obs-on'); await sleep(1100);
      for (const row of $$('.ob-row[data-v]', obs)) {
        moveTo(row, row.offsetWidth - 70, row.offsetHeight / 2); await sleep(520);
        tap(row); row.classList.add('set'); $('b', row).textContent = row.dataset.v; await sleep(260);
      }
      const btn = $('.ob-btn', obs);
      moveTo(btn, btn.offsetWidth / 2, btn.offsetHeight / 2); await sleep(650);
      tap(btn); btn.classList.add('press'); await sleep(250); btn.classList.remove('press');
      const node = $$('.ob-node', obs)[r - 1];
      if (node) { node.className = 'ob-node s-done'; $('small', node).textContent = 'พยาบาล ทดสอบ'; }
      const nx = $$('.ob-node', obs)[r];
      if (nx) { nx.className = 'ob-node s-soon'; $('small', nx).textContent = `อีก ${every} นาที`; }
      btn.textContent = '✓ ' + $('.ob-okt', obs).textContent; obs.classList.add('saved'); await sleep(1900);
      // ตัดกลับหน้าภาพรวม เริ่มสาธิตรอบใหม่
      tab.classList.remove('obs-on'); cursor.style.transform = 'translate(720px,430px)'; await sleep(800);
    };
    // แจ้งเตือน: สลับกัน ① กด "บันทึกรอบ" → เข้าหน้าสังเกตอาการ ② กด "อีก 5 นาที" → ปิดไปเฉย ๆ
    const showAlert = async () => {
      if (!toast) return;
      const [bed, who, av, every, r, all] = beds[ai % beds.length], save = ai % 2 === 0; ai++;
      $('#alTime').textContent = hhmm();
      $('#alWho').textContent = `เตียง ${bed} · ${who}`;
      $('#alSub').textContent = `วัดสัญญาณชีพทุก ${every} นาที · รอบที่ ${r}/${all}`;
      setObs(bed, who, av, every, r, all);
      toast.classList.remove('press', 'snz'); toast.classList.add('show');
      await sleep(1700);
      const ab = $(save ? '.al-save' : '.al-snooze', toast);
      moveTo(ab, ab.offsetWidth / 2, ab.offsetHeight / 2); await sleep(800);
      tap(ab); toast.classList.add(save ? 'press' : 'snz'); await sleep(450);
      toast.classList.remove('show');
      if (save) await openObs(r, every); else await sleep(900);
    };
    const cursor = document.createElement('div'); cursor.className = 'tp-cursor'; tab.appendChild(cursor);
    const offs = el => { let x = 0, y = 0; while (el && el !== tab) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return { x, y }; };
    let cx = 720, cy = 430;
    const moveTo = (el, dx, dy) => { const o = offs(el); cx = o.x + dx; cy = o.y + dy; cursor.style.transform = `translate(${cx}px,${cy}px)`; };
    // เอฟเฟกต์ตอนแตะ: จุดแตะยุบ + วงคลื่นกระจาย + ของที่ถูกแตะยุบ/เข้มขึ้นแวบหนึ่ง
    const tap = el => {
      cursor.classList.remove('click'); void cursor.offsetWidth; cursor.classList.add('click');
      for (const d of [0, 120]) {
        const rp = document.createElement('i'); rp.className = 'tp-ripple';
        rp.style.left = cx + 'px'; rp.style.top = cy + 'px'; rp.style.animationDelay = d + 'ms';
        tab.appendChild(rp); setTimeout(() => rp.remove(), 900 + d);
      }
      if (el) { el.classList.remove('tapped'); void el.offsetWidth; el.classList.add('tapped'); setTimeout(() => el.classList.remove('tapped'), 400); }
    };
    const names = ['นาย ก้องภพ สมมติ', 'น.ส. ฟ้าใส ตัวอย่าง', 'นาง มาลี ทดลอง', 'นาย ธนา จำลอง', 'ด.ญ. ใบเตย สมมติ'];
    const vits = [['BP 138/88', 3, 'o', 'Urgent'], ['HR 118', 2, 'o', 'Urgent'], ['BT 38.2', 4, 'g', 'Less Urgent'], ['SpO2 96%', 3, 'o', 'Urgent']];
    const groups = $$('.tp-group', tab);
    let qn = 23, cnt = 12, n = 0;
    cursor.style.transform = 'translate(700px,420px)';
    const run = async () => {
      while (true) {
        if (document.hidden) { await sleep(1000); continue; }
        const v = vits[n % vits.length], name = names[n % names.length]; n++;
        const g = groups.find(x => $('.tp-tag', x).classList.contains('esi-' + v[2])) || groups[1];
        const wrap = $('.tp-cards', g);
        const tmp = document.createElement('div');
        tmp.innerHTML = card({ esi: 0, vit: 'ยังไม่ได้วัด', name, qn, stay: '0 นาที', av: n % 2 ? 'm1' : 'f1' });
        const c = tmp.firstElementChild; c.classList.add('esi-n', 'enter'); c.classList.remove('esi-r', 'esi-o', 'esi-g');
        $('.tp-body > small', c).textContent = 'ยังไม่คัดกรอง · รอพยาบาลคัดกรอง';
        wrap.prepend(c);
        while (wrap.children.length > 3) wrap.lastElementChild.remove();
        cnt = cnt >= 16 ? 12 : cnt + 1; $('#tpCount').textContent = cnt; $('#tpWait').textContent = cnt;
        await sleep(1100);
        moveTo(c, 150, 70); await sleep(950);
        tap(c);
        c.classList.add('pick'); await sleep(450);
        c.classList.remove('esi-n'); c.classList.add('esi-' + v[2]);
        $('.tp-vit b', c).textContent = v[0];
        $('.tp-body > small', c).textContent = 'ฉุกเฉิน ผู้ป่วยตรวจโรคทั่วไป';
        const tagB = $('.tp-tag b', g); tagB.textContent = wrap.children.length;
        await sleep(700); c.classList.remove('pick');
        await openPatient(name, v, n % 2 ? 'm1' : 'f1');
        cursor.style.transform = 'translate(720px,430px)';
        qn++;
        await sleep(1400);
        if (n % 2 === 1) await showAlert(); else await sleep(1400);
      }
    };
    setTimeout(run, 1800);
  })();

  /* ---------- แผนภาพเส้นทาง ---------- */
  $('#journey').innerHTML = M.JOURNEY.map((j, k) => {
    const c = chapterById(j.chapter);
    const image = j.chapter === 'patient-arrival'
      ? 'assets/images/journey/thumb/patient-arrival.png'
      : j.chapter === 'triage'
        ? 'assets/images/journey/thumb/triage-patient.png'
        : j.chapter === 'nurse-assessment'
          ? 'assets/images/journey/thumb/patient-assessment.png'
          : j.chapter === 'er-workbench'
            ? 'assets/images/journey/thumb/er-workbench.png'
            : j.chapter === 'orders'
              ? 'assets/images/journey/thumb/er-treatment.png'
              : j.chapter === 'reevaluation'
                ? 'assets/images/journey/thumb/patient-reevaluation.png'
                : j.chapter === 'discharge'
                  ? 'assets/images/journey/thumb/care-summary.png'
                  : `assets/images/journey/er-step-${String(k + 1).padStart(2, '0')}-photo.jpg?v=20261202c`;
    return `<a class="flow-card" href="${chapterUrl(j.chapter)}" data-roles="${c ? c.roles.join(' ') : 'all'}" data-phase="${j.phase || ''}" style="--step:${k}">
      <span class="journey-symbol" aria-hidden="true"><img class="journey-image" src="${image}" alt="" loading="lazy"></span><span class="n">${String(k + 1).padStart(2, '0')}</span><span class="flow-copy"><strong>${esc(j.title)}</strong><small>${esc(j.desc)}</small><em class="flow-action">ดูวิธีใช้งาน</em></span></a>`;
  }).join('');

  /* ---------- แผนที่ 3 โซน ---------- */
  if ($('#flowPhases')) $('#flowPhases').innerHTML = (M.PHASES || []).map(p => {
    const steps = M.JOURNEY.map((j, k) => ({ ...j, k })).filter(j => j.phase === p.id);
    return `<li class="phase" data-phase="${p.id}"><button class="phase-head" type="button" data-phase="${p.id}"><span class="phase-num">${p.id}</span><span><em>${p.en}</em><strong>${esc(p.title)}</strong><small>${esc(p.desc)}</small></span></button>
      <div class="phase-steps">${steps.map(j => `<a href="${chapterUrl(j.chapter)}"><b>${String(j.k + 1).padStart(2, '0')}</b>${esc(j.title)}<i aria-hidden="true">↗</i></a>`).join('')}</div></li>`;
  }).join('');
  const setPhase = id => {
    $$('#flowMap [data-phase]').forEach(el => el.classList.toggle('is-on', el.dataset.phase === String(id)));
    $$('#journey .flow-card').forEach(el => el.classList.toggle('is-hl', !!id && el.dataset.phase === String(id)));
  };
  $$('#flowMap button[data-phase]').forEach(b => {
    ['mouseenter', 'focus', 'click'].forEach(ev => b.addEventListener(ev, () => setPhase(b.dataset.phase)));
  });
  if ($('#flowMap')) setPhase(1); // ไฮไลต์โซนใช้คู่กับแผนที่เท่านั้น
  const sc = $('#statChapters'); if (sc) sc.textContent = M.CHAPTERS.length;

  /* ---------- บทแนะนำ (FEATURED) — รูปจาก CHAPTER_IMG หรือภาพแทนอัตโนมัติ ---------- */
  const GROUP_ICON = M.GROUP_ICON || {};
  const groupIdx = id => Math.max(0, M.GROUPS.findIndex(g => g.id === id));
  const artFor = c => {
    const img = (M.CHAPTER_IMG || {})[c.id];
    if (img) return `<span class="rd-art"><img src="${img}" alt="" loading="lazy"></span>`;
    const g = M.GROUPS.find(x => x.id === c.group) || { title: '' };
    return `<span class="rd-art rd-auto g${groupIdx(c.group) % 7}"><i aria-hidden="true">${GROUP_ICON[c.group] || '＋'}</i><b>บทที่ ${c.num}</b><small>${esc(g.title)}</small></span>`;
  };
  const rc = $('#readyCards');
  const featured = (M.FEATURED || M.READY || []).slice(0, 4).map(id => chapterById(id)).filter(Boolean);
  if (rc) rc.innerHTML = featured.map(c => {
    const ready = (M.READY || []).includes(c.id);
    return `<a class="rd-card" href="${chapterUrl(c.id)}" data-roles="${c.roles.join(' ')}">
      ${artFor(c)}
      <span class="rd-body"><span class="rd-meta">บทที่ ${c.num} · <b class="${ready ? '' : 'draft'}">${ready ? 'พร้อมใช้' : 'กำลังจัดทำ'}</b></span><strong>${esc(c.title)}</strong><small>${esc(c.summary)}</small><em>อ่านบทนี้ →</em></span>
    </a>`;
  }).join('');

  /* ---------- การ์ดบทแยกหมวด ---------- */
  $('#groups').innerHTML = M.GROUPS.map((g, groupIndex) => {
    const items = M.CHAPTERS.filter(c => c.group === g.id);
    if (!items.length) return '';
    return `<section class="group" data-group="${g.id}"><div class="group-heading"><span class="group-index" aria-hidden="true">${String(groupIndex + 1).padStart(2, '0')}</span><h2>${esc(g.title)}</h2><span class="group-count">${items.length} บท</span></div><div class="cards">${items.map(c => `
      <a class="ch-card ${(M.READY || []).includes(c.id) ? 'is-ready' : 'is-draft'}" href="${chapterUrl(c.id)}" data-roles="${c.roles.join(' ')}">
        <span class="num">บทที่ ${c.num}</span><span class="status-badge">${(M.READY || []).includes(c.id) ? 'พร้อมใช้' : 'กำลังจัดทำ'}</span>${c.hasClip ? '<span class="clip-badge">▶ มีคลิป</span>' : ''}
        <strong>${esc(c.title)}</strong><small>${esc(c.summary)}</small></a>`).join('')}</div></section>`;
  }).join('');

  /* ---------- ตอบสนองบทบาท ---------- */
  Role.on(role => {
    const parent = Role.parent(role);
    $$('.role-card').forEach(b => { const on = b.dataset.role === role || b.dataset.role === parent; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    syncRoleVideos(role);
    syncNurseSubroles(role);
    let shown = 0;
    $$('.ch-card').forEach(a => { const roles = a.dataset.roles.split(' '), ok = Role.match(roles, role); a.hidden = !ok; if (ok) shown++; a.classList.toggle('for-you', Role.mine(roles, role)); });
    $$('.rd-card').forEach(a => { a.hidden = !Role.match(a.dataset.roles.split(' '), role); });
    $$('.group').forEach(g => {
      const visible = $$('.ch-card', g).filter(a => !a.hidden).length;
      g.hidden = visible === 0;
      const count = $('.group-count', g);
      if (count) count.textContent = `${visible} บท`;
    });
    $$('.flow-card').forEach(a => {
      const match = Role.match(a.dataset.roles.split(' '), role);
      a.classList.toggle('dim', !match);
      a.classList.toggle('role-match', role !== 'all' && match);
    });
    $('#homeCount').textContent = role === 'all' ? `ทั้งหมด ${M.CHAPTERS.length} บท` : `แสดง ${shown} บทสำหรับ${Role.name(role)}`;
  });
})(window.Manual);
