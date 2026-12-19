export const initialCategories = [
  'กระดาษ',
  'เครื่องเขียน',
  'อุปกรณ์จัดเก็บ',
  'อุปกรณ์สำนักงาน',
];

export const initialProducts = [
  { id: 'P001', name: 'กระดาษถ่ายเอกสาร A4 80 แกรม (500 แผ่น)', category: 'กระดาษ', stock: 120, exported: 340, price: 115 },
  { id: 'P002', name: 'ปากกาลูกลื่นน้ำเงิน 0.5mm (แพ็ค 12 ด้าม)', category: 'เครื่องเขียน', stock: 45, exported: 210, price: 65 },
  { id: 'P003', name: 'แฟ้มสันกว้าง 3 นิ้ว สีดำ (แพ็ค 6 เล่ม)', category: 'อุปกรณ์จัดเก็บ', stock: 18, exported: 95, price: 240 },
  { id: 'P004', name: 'สมุดโน้ตปกอ่อน A5 (แพ็ค 10 เล่ม)', category: 'กระดาษ', stock: 80, exported: 180, price: 150 },
  { id: 'P005', name: 'ลวดเย็บกระดาษ เบอร์ 10 (แพ็ค 24 กล่อง)', category: 'อุปกรณ์สำนักงาน', stock: 0, exported: 130, price: 180 },
];

export const initialCustomers = [
  { id: 'C001', name: 'บจก. ภูเก็ตอันดามัน ซัพพลาย', vatType: 'Exclude 7%', phone: '076-211-888' },
  { id: 'C002', name: 'ร้านเครื่องเขียนกะทู้ (คุณสมชาย)', vatType: 'No VAT', phone: '081-999-1234' },
  { id: 'C003', name: 'โรงแรมป่าตอง บีช รีสอร์ท', vatType: 'Include 7%', phone: '076-340-555' },
];

export const yoySalesData = [
  { month: 'ก.ย.', lastYear: 145000, thisYear: 168000 },
  { month: 'ต.ค.', lastYear: 152000, thisYear: 179500 },
  { month: 'พ.ย.', lastYear: 160000, thisYear: 194000 },
];

export const initialOrders = [
  {
    id: 'INV-2026-001',
    customer: 'บจก. ภูเก็ตอันดามัน ซัพพลาย',
    vatType: 'Exclude 7%',
    totalAmount: 12305,
    installments: 2,
    paidInstallments: 1,
    deliveryStatus: 'ส่งครบแล้ว',
    backorderQty: 0,
  },
  {
    id: 'INV-2026-002',
    customer: 'โรงแรมป่าตอง บีช รีสอร์ท',
    vatType: 'Include 7%',
    totalAmount: 8400,
    installments: 1,
    paidInstallments: 0,
    deliveryStatus: 'ค้างส่งบางส่วน',
    backorderQty: 5,
  },
];
// เพิ่มรายการใบสั่งซื้อที่รอรับเข้าคลัง (Purchase Orders)
export const initialPurchaseOrders = [
  {
    poId: 'PO-2026-011',
    supplier: 'บจก. สยามเปเปอร์ ซัพพลาย',
    productId: 'P005',
    productName: 'ลวดเย็บกระดาษ เบอร์ 10 (แพ็ค 24 กล่อง)',
    orderedQty: 50,
    unitCost: 135,
    status: 'รอตรวจรับสินค้า', // สถานะ: รอตรวจรับสินค้า | รับสินค้าแล้ว
    invoiceRef: '',
    receivedQty: 0,
    receivedBy: '',
    receivedDate: '',
  },
  {
    poId: 'PO-2026-012',
    supplier: 'หจก. อันดามันเครื่องเขียนค้าส่ง',
    productId: 'P003',
    productName: 'แฟ้มสันกว้าง 3 นิ้ว สีดำ (แพ็ค 6 เล่ม)',
    orderedQty: 30,
    unitCost: 180,
    status: 'รอตรวจรับสินค้า',
    invoiceRef: '',
    receivedQty: 0,
    receivedBy: '',
    receivedDate: '',
  },
];

export const initialUsers = [
  { id: 'U001', username: 'ผู้ดูแลระบบ (Admin)', role: 'admin', active: true },
  { id: 'U002', username: 'ฝ่ายขาย (Sales)', role: 'sales', active: true },
  { id: 'U003', username: 'ฝ่ายบัญชี (Accountant)', role: 'account', active: true },
  { id: 'U004', username: 'แผนกคลังสินค้า (Warehouse)', role: 'warehouse', active: true },
];