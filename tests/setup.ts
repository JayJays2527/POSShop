// ชี้ไปฐานข้อมูลทดสอบก่อนที่ lib/prisma.ts จะถูก import
// (lib/prisma.ts อ่าน DATABASE_URL ตอน module init จึงต้องตั้งค่าที่นี่ก่อน)
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://posuser:pospass@localhost:5435/posdb_test?schema=public'
// NODE_ENV ถูก vitest ตั้งเป็น 'test' ให้อยู่แล้ว
