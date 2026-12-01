window.Manual = window.Manual || {};
(Manual.chapterData = Manual.chapterData || {})['er-workbench'] = {
  summary: 'โครงบทแนะนำ ER Workbench สำหรับรวบรวมตำแหน่งข้อมูลและการทำงานใน visit เดียว',
  sections: [
    { id: 'overview', title: 'ภาพรวมหน้าจอ', blocks: [
      { type: 'p', text: 'บทนี้จะพาผู้ใช้รู้จักส่วนประกอบของหน้า ER Workbench เช่น แถบข้อมูล visit พื้นที่บันทึก และสถานะคำสั่งต่าง ๆ โดยใช้ภาพหน้าจอจริงเมื่อได้รับจากผู้ใช้' },
      { type: 'callout', title: 'ภาพตัวอย่างอ้างอิง', text: 'วิดีโออ้างอิงแสดงหน้าจอ ER Workbench และส่วนประกอบของหน้า แต่ยังไม่พอระบุชื่อฟิลด์ ปุ่ม หรือสิทธิ์ใช้งาน จึงเว้นจุดเหล่านี้ไว้ก่อน', tone: 'note' },
    ] },
    { id: 'outline', title: 'พื้นที่ที่จะอธิบาย', blocks: [
      { type: 'table', head: ['พื้นที่ในหน้า', 'เนื้อหาที่จะเติม'], rows: [
        ['ข้อมูลผู้ป่วยและ visit', 'ตำแหน่งข้อมูล การแก้ไข และตัวบ่งชี้สถานะ'],
        ['บันทึกการดูแล', 'แบบฟอร์มที่ใช้ตามบทบาทและวิธีบันทึก'],
        ['คำสั่งตรวจ/รักษา', 'วิธีเปิดรายการ ตรวจสถานะ และดูผลกลับ'],
        ['สรุปและส่งต่อ', 'จุดตรวจข้อมูลก่อนปิดหรือส่งต่อ visit'],
      ] },
    ] },
    { id: 'more', title: 'หัวข้อที่เกี่ยวข้อง', blocks: [
      { type: 'links', items: ['patient-arrival', 'triage', 'nurse-assessment', 'doctor-assessment', 'orders', 'reevaluation', 'discharge'] },
    ] },
  ],
};
