# excersice — PostureCoach

แอปฝึกท่าทางและเดินเร็ว Zone 2 ภาษาไทย สร้างด้วย Expo + React Native + TypeScript
แก้โค้ดได้จากทุกเครื่องที่ clone repo นี้

> ชื่อ repo สะกดว่า `excersice` ตามที่เจ้าของสั่งไว้ ถ้าต้องการเปลี่ยนเป็น `exercise` ให้ rename ใน GitHub Settings ได้เลย โค้ดไม่ผูกกับชื่อ repo

## เปิดใช้บนมือถือ

ต้องมี Node.js และแอป **Expo Go** บนมือถือ

```bash
git clone https://github.com/thanadet2536-code/excersice.git
cd excersice
npm install
npm start
```

แล้วสแกน QR code ด้วย Expo Go (Android) หรือกล้อง (iOS)
มือถือกับคอมต้องอยู่ Wi-Fi เดียวกัน ถ้าเชื่อมไม่ได้ให้ใช้ `npx expo start --tunnel`

## คำสั่งตรวจงาน

```bash
npm test          # unit test ของ logic ใน src/domain.ts
npm run typecheck # ตรวจ TypeScript ทั้งโปรเจกต์
```

## โครงสร้าง

```text
App.tsx           หน้าจอทั้งหมด (วันนี้ / คลังท่า / รายละเอียด / Live Player / Walk / ความคืบหน้า / ตั้งค่า)
src/data.ts       ข้อมูล 13 ท่า ตารางรายสัปดาห์ และ Zone 2 — แก้เนื้อหาท่าที่ไฟล์นี้ไฟล์เดียว
src/domain.ts     logic ล้วน: สร้าง session, นำจังหวะ, streak, progression, แปลงข้อความเสียง
src/domain.test.ts unit test
docs/SPEC.md      สเปกต้นฉบับและคู่มือท่าฝึกฉบับเต็ม
```

## สิ่งที่มีแล้ว

- Onboarding พร้อม Disclaimer เลือกอุปกรณ์และระดับ
- ตารางฝึก จ.–ส. + วันพักอาทิตย์, Quick mode, streak
- คลัง 13 ท่า รายละเอียดการ์ดคิว 5 บล็อก
- Live Player: prep / ค้างเวลา / นับครั้ง / นำจังหวะ / สลับข้าง / พัก / ปุ่มเจ็บ
  เสียงพูดไทย (expo-speech th-TH) สั่นเตือน (expo-haptics) กันจอดับ
- Walk Player Zone 2 พร้อมเช็กลิสต์ “ล็อกความสูง” และเพิ่มเวลาเดินรายสัปดาห์
- บันทึกประวัติ รอบเอว น้ำหนัก เก็บในเครื่องด้วย AsyncStorage ไม่ต้องล็อกอิน ไม่มี backend

## ข้อจำกัดที่รู้อยู่

- เสียงบี๊บยังใช้การสั่นแทน ยังไม่มีไฟล์เสียง `.wav` (ดู backlog ใน docs/SPEC.md)
- การแจ้งเตือนตอนล็อกจอและเสียงคิวเบื้องหลังต้องใช้ Development Build
  (expo-notifications) ทดสอบผ่าน Expo Go บน Android อาจมีข้อจำกัด
- ยังไม่มีไอคอนแอปและวิดีโอสาธิตท่า ใช้ placeholder ไปก่อนตามสเปก
- ธีมปัจจุบันเป็นโทนครีม–เขียวเข้ม–ส้ม แก้สีทั้งหมดได้ที่ตัวแปร `C` บนสุดของ `App.tsx`

## กติกาสำหรับคน/AI ที่มาแก้ต่อ

อ่าน `AGENTS.md` ก่อนแก้โค้ด

## License

[MIT](LICENSE) — นำไปใช้ คัดลอก ดัดแปลง แจกจ่าย หรือใช้เชิงพาณิชย์ได้
ขอเพียงคงข้อความลิขสิทธิ์และ MIT License ไว้ในสำเนาหรือส่วนสำคัญของซอฟต์แวร์
