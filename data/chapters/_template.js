/* =========================================================================
   แม่แบบบทใหม่ — วิธีใช้:
   1) copy ไฟล์นี้เป็น data/chapters/{id}.js (id ต้องตรงกับใน data/manifest.js)
   2) แก้ '{id}' ด้านล่างให้ตรงกัน
   3) ใส่ภาพหน้าจอไว้ที่ media/{id}/screens/ แล้วหาค่า focus ด้วย tools/focus-picker.html
   4) เปิด chapter.html?id={id}
   ไม่มีคลิป? ลบ scene ทิ้งได้ หน้าจะแสดงแค่บทความ
   ========================================================================= */
window.Manual = window.Manual || {};
(Manual.chapterData = Manual.chapterData || {})['{id}'] = {
  scene: {
    id: '{id}',
    rev: '1',
    base: 'media/{id}/',
    brand: 'คู่มือ HOSxP ห้องฉุกเฉิน (ER)',
    num: 0,
    title: 'ชื่อบท',
    intro: { duration: 4 },
    outro: { duration: 4 },
    segments: [
      { label: 'ชื่อขั้นสั้น ๆ', roles: ['er_nurse'], duration: 10, audio: null,
        subtitle: 'ข้อความบรรยาย เว้นวรรคตรงจุดที่อยากตัดบรรทัด',
        screen: { src: 'screens/step-01.png', size: [1350, 610], title: 'ชื่อหน้าจอ' },
        focus: [0.80, 0.85, 0.15, 0.10] },
    ],
  },
  summary: 'คำอธิบายบทสั้น ๆ',
  where: { before: [], after: [] },
  sections: [
    { id: 'overview', title: 'ภาพรวม', blocks: [
      { type: 'p', text: 'ย่อหน้าแรก' },
      { type: 'flow' },
    ] },
    { id: 'steps', title: 'ขั้นตอนทีละจุด', blocks: [{ type: 'steps' }] },
    { id: 'faq', title: 'คำถามที่พบบ่อย', blocks: [
      { type: 'faq', items: [{ roles: ['all'], q: 'คำถาม?', a: 'คำตอบ' }] },
    ] },
  ],
};
