// คลาสกลางสำหรับหน้า auth — ปรับ component ของ shadcn/ui ให้ได้สัดส่วนตรงกับ mockup ใน Design/
// (shadcn ตั้งใจให้ override ผ่าน className อยู่แล้ว จึงไม่ต้องแก้ไฟล์ใน components/ui/)

export const AUTH_INPUT =
  'h-11 rounded-[var(--radius-sm)] border-[var(--line-strong)] bg-[var(--panel)] px-3 text-[13.5px] text-[var(--ink)] placeholder:text-[var(--slate-soft)] focus-visible:border-[var(--teal-600)] focus-visible:ring-3 focus-visible:ring-[var(--teal-100)] aria-invalid:border-[var(--red-500)]'

export const AUTH_LABEL = 'text-[12.5px] font-semibold text-[var(--ink-soft)]'

export const AUTH_SUBMIT =
  'h-12 w-full rounded-[var(--radius-md)] bg-[var(--teal-600)] text-[14.5px] font-semibold text-white hover:bg-[var(--teal-700)]'

export const AUTH_CARD =
  'w-full rounded-[var(--radius-lg)] bg-[var(--panel)] p-2 shadow-[var(--shadow-md)] ring-1 ring-[var(--line)] [--card-spacing:--spacing(6)]'
