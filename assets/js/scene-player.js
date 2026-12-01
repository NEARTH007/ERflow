/* =========================================================================
   assets/js/scene-player.js — คอมโพเนนต์ตัวเล่นคลิปแบบ "ประกอบสด"
   ใช้:
     const player = Manual.ScenePlayer(rootElement, scene, {
       onSegment(i, seg) {},          // เรียกเมื่อเปลี่ยนขั้น (i=-1 intro, i=segments.length outro)
     });
     player.play() / pause() / toggle() / seek(sec) / stepTo(i) / applyRole(role)
     player.segments  (มี start/end/cues ให้)   player.total
     player.paintStill(canvas, i, cssWidth, dim)  // วาดภาพนิ่งของขั้น i (thumbnail/lightbox)
     player.toVTT()                                 // คำบรรยายทั้งหมดเป็น WebVTT

   แหล่งเวลา (clock) เลือกอัตโนมัติ ตามลำดับ:
     1) scene.video.current && scene.video.src  → เล่นไฟล์ mp4 ที่ render แล้ว
     2) ขั้นนั้นมี audio                          → เวลาของไฟล์เสียงเป็นนาฬิกาหลัก
     3) ไม่มีเสียง                                → นาฬิกาภายใน (requestAnimationFrame)
   ========================================================================= */
window.Manual = window.Manual || {};
(function (M) {
  'use strict';
  const { $, $$, clamp, esc, fmt, reduceMotion, store, toast } = M.util;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const FONT = "'Sarabun','Noto Sans Thai','Leelawadee UI','Tahoma',sans-serif";
  const MOCK_W = 1350, MOCK_H = 610;
  const MENU = ['รับผู้ป่วย', 'คัดแยก (Triage)', 'ประเมิน', 'ER Workbench', 'คำสั่งตรวจ/รักษา', 'ติดตามอาการ', 'ส่งต่อ/จำหน่าย'];

  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12 18 6v12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 6l8.5 6L6 18z"/></svg>',
    cc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6"/></svg>',
    fs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    voice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>',
  };
  M.ICON = ICON;

  /* ---------------- ตัวช่วยวาด ---------------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /** focus → [x,y,w,h] แบบ 0..1  (รับได้ทั้ง array แบบต้นฉบับ และ {kind,i} สำหรับหน้าจอจำลอง) */
  function regionRect(f) {
    if (Array.isArray(f)) return f;
    const k = (f && f.i) || 0;
    switch (f && f.kind) {
      case 'menu':   return [0.008, 0.14 + k * 0.075, 0.145, 0.06];
      case 'field':  return [0.18 + k * 0.205, 0.14, 0.19, 0.085];
      case 'row':    return [0.18, 0.34 + k * 0.085, 0.8, 0.07];
      case 'rows':   return [0.18, 0.27, 0.8, 0.56];
      case 'button': return [0.855 - k * 0.15, 0.88, 0.13, 0.08];
      default:       return [0.18, 0.14, 0.8, 0.7];
    }
  }
  function statusColor(s) {
    if (/ขาด|ไม่ผ่าน|หมดอายุ|ระงับ|ไม่ตรง/.test(s)) return ['#fee2e2', '#b91c1c'];
    if (/รอ|จ่ายก่อน/.test(s)) return ['#fef3c7', '#b45309'];
    if (/ผ่าน|ครบ|พร้อม|รับแล้ว|ในรอบ|ใช้แล้ว/.test(s)) return ['#dcfce7', '#15803d'];
    return ['#e5e7eb', '#374151'];
  }
  /** หน้าจอจำลอง (ใช้ตอนยังไม่มีภาพจริง) วาดในพิกัด MOCK_W × MOCK_H */
  function drawMock(ctx, sc) {
    const W = MOCK_W, H = MOCK_H, R = ([x, y, w, h]) => [x * W, y * H, w * W, h * H];
    ctx.save(); ctx.beginPath(); rr(ctx, 0, 0, W, H, 14); ctx.clip();
    ctx.fillStyle = '#f4f6f8'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#123f78'; ctx.fillRect(0, 0, W, 52);
    ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.font = `600 22px ${FONT}`;
    ctx.fillText('คู่มือ ER · ภาพสาธิต  ›  ' + (sc.title || ''), 22, 27);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(W - 34, 26, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8eef0'; ctx.fillRect(0, 52, 0.16 * W, H);
    (sc.menuItems || MENU).forEach((m, k) => {
      const [x, y, w, h] = R(regionRect({ kind: 'menu', i: k }));
      if (k === sc.menu) { ctx.fillStyle = '#dceeff'; ctx.beginPath(); rr(ctx, x, y, w, h, 8); ctx.fill(); }
      ctx.fillStyle = k === sc.menu ? '#145da8' : '#456078'; ctx.font = `${k === sc.menu ? 700 : 500} 17px ${FONT}`; ctx.fillText(m, x + 12, y + h / 2);
    });
    (sc.fields || []).forEach((f, k) => {
      const [x, y, w, h] = R(regionRect({ kind: 'field', i: k }));
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#cfdad9'; ctx.lineWidth = 1.5; ctx.beginPath(); rr(ctx, x, y, w, h, 8); ctx.fill(); ctx.stroke();
      const [lab, val = ''] = f.split(/:\s*/);
      ctx.fillStyle = '#6b7f7d'; ctx.font = `500 14px ${FONT}`; ctx.fillText(lab, x + 12, y + h * 0.3);
      ctx.fillStyle = '#17302e'; ctx.font = `600 18px ${FONT}`; ctx.fillText(val, x + 12, y + h * 0.7);
    });
    const tx = 0.18 * W, tw = 0.8 * W, hy = 0.275 * H;
    ctx.fillStyle = '#dfe8e7'; ctx.beginPath(); rr(ctx, tx, hy, tw, 0.055 * H, 6); ctx.fill();
    ctx.fillStyle = '#45605d'; ctx.font = `700 15px ${FONT}`;
    ['รายการ', 'จำนวน / ข้อมูล', 'สถานะ'].forEach((h, c) => ctx.fillText(h, tx + 16 + [0, 0.5, 0.75][c] * tw, hy + 0.0275 * H));
    (sc.rows || []).forEach((row, k) => {
      const [x, y, w, h] = R(regionRect({ kind: 'row', i: k }));
      ctx.fillStyle = k % 2 ? '#fbfcfc' : '#fff'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#e3eaea'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
      ctx.fillStyle = '#17302e'; ctx.font = `500 17px ${FONT}`; ctx.fillText(row[0], x + 16, y + h / 2); ctx.fillText(row[1], x + 16 + 0.5 * w, y + h / 2);
      const [bg, fg] = statusColor(row[2]); ctx.font = `700 14px ${FONT}`; const pw = ctx.measureText(row[2]).width + 22;
      ctx.fillStyle = bg; ctx.beginPath(); rr(ctx, x + 16 + 0.75 * w, y + h / 2 - 13, pw, 26, 13); ctx.fill();
      ctx.fillStyle = fg; ctx.fillText(row[2], x + 27 + 0.75 * w, y + h / 2 + 1);
    });
    (sc.buttons || []).forEach((b, k) => {
      const [x, y, w, h] = R(regionRect({ kind: 'button', i: k }));
      ctx.beginPath(); rr(ctx, x, y, w, h, 9);
      if (k === 0) { ctx.fillStyle = '#145da8'; ctx.fill(); ctx.fillStyle = '#fff'; }
      else { ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#145da8'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#145da8'; }
      ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(b, x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left';
    });
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText('ภาพจำลองเพื่อสาธิต · ไม่ใช่หน้าจอ HOSxP จริง', W - 20, H - 15); ctx.textAlign = 'left';
    ctx.restore();
  }
  function drawCover(ctx, src, W, H) { // วาดรูป/วิดีโอเต็มกรอบแบบ object-fit: cover
    const sw = src.videoWidth || src.naturalWidth || W, sh = src.videoHeight || src.naturalHeight || H, s = Math.max(W / sw, H / sh);
    ctx.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
  }

  /* =======================================================================
     ScenePlayer
     ======================================================================= */
  M.ScenePlayer = function (root, scene, opts = {}) {
    const base = scene.base || '';
    const url = p => p ? base + p + (scene.rev ? (p.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(scene.rev) : '') : null;

    /* ---------- TIMELINE ---------- */
    function makeCues(seg) {
      const parts = String(seg.subtitle || '').trim().split(/\s+/).filter(Boolean);
      const chunks = [];
      for (const p of parts) {
        const last = chunks[chunks.length - 1];
        if (last && (last.length < 12 || p.length < 5) && (last + p).length < 46) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p);
      }
      const lead = 0.3, tail = 0.4, usable = Math.max(0.5, seg.duration - lead - tail);
      const total = chunks.reduce((a, c) => a + c.length, 0) || 1;
      let t = seg.start + lead;
      return chunks.map(text => { const d = usable * text.length / total; const c = { start: t, end: t + d, text }; t += d; return c; });
    }
    const INTRO = (scene.intro && scene.intro.duration) || 0, OUTRO = (scene.outro && scene.outro.duration) || 0;
    let acc = INTRO;
    const SEGS = scene.segments.map((s, i) => {
      const seg = { ...s, i, start: acc, focusRect: regionRect(s.focus) };
      seg.dims = s.screen && s.screen.src ? (s.screen.size || [MOCK_W, MOCK_H]) : [MOCK_W, MOCK_H];
      acc += s.duration; seg.end = acc; seg.cues = makeCues(seg);
      return seg;
    });
    const OUTRO_START = acc, TOTAL = acc + OUTRO;
    const segAt = t => { if (t < INTRO) return -1; for (const s of SEGS) if (t < s.end) return s.i; return SEGS.length; };

    /* ---------- สื่อ (รูป, เสียง, คลิป) ---------- */
    const images = SEGS.map(s => {
      if (!s.screen || !s.screen.src) return null;
      const img = new Image(); img.decoding = 'async'; img.src = url(s.screen.src);
      img.onload = () => { if (!s.screen.size) s.dims = [img.naturalWidth, img.naturalHeight]; };
      img.onerror = () => { img.failed = true; };
      return img;
    });
    const audioCache = new Map();
    function audioFor(i) {
      const p = i === -1 ? scene.intro && scene.intro.audio : SEGS[i] && SEGS[i].audio;
      if (!p) return null;
      if (!audioCache.has(i)) { const a = new Audio(url(p)); a.preload = 'auto'; audioCache.set(i, a); }
      return audioCache.get(i);
    }
    function makeClip(p, loop) {
      if (!p) return null;
      const v = document.createElement('video'); v.src = url(p); v.muted = true; v.playsInline = true; v.loop = !!loop; v.preload = 'auto';
      return v;
    }
    const clips = { bg: makeClip(scene.background, true), intro: makeClip(scene.intro && scene.intro.clip), outro: makeClip(scene.outro && scene.outro.clip) };

    /* ---------- DOM ---------- */
    root.classList.add('player');
    root.innerHTML = `
      <div class="stage">
        <canvas></canvas>
        <div class="stage-top"><span class="badge"></span><span class="lbl"></span></div>
        <div class="subtitle" aria-live="polite"></div>
        <button class="big-play" type="button" aria-label="เล่น">${ICON.play}</button>
      </div>
      <div class="controls">
        <button class="ibtn" data-act="prev" type="button" aria-label="ขั้นตอนก่อนหน้า" title="ขั้นก่อนหน้า (,)">${ICON.prev}</button>
        <button class="ibtn" data-act="toggle" type="button" aria-label="เล่น" title="เล่น/หยุด (Space)">${ICON.play}</button>
        <button class="ibtn" data-act="next" type="button" aria-label="ขั้นตอนถัดไป" title="ขั้นถัดไป (.)">${ICON.next}</button>
        <div class="track" role="slider" tabindex="0" aria-label="ตำแหน่งในคลิป" aria-valuemin="0" aria-valuemax="${Math.floor(TOTAL)}">
          <div class="rail"><div class="fill"></div></div>
          ${SEGS.map(s => `<span class="mk" data-i="${s.i}" style="left:${s.start / TOTAL * 100}%"></span>`).join('')}
          <div class="thumb"></div><div class="tip"></div>
        </div>
        <span class="time">0:00 / ${fmt(TOTAL)}</span>
        <select class="rate" aria-label="ความเร็ว">${[0.75, 1, 1.25, 1.5, 2].map(r => `<option value="${r}">${r}x</option>`).join('')}</select>
        <button class="txt-btn" data-act="cc" type="button" title="คำบรรยาย (C)"></button>
        <button class="ibtn" data-act="tts" type="button" aria-label="เสียงสังเคราะห์" title="อ่านออกเสียง (V)">${ICON.voice}</button>
        <button class="ibtn" data-act="fs" type="button" aria-label="เต็มจอ" title="เต็มจอ (F)">${ICON.fs}</button>
      </div>
      <nav class="chips" aria-label="ขั้นตอนในคลิป">
        <button class="chip" type="button" data-i="-1"><b>0:00</b>เริ่มต้น</button>
        ${SEGS.map(s => `<button class="chip" type="button" data-i="${s.i}"><b>${fmt(s.start)}</b>${esc(s.label)}</button>`).join('')}
      </nav>
      <div class="player-foot">
        <label><input type="checkbox" data-act="mine"> เล่นเฉพาะขั้นของบทบาทฉัน</label>
        <button class="link" type="button" data-act="copy">${ICON.link} คัดลอกลิงก์ช่วงนี้</button>
        <button class="link" type="button" data-act="vtt">${ICON.dl} คำบรรยาย .vtt</button>
        <span class="keys">คีย์ลัด: Space ← → , . C V F 1–9</span>
      </div>`;
    const q = s => root.querySelector(s);
    const stage = q('.stage'), cv = q('canvas'), track = q('.track');
    let ctx = cv.getContext('2d');   // let: paintStill สลับไปวาดบน canvas อื่นชั่วคราว
    const chipEls = $$('.chip', root), chipOf = i => chipEls[i + 1];

    const P = {
      t: 0, playing: false, seg: -99, cue: null, visible: true,
      rate: store.get('rate', 1), captions: store.get('cc', true), tts: store.get('tts', false), mineOnly: store.get('mineOnly', false),
      role: 'all',
    };
    q('.rate').value = String(P.rate);

    /* ---------- โหมดวิดีโอที่ render แล้ว ---------- */
    let vid = null;
    if (scene.video && scene.video.current && scene.video.src) {
      vid = document.createElement('video'); vid.className = 'scene-video'; vid.src = url(scene.video.src); vid.playsInline = true; vid.preload = 'metadata';
      stage.insertBefore(vid, cv); cv.hidden = true; q('[data-act=tts]').hidden = true;
      vid.addEventListener('ended', () => pause());
    }

    /* ---------- ขนาด canvas ---------- */
    let W = 0, H = 0, DPR = 1;
    const ro = new ResizeObserver(() => {
      const r = stage.getBoundingClientRect(); DPR = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    }); ro.observe(stage);
    const vis = new IntersectionObserver(es => { P.visible = es[0].isIntersecting; }); vis.observe(stage);

    /* ---------- RENDER ---------- */
    function bg(t) {
      if (clips.bg && clips.bg.readyState >= 2) { drawCover(ctx, clips.bg, W, H); ctx.fillStyle = 'rgba(6,30,32,.35)'; ctx.fillRect(0, 0, W, H); return; }
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#092650'); g.addColorStop(.55, '#105394'); g.addColorStop(1, '#1686b2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    function drawMedicalMark(x, y, s, a) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.shadowColor = 'rgba(86,224,255,.65)'; ctx.shadowBlur = s * .65;
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); rr(ctx, -s, -s, s * 2, s * 2, s * .45); ctx.fill();
      ctx.strokeStyle = 'rgba(194,245,255,.9)'; ctx.lineWidth = Math.max(2, s * .22); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * .42, 0); ctx.lineTo(s * .42, 0); ctx.moveTo(0, -s * .42); ctx.lineTo(0, s * .42); ctx.stroke(); ctx.restore();
    }
    function drawIntro(p, now) {
      bg(now);
      const clipOn = clips.intro && clips.intro.readyState >= 2;
      if (clipOn) { drawCover(ctx, clips.intro, W, H); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(0, H * .18, W, H * .26); }  // แถบมืดให้อ่านชื่อเรื่องออก
      else {
        ctx.strokeStyle = 'rgba(100,220,255,.3)'; ctx.lineWidth = Math.max(2, W / 200);
        ctx.beginPath(); ctx.ellipse(W / 2, H * .68, W * .38, H * .17, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 6; i++) { const a = now * .38 + i * Math.PI / 3; drawMedicalMark(W / 2 + Math.cos(a) * W * .38, H * .68 + Math.sin(a) * H * .17, W * .022, Math.sin(a) * .16); }
      }
      const al = ease(clamp(p * 3, 0, 1)) * (1 - ease(clamp((p - .85) / .15, 0, 1)));
      ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#8be9ff'; ctx.font = `600 ${Math.round(W * .022)}px ${FONT}`; ctx.fillText(`${scene.brand || ''} · บทที่ ${scene.num || ''}`, W / 2, H * .3);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(W * .042)}px ${FONT}`; ctx.fillText(scene.title, W / 2, H * .3 + W * .055);
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    function drawOutro(p, now) {
      bg(now);
      if (clips.outro && clips.outro.readyState >= 2) { drawCover(ctx, clips.outro, W, H); return; }
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(W * .036)}px ${FONT}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText('จบการสาธิต · เลือกหัวข้อเพื่ออ่านต่อ', W / 2, H * .2);
      const list = SEGS, n = list.length, cols = 4, cw = W * .2, ch = H * .12, gx = W * .025;
      const x0 = (W - (cols * cw + (cols - 1) * gx)) / 2;
      ctx.textBaseline = 'middle';
      list.forEach((s, i) => {
        const r = Math.floor(i / cols), c = i % cols, x = x0 + c * (cw + gx), y = H * .3 + r * (ch + H * .04), on = clamp(p * n * 1.6 - i, 0, 1);
        ctx.globalAlpha = .25 + .75 * on; ctx.fillStyle = on > .99 ? '#145da8' : 'rgba(255,255,255,.12)';
        ctx.beginPath(); rr(ctx, x, y, cw, ch, ch * .3); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `600 ${Math.round(W * .017)}px ${FONT}`; ctx.fillText(`${s.i + 1}. ${s.label}`, x + cw / 2, y + ch / 2);
      });
      ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    /** วาดหน้าจอของขั้น (ภาพจริงหรือจำลอง) ในพิกัด dims */
    function drawScreen(seg) {
      const [sw, sh] = seg.dims, img = images[seg.i];
      if (img) {
        if (img.complete && img.naturalWidth) { ctx.save(); ctx.beginPath(); rr(ctx, 0, 0, sw, sh, 14); ctx.clip(); ctx.drawImage(img, 0, 0, sw, sh); ctx.restore(); }
        else { ctx.fillStyle = '#e8eef0'; ctx.fillRect(0, 0, sw, sh); ctx.fillStyle = '#45605d'; ctx.font = `600 ${sw / 40}px ${FONT}`; ctx.textAlign = 'center';
          ctx.fillText(img.failed ? 'ไม่พบไฟล์ภาพ: ' + seg.screen.src : 'กำลังโหลดภาพ…', sw / 2, sh / 2); ctx.textAlign = 'left'; }
      } else drawMock(ctx, seg.screen || {});
    }
    function drawSpot(seg, k, now, s, dim = true) {
      if (k <= .01) return;
      const [sw, sh] = seg.dims, f = seg.focusRect, x = f[0] * sw, y = f[1] * sh, w = f[2] * sw, h = f[3] * sh;
      const pulse = reduceMotion ? .5 : (Math.sin(now * 4.2) + 1) / 2, pad = (6 + pulse * 5) * sw / MOCK_W;
      if (dim) { ctx.fillStyle = `rgba(6,22,26,${.5 * k})`; ctx.beginPath(); ctx.rect(0, 0, sw, sh); rr(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, 12); ctx.fill('evenodd'); }
      ctx.strokeStyle = `rgba(69,200,242,${k})`; ctx.lineWidth = (3 + pulse * 2) / Math.max(s, .05) * (dim ? 1 : .5);
      ctx.beginPath(); rr(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, 12); ctx.stroke();
    }
    /** กล้อง: เห็นทั้งจอ → ซูมเข้าจุด focus → ค้าง → ซูมออกท้ายขั้น */
    function camera(seg, p) {
      const [sw, sh] = seg.dims, f = seg.focusRect;
      const s0 = Math.min(W * .92 / sw, H * .8 / sh), ox0 = (W - sw * s0) / 2, oy0 = (H - sh * s0) / 2 - H * .02;
      const fcx = (f[0] + f[2] / 2) * sw, fcy = (f[1] + f[3] / 2) * sh;
      const s1 = clamp(W * .42 / (f[2] * sw), s0, s0 * 2.4);
      const ox1 = clamp(W / 2 - fcx * s1, W - sw * s1 - W * .04, W * .04), oy1 = clamp(H * .46 - fcy * s1, H - sh * s1 - H * .12, H * .08);
      const zin = ease(clamp((p - .1) / .22, 0, 1)), zout = ease(clamp((p - .88) / .12, 0, 1)), k = reduceMotion ? 0 : zin * (1 - zout);
      return { s: lerp(s0, s1, k), ox: lerp(ox0, ox1, k), oy: lerp(oy0, oy1, k), spot: reduceMotion ? 1 : zin * (1 - zout * .6) };
    }
    function drawSegment(seg, p, now) {
      bg(now);
      const cam = camera(seg, p), [sw, sh] = seg.dims;
      ctx.save(); ctx.translate(cam.ox, cam.oy); ctx.scale(cam.s, cam.s);
      ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
      ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); rr(ctx, 0, 0, sw, sh, 14); ctx.fill(); ctx.shadowColor = 'transparent';
      drawScreen(seg); drawSpot(seg, cam.spot, now, cam.s);
      ctx.restore();
      const fade = 1 - clamp(p * seg.duration / .35, 0, 1);
      if (fade > 0) { ctx.fillStyle = `rgba(8,29,61,${fade})`; ctx.fillRect(0, 0, W, H); }
    }
    function render() {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const t = P.t, i = segAt(t), now = performance.now() / 1000;
      if (i < 0) drawIntro(INTRO ? t / INTRO : 1, now);
      else if (i >= SEGS.length) drawOutro(OUTRO ? (t - OUTRO_START) / OUTRO : 1, now);
      else { const s = SEGS[i]; drawSegment(s, (t - s.start) / s.duration, now); }
    }

    /* ---------- CLOCK ---------- */
    function syncClip(v, localT) {
      if (!v || v.readyState < 2) return;
      if (Math.abs(v.currentTime - localT) > .35 && (!v.duration || localT < v.duration)) v.currentTime = localT;
      v.playbackRate = P.rate;
      if (P.playing && v.paused) v.play().catch(() => {});
      if (!P.playing && !v.paused) v.pause();
    }
    let last = 0;
    function loop(now) {
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
      if (vid) { P.t = vid.currentTime || 0; }
      else if (P.playing) {
        const au = audioFor(P.seg);
        if (au && !au.paused && !au.ended) P.t = (P.seg === -1 ? 0 : SEGS[P.seg].start) + au.currentTime;   // เสียงเป็นนาฬิกาหลัก
        else P.t += dt * P.rate;
        if (P.t >= TOTAL) { P.t = TOTAL; pause(); }
      }
      if (!vid) {
        const i = segAt(P.t);
        if (clips.bg) syncClip(clips.bg, (P.t % (clips.bg.duration || 1e9)));
        if (clips.intro) syncClip(clips.intro, i < 0 ? P.t : 0);
        if (clips.outro) syncClip(clips.outro, i >= SEGS.length ? P.t - OUTRO_START : 0);
      }
      update();
      if (!vid && P.visible && W) render();
      raf = requestAnimationFrame(loop);
    }
    let raf = requestAnimationFrame(loop);

    /* ---------- UPDATE UI ---------- */
    function update() {
      const i = segAt(P.t);
      if (P.playing && P.mineOnly && P.role !== 'all' && i >= 0 && i < SEGS.length && !M.Role.match(SEGS[i].roles, P.role)) {
        const nx = SEGS.find(s => s.i > i && M.Role.match(s.roles, P.role));
        seek(nx ? nx.start : OUTRO_START); return;
      }
      if (i !== P.seg) onSegmentChange(i);
      const seg = SEGS[i];
      const cue = seg ? seg.cues.find(c => P.t >= c.start && P.t < c.end) || null : null;
      if (cue !== P.cue) { P.cue = cue; q('.subtitle').textContent = cue ? cue.text : ''; }
      const f = TOTAL ? P.t / TOTAL : 0;
      q('.fill').style.width = f * 100 + '%'; q('.thumb').style.left = f * 100 + '%';
      const tt = fmt(P.t) + ' / ' + fmt(TOTAL);
      if (q('.time').textContent !== tt) { q('.time').textContent = tt; track.setAttribute('aria-valuenow', Math.floor(P.t)); track.setAttribute('aria-valuetext', tt); }
      const ch = chipOf(i);
      if (ch) { const s0 = i < 0 ? 0 : seg ? seg.start : OUTRO_START, d = i < 0 ? INTRO : seg ? seg.duration : OUTRO; ch.style.setProperty('--p', d ? clamp((P.t - s0) / d, 0, 1) : 1); }
    }
    function onSegmentChange(i) {
      P.seg = i;
      chipEls.forEach(c => { c.removeAttribute('aria-current'); c.style.removeProperty('--p'); });
      const ch = chipOf(i);
      if (ch) { ch.setAttribute('aria-current', 'step'); const nav = ch.parentElement; nav.scrollLeft = ch.offsetLeft - nav.clientWidth / 2; }
      const seg = SEGS[i];
      q('.badge').textContent = i < 0 ? 'เริ่มต้น' : seg ? `ขั้นที่ ${i + 1}/${SEGS.length}` : 'สรุป';
      q('.lbl').textContent = seg ? seg.label : i < 0 ? '' : 'จบเส้นทาง';
      audioCache.forEach(a => a.pause());
      if (P.playing) { startAudio(); speak(); }
      opts.onSegment && opts.onSegment(i, seg);
    }
    function startAudio() {
      const au = audioFor(P.seg); if (!au || vid) return;
      const start = P.seg === -1 ? 0 : SEGS[P.seg] ? SEGS[P.seg].start : 0;
      try { au.currentTime = Math.max(0, P.t - start); } catch {}
      au.playbackRate = P.rate; au.play().catch(() => {});
    }
    function speak() {  // Web Speech API — ใช้เมื่อขั้นนั้นไม่มีไฟล์เสียง
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      if (!P.tts || !P.playing || vid || audioFor(P.seg)) return;
      const seg = SEGS[P.seg]; if (!seg) return;
      const rest = seg.cues.filter(c => c.end > P.t).map(c => c.text).join(' '); if (!rest) return;
      const u = new SpeechSynthesisUtterance(rest); u.lang = 'th-TH'; u.rate = P.rate;
      const v = speechSynthesis.getVoices().find(v => /^th/i.test(v.lang)); if (v) u.voice = v;
      speechSynthesis.speak(u);
    }

    /* ---------- COMMANDS ---------- */
    function syncButtons() {
      root.classList.toggle('playing', P.playing);
      const tb = q('[data-act=toggle]'); tb.innerHTML = P.playing ? ICON.pause : ICON.play; tb.setAttribute('aria-label', P.playing ? 'หยุดชั่วคราว' : 'เล่น');
      root.classList.toggle('no-cc', !P.captions);
      const cc = q('[data-act=cc]'); cc.innerHTML = ICON.cc + (P.captions ? ' คำบรรยาย เปิด' : ' คำบรรยาย ปิด'); cc.setAttribute('aria-pressed', String(P.captions));
      q('[data-act=tts]').setAttribute('aria-pressed', String(P.tts));
      q('[data-act=mine]').checked = P.mineOnly;
    }
    function play() {
      if (P.t >= TOTAL - .05) P.t = 0;
      P.playing = true;
      if (vid) { vid.currentTime = P.t; vid.playbackRate = P.rate; vid.play().catch(() => { P.playing = false; syncButtons(); }); }
      P.seg = -99; syncButtons();
    }
    function pause() {
      P.playing = false; if (vid) vid.pause();
      audioCache.forEach(a => a.pause()); if ('speechSynthesis' in window) speechSynthesis.cancel();
      Object.values(clips).forEach(v => v && v.pause());
      syncButtons();
    }
    const toggle = () => P.playing ? pause() : play();
    function seek(t) { P.t = clamp(t, 0, TOTAL); if (vid) vid.currentTime = P.t; P.seg = -99; P.cue = undefined; update(); }
    function stepTo(i) { seek(i < 0 ? 0 : i >= SEGS.length ? OUTRO_START : SEGS[i].start); }
    function stepBy(d) {
      const i = segAt(P.t);
      if (d < 0 && i >= 0 && i < SEGS.length && P.t - SEGS[i].start > 2) return stepTo(i);   // กลับต้นขั้นเดิมก่อน
      stepTo(clamp(i + d, -1, SEGS.length));
    }

    /* ---------- EVENTS ---------- */
    stage.addEventListener('click', e => { if (!e.target.closest('.big-play')) toggle(); });
    q('.big-play').addEventListener('click', play);
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'toggle') toggle();
      else if (a === 'prev') stepBy(-1);
      else if (a === 'next') stepBy(1);
      else if (a === 'cc') { P.captions = !P.captions; store.set('cc', P.captions); syncButtons(); }
      else if (a === 'tts') {
        if (!('speechSynthesis' in window)) return toast('เบราว์เซอร์นี้ไม่รองรับเสียงสังเคราะห์');
        P.tts = !P.tts; store.set('tts', P.tts); syncButtons(); speak();
        toast(P.tts ? 'เปิดเสียงสังเคราะห์ (ใช้เฉพาะขั้นที่ไม่มีไฟล์เสียง)' : 'ปิดเสียงสังเคราะห์');
      }
      else if (a === 'fs') document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen && root.requestFullscreen().catch(() => {});
      else if (a === 'copy') copyLink();
      else if (a === 'vtt') downloadVTT();
    });
    q('[data-act=mine]').addEventListener('change', e => { P.mineOnly = e.target.checked; store.set('mineOnly', P.mineOnly); });
    q('.chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { stepTo(+c.dataset.i); if (!P.playing) play(); } });
    q('.rate').addEventListener('change', e => {
      P.rate = +e.target.value; store.set('rate', P.rate);
      if (vid) vid.playbackRate = P.rate; audioCache.forEach(a => a.playbackRate = P.rate); if (P.playing) speak();
    });
    // progress bar: คลิก / ลาก / tooltip ชื่อขั้น
    const tAtX = x => { const r = track.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * TOTAL; };
    function tip(x) {
      const t = tAtX(x), i = segAt(t), r = track.getBoundingClientRect(), el = q('.tip');
      el.textContent = fmt(t) + ' · ' + (i < 0 ? 'เริ่มต้น' : SEGS[i] ? SEGS[i].label : 'สรุปท้าย');
      el.style.left = clamp(x - r.left, 40, r.width - 40) + 'px';
    }
    track.addEventListener('pointermove', e => { tip(e.clientX); if (track.classList.contains('drag')) seek(tAtX(e.clientX)); });
    track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); track.classList.add('drag'); seek(tAtX(e.clientX)); tip(e.clientX); });
    track.addEventListener('pointerup', () => track.classList.remove('drag'));
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { seek(P.t + 5); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { seek(P.t - 5); e.preventDefault(); }
      if (e.key === 'Home') { seek(0); e.preventDefault(); }
      if (e.key === 'End') { seek(TOTAL); e.preventDefault(); }
    });
    // คีย์ลัด: ทำงานเมื่อตัวเล่นอยู่บนจอ
    document.addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea,dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' && e.target.closest('button,[role=slider]')) return;
      const r = stage.getBoundingClientRect(); if (!(r.bottom > 0 && r.top < innerHeight) && !document.fullscreenElement) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'k') { toggle(); e.preventDefault(); }
      else if (k === 'arrowright' && e.target !== track) seek(P.t + 5);
      else if (k === 'arrowleft' && e.target !== track) seek(P.t - 5);
      else if (k === '.') stepBy(1);
      else if (k === ',') stepBy(-1);
      else if (k === 'c') q('[data-act=cc]').click();
      else if (k === 'v' && !vid) q('[data-act=tts]').click();
      else if (k === 'f') q('[data-act=fs]').click();
      else if (/^[1-9]$/.test(k)) stepTo(+k - 1);
    });

    /* ---------- DEEP LINK  #t=1:26 ---------- */
    function readHash() {
      const m = location.hash.match(/t=(\d+(?::\d{1,2})?)/); if (!m) return;
      const [a, b] = m[1].split(':'), t = b === undefined ? +a : (+a) * 60 + (+b);
      if (!isNaN(t)) { seek(t); root.scrollIntoView({ block: 'center' }); }
    }
    addEventListener('hashchange', readHash);
    async function copyLink() {
      const link = location.href.split('#')[0] + '#t=' + fmt(P.t);
      try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์ที่ ' + fmt(P.t) + ' แล้ว'); }
      catch { try { history.replaceState(null, '', '#t=' + fmt(P.t)); } catch {} toast('ใส่เวลาไว้ในแถบที่อยู่แล้ว คัดลอกจากตรงนั้นได้'); }
    }

    /* ---------- WebVTT ---------- */
    function toVTT() {
      const ts = t => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3.6e6), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
      let out = `WEBVTT\n\nNOTE ${scene.title}\n\n`, n = 1;
      SEGS.forEach(s => s.cues.forEach(c => { out += `${n++}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n\n`; }));
      return out;
    }
    function downloadVTT() {
      const text = toVTT();
      navigator.clipboard && navigator.clipboard.writeText(text).then(() => toast('คัดลอกคำบรรยาย .vtt แล้ว'), () => {});
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
      a.download = (scene.id || 'scene') + '.th.vtt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    /* ---------- ภาพนิ่ง ---------- */
    function paintStill(canvas, i, cssW, dim) {
      const seg = SEGS[i], [sw, sh] = seg.dims, dpr = Math.min(devicePixelRatio || 1, 2), cssH = cssW * sh / sw;
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      const c2 = canvas.getContext('2d'), s = cssW / sw, keep = ctx;
      ctx = c2;   // ใช้ฟังก์ชันวาดชุดเดียวกับคลิป
      try { c2.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); drawScreen(seg); drawSpot(seg, 1, 1.1, s * 2.5, dim); }
      finally { ctx = keep; }
      const img = images[i]; if (img && !img.complete) img.addEventListener('load', () => paintStill(canvas, i, cssW, dim), { once: true });
    }

    /* ---------- ROLE ---------- */
    function applyRole(role) {
      P.role = role;
      SEGS.forEach(s => {
        const ok = M.Role.match(s.roles, role);
        chipOf(s.i).classList.toggle('dim', !ok); chipOf(s.i).classList.toggle('mine', M.Role.mine(s.roles, role));
        q(`.mk[data-i="${s.i}"]`).classList.toggle('dim', !ok);
      });
      const mine = q('[data-act=mine]'); mine.disabled = role === 'all'; mine.parentElement.classList.toggle('off', role === 'all');
    }

    syncButtons(); update(); readHash();
    return {
      play, pause, toggle, seek, stepTo, applyRole, paintStill, toVTT,
      segments: SEGS, total: TOTAL, intro: INTRO, outroStart: OUTRO_START,
      setMineOnly(v) { P.mineOnly = v; store.set('mineOnly', v); syncButtons(); },
      get time() { return P.t; }, get playing() { return P.playing; },
      destroy() { cancelAnimationFrame(raf); ro.disconnect(); vis.disconnect(); pause(); },
    };
  };
})(window.Manual);
