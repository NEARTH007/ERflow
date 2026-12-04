/* สารบัญคู่มือ HOSxP ห้องฉุกเฉิน (ER) — โครงเริ่มต้น รอรายละเอียดจากหน้างาน */
window.Manual = window.Manual || {};

Manual.GROUPS = [
  { id: 'start', title: 'เริ่มต้นใช้งาน' },
  { id: 'patient', title: 'รับผู้ป่วยและคัดแยก' },
  { id: 'assessment', title: 'ประเมินและบันทึกข้อมูล' },
  { id: 'treatment', title: 'การรักษาและการตรวจ' },
  { id: 'disposition', title: 'ส่งต่อและจำหน่าย' },
  { id: 'quality', title: 'รายงานและคุณภาพ' },
  { id: 'admin', title: 'ผู้ดูแลระบบ' },
];

Manual.CHAPTERS = [
  { id: 'er-overview', num: 1, group: 'start', roles: ['all'], title: 'ภาพรวมระบบห้องฉุกเฉิน (ER)', summary: 'รู้จักเมนู บทบาท และเส้นทางการใช้งานในคู่มือ' },
  { id: 'glossary', num: 2, group: 'start', roles: ['all'], title: 'อภิธานศัพท์ ER', summary: 'คำย่อและคำที่พบในหน้าจอห้องฉุกเฉิน' },
  { id: 'patient-arrival', num: 10, group: 'patient', roles: ['registration', 'er_nurse'], title: 'รับผู้ป่วยและลงทะเบียน ER', summary: 'เริ่มรายการผู้ป่วย ตรวจสอบข้อมูล และส่งเข้าคิว' },
  { id: 'triage', num: 11, group: 'patient', roles: ['er_nurse_triage', 'er_doctor'], title: 'คัดแยกผู้ป่วย (Triage)', summary: 'บันทึกข้อมูลคัดแยกตามแนวทางของหน่วยงาน' },
  { id: 'fast-track', num: 12, group: 'patient', roles: ['er_nurse', 'er_doctor', 'er_head'], title: 'เส้นทางเร่งด่วนและ Fast Track', summary: 'โครงหัวข้อสำหรับเส้นทางเร่งด่วนของโรงพยาบาล' },
  { id: 'nurse-assessment', num: 20, group: 'assessment', roles: ['er_nurse_screening'], title: 'บันทึกการประเมินทางการพยาบาล', summary: 'ข้อมูลคัดกรอง สัญญาณชีพ และบันทึกการพยาบาล' },
  { id: 'doctor-assessment', num: 21, group: 'assessment', roles: ['er_doctor'], title: 'ประเมินและบันทึกแพทย์', summary: 'แบบบันทึกอาการ การประเมิน และแผนดูแล' },
  { id: 'er-workbench', num: 22, group: 'assessment', roles: ['er_nurse', 'er_doctor', 'er_head'], title: 'หน้าจอบันทึกข้อมูลห้องฉุกเฉิน (ER Workbench)', summary: 'ภาพรวมหน้าจอทำงานและข้อมูลที่บันทึกใน visit' },
  { id: 'orders', num: 30, group: 'treatment', roles: ['er_doctor', 'er_nurse'], title: 'คำสั่งการรักษาและหัตถการ', summary: 'โครงคู่มือการบันทึกคำสั่งและติดตามสถานะ' },
  { id: 'lab-orders', num: 31, group: 'treatment', roles: ['er_doctor', 'er_nurse', 'lab_staff'], title: 'ส่งตรวจทางห้องปฏิบัติการ', summary: 'บันทึกคำสั่งและติดตามผลตรวจที่เกี่ยวข้อง' },
  { id: 'imaging-orders', num: 32, group: 'treatment', roles: ['er_doctor', 'er_nurse'], title: 'ส่งตรวจรังสีและติดตามผล', summary: 'โครงหัวข้อการสั่งตรวจและดูผล' },
  { id: 'medication', num: 33, group: 'treatment', roles: ['er_doctor', 'er_nurse'], title: 'บันทึกยาและการให้ยา', summary: 'ขั้นตอนในระบบ รอรายละเอียดตาม workflow จริง' },
  { id: 'reevaluation', num: 34, group: 'treatment', roles: ['er_nurse', 'er_doctor'], title: 'ติดตามอาการและประเมินซ้ำ', summary: 'บันทึกข้อมูลต่อเนื่องระหว่างอยู่ห้องฉุกเฉิน' },
  { id: 'admission', num: 40, group: 'disposition', roles: ['er_doctor', 'er_nurse', 'registration'], title: 'รับไว้รักษาในโรงพยาบาล', summary: 'การบันทึกแผนรับไว้และส่งต่อข้อมูล' },
  { id: 'referral', num: 41, group: 'disposition', roles: ['er_doctor', 'er_nurse', 'er_head'], title: 'ส่งต่อผู้ป่วย', summary: 'เตรียมข้อมูลและบันทึกการส่งต่อ' },
  { id: 'discharge', num: 42, group: 'disposition', roles: ['er_doctor', 'er_nurse', 'registration'], title: 'จำหน่ายผู้ป่วยจาก ER', summary: 'บันทึกผลการดูแลและปิด visit ตามขั้นตอนหน่วยงาน' },
  { id: 'reports', num: 50, group: 'quality', roles: ['er_head', 'admin'], title: 'รายงานและสถิติห้องฉุกเฉิน', summary: 'โครงรายงาน รอระบุชื่อรายงานและตัวชี้วัดจริง' },
  { id: 'setup', num: 60, group: 'admin', roles: ['admin'], title: 'ตั้งค่าและสิทธิ์ผู้ใช้ ER', summary: 'โครงคู่มือสำหรับผู้ดูแลระบบ' },
];

Manual.PHASES = [
  { id: 1, title: 'คัดกรอง', en: 'TRIAGE', desc: 'รับผู้ป่วยเข้าระบบและจัดลำดับความเร่งด่วน' },
  { id: 2, title: 'ตรวจรักษา', en: 'TREATMENT', desc: 'ประเมิน สั่งการรักษา และติดตามอาการ' },
  { id: 3, title: 'หลังการตรวจ', en: 'DISCHARGE', desc: 'สรุปผล รับไว้ ส่งต่อ หรือจำหน่าย' },
];
Manual.JOURNEY = [
  { title: 'รับผู้ป่วย', desc: 'ค้นหาหรือเริ่ม visit ใน ER', chapter: 'patient-arrival', phase: 1 },
  { title: 'คัดแยก', desc: 'บันทึกข้อมูลตามแนวทางหน่วยงาน', chapter: 'triage', phase: 1 },
  { title: 'ประเมิน', desc: 'บันทึกข้อมูลพยาบาลและแพทย์', chapter: 'nurse-assessment', phase: 2 },
  { title: 'บันทึกใน Workbench', desc: 'ติดตามข้อมูลในหน้าทำงาน ER', chapter: 'er-workbench', phase: 2 },
  { title: 'ตรวจและรักษา', desc: 'คำสั่งตรวจและการรักษา', chapter: 'orders', phase: 2 },
  { title: 'ติดตามอาการ', desc: 'ประเมินซ้ำและบันทึกผล', chapter: 'reevaluation', phase: 2 },
  { title: 'สรุปผลการดูแล', desc: 'รับไว้ ส่งต่อ หรือจำหน่าย', chapter: 'discharge', phase: 3 },
];

/** บทที่มีเนื้อหาแล้ว — บทอื่นแสดงป้าย "กำลังจัดทำ" */
Manual.READY = ['er-overview', 'patient-arrival', 'triage', 'er-workbench'];

/** บทแนะนำบนหน้าแรก (ไม่เกิน 4 บท) — เปลี่ยนได้ตามต้องการ */
Manual.FEATURED = ['er-overview', 'patient-arrival', 'triage', 'er-workbench'];
/** รูปประจำบท (สัดส่วน 16:10) — บทที่ไม่มีรูปจะใช้ภาพแทนอัตโนมัติ */
Manual.CHAPTER_IMG = {
  'er-overview': 'assets/images/journey/er-flow-map.jpg',
  'patient-arrival': 'assets/images/journey/thumb/patient-arrival.png',
  'triage': 'assets/images/journey/thumb/triage-patient.png',
  'er-workbench': 'assets/images/journey/thumb/er-workbench.png',
};

/** วันที่อัปเดตเนื้อหาล่าสุด (แสดงที่ส่วนท้ายเว็บ) */
Manual.UPDATED = '4 ธ.ค. 2569';
