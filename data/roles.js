/* บทบาทตัวอย่างสำหรับคู่มือ ER — แก้ชื่อ/ขอบเขตได้เมื่อได้รับข้อมูลหน้างาน */
window.Manual = window.Manual || {};
Manual.ROLES = [
  { id: 'all', name: 'ทุกบทบาท', hint: 'ดูภาพรวมของคู่มือ ER' },
  { id: 'er_nurse', name: 'พยาบาล ER', hint: 'คัดแยก ประเมิน และบันทึกการพยาบาล' },
  { id: 'er_nurse_triage', name: 'พยาบาล Triage', hint: 'คัดแยกและบันทึกข้อมูลผู้ป่วย', parent: 'er_nurse' },
  { id: 'er_nurse_screening', name: 'พยาบาลคัดกรอง', hint: 'ประเมินและคัดกรองผู้ป่วย ER', parent: 'er_nurse' },
  { id: 'er_doctor', name: 'แพทย์ ER', hint: 'ประเมิน วางแผน และบันทึกการดูแล' },
];
