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
    if (kind === 'all') return `<span class="role-team-art"><span class="team-orbit"></span><span class="team-orbit orbit-two"></span><img class="team-person team-person--nurse" src="assets/images/roles/er_nurse.png" alt=""><img class="team-person team-person--doctor" src="assets/images/roles/er_doctor.png" alt=""><img class="team-person team-person--head" src="assets/images/roles/er_head.png" alt=""><span class="team-caption">ER CARE TEAM</span></span>`;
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

  /* ---------- แผนภาพเส้นทาง ---------- */
  $('#journey').innerHTML = M.JOURNEY.map((j, k) => {
    const c = chapterById(j.chapter);
    const image = j.chapter === 'patient-arrival'
      ? 'assets/images/journey/patient-arrival.png'
      : j.chapter === 'triage'
        ? 'assets/images/journey/triage-patient.png'
        : j.chapter === 'nurse-assessment'
          ? 'assets/images/journey/patient-assessment.png'
          : j.chapter === 'er-workbench'
            ? 'assets/images/journey/er-workbench.png'
            : j.chapter === 'orders'
              ? 'assets/images/journey/er-treatment.png'
              : j.chapter === 'reevaluation'
                ? 'assets/images/journey/patient-reevaluation.png'
                : j.chapter === 'discharge'
                  ? 'assets/images/journey/care-summary.png'
                  : `assets/images/journey/er-step-${String(k + 1).padStart(2, '0')}-photo.jpg?v=20261202c`;
    return `<a class="flow-card" href="${chapterUrl(j.chapter)}" data-roles="${c ? c.roles.join(' ') : 'all'}" data-phase="${j.phase || ''}" style="--step:${k}">
      <span class="journey-symbol" aria-hidden="true"><img class="journey-image" src="${image}" alt="" loading="lazy"></span><span class="n">${String(k + 1).padStart(2, '0')}</span><span class="flow-copy"><strong>${esc(j.title)}</strong><small>${esc(j.desc)}</small><em class="flow-action">ดูวิธีใช้งาน</em></span></a>`;
  }).join('');

  /* ---------- แผนที่ 3 โซน ---------- */
  $('#flowPhases').innerHTML = (M.PHASES || []).map(p => {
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
  setPhase(1);
  const sc = $('#statChapters'); if (sc) sc.textContent = M.CHAPTERS.length;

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
