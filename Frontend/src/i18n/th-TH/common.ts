export default {
  dialog: {
    confirm: 'ยืนยัน',
    cancel: 'ยกเลิก',
    ok: 'ตกลง',
  },
  linkEntry: {
    verifying: 'กำลังตรวจสอบลิงก์...',
    invalidTitle: 'ลิงก์ไม่ถูกต้องหรือหมดอายุ',
    incompleteLink: 'ลิงก์ไม่ครบถ้วน กรุณาขอลิงก์ใหม่จากผู้ดูแลระบบ',
    expiredOrInvalid: 'ลิงก์หมดอายุหรือไม่ถูกต้อง กรุณาขอลิงก์ใหม่จากผู้ดูแลระบบ',
  },
  jobStatus: {
    IN_PROGRESS: 'กำลังดำเนินการ',
    PENDING_APPROVAL: 'รออนุมัติ',
    COMPLETED: 'เสร็จสิ้น',
    COMPLETED_ROUND: 'เสร็จสิ้น {round}',
    CANCELLED: 'ยกเลิก',
    DRAFT: 'ร่าง',
    LOCKED: 'ล็อค',
  },
  branch: {
    label: 'สาขา',
    labelWithColon: 'สาขา:',
    all: 'ทุกสาขา',
    fallbackName: 'สาขา #{id}',
    loadError: 'ดึงข้อมูลสาขาล้มเหลว',
  },
  address: {
    houseNumber: 'เลขที่ {value}',
    floor: 'ชั้น {value}',
    soi: 'ซอย {value}',
  },
  photo: {
    before: 'ก่อนซ่อม',
    after: 'หลังซ่อม',
  },
  unspecified: {
    generic: 'ไม่ระบุ',
    floor: 'ไม่ระบุชั้น',
    room: 'ไม่ระบุห้อง',
    roomType: 'ไม่ระบุประเภท',
  },
  back: 'ย้อนกลับ',
  severity: {
    HIGH: 'สูง',
    MEDIUM: 'ปานกลาง',
    LOW: 'ต่ำ',
    CRITICAL: 'วิกฤต',
    MAJOR: 'ตำหนิร้ายแรง',
    MINOR: 'ตำหนิเล็กน้อย',
  },
};
