-- ==========================================================
-- ระบบ: Smart Brand Fusion (บริษัท เจริญทรัพย์มั่งคั่ง จ.ภูเก็ต)
-- ฐานข้อมูล: smart_brand_fusion (10 ตารางหลักตามโครงสร้าง database.xlsx)
-- ==========================================================

CREATE DATABASE IF NOT EXISTS smart_brand_fusion CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_brand_fusion;

-- 1. ตารางผู้ใช้งาน (users)
CREATE TABLE IF NOT EXISTS users (
    user_id VARCHAR(10) PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'sales', 'account', 'warehouse') NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. ตารางสินค้า (product)
CREATE TABLE IF NOT EXISTS product (
    id_product VARCHAR(10) PRIMARY KEY,
    product_name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'แพ็ค',
    stock_qty INT NOT NULL DEFAULT 0,
    exported_qty INT NOT NULL DEFAULT 0,
    sell_price DECIMAL(10,2) NOT NULL
);

-- 3. ตารางลูกค้า (customer)
CREATE TABLE IF NOT EXISTS customer (
    customer_id VARCHAR(10) PRIMARY KEY,
    customer_name VARCHAR(150) NOT NULL,
    vat_type ENUM('No VAT', 'Exclude 7%', 'Include 7%') NOT NULL DEFAULT 'Exclude 7%',
    tax_id VARCHAR(13),
    tel VARCHAR(20)
);

-- 4. ตารางใบเสนอราคา (quotations)
CREATE TABLE IF NOT EXISTS quotations (
    quotation_no VARCHAR(20) PRIMARY KEY,
    customer_id VARCHAR(10) NOT NULL,
    sales_user_id VARCHAR(10) NOT NULL,
    quotation_date DATE NOT NULL,
    valid_until DATE NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    vat_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    grand_total DECIMAL(10,2) NOT NULL,
    status ENUM('รอลูกค้าอนุมัติ', 'อนุมัติเป็นออเดอร์แล้ว', 'ยกเลิก') NOT NULL DEFAULT 'รอลูกค้าอนุมัติ',
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id),
    FOREIGN KEY (sales_user_id) REFERENCES users(user_id)
);

-- 5. ตารางคำสั่งซื้อหลัก (sales_orders)
CREATE TABLE IF NOT EXISTS sales_orders (
    order_id VARCHAR(20) PRIMARY KEY,
    quotation_no VARCHAR(20) NULL,
    customer_id VARCHAR(10) NOT NULL,
    order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payment_plan ENUM('full', 'split2', 'split3') NOT NULL DEFAULT 'full',
    total_terms INT NOT NULL DEFAULT 1,
    grand_total DECIMAL(10,2) NOT NULL,
    paid_so_far DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    remaining_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    FOREIGN KEY (quotation_no) REFERENCES quotations(quotation_no),
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id)
);

-- 6. ตารางรายการสินค้าในออเดอร์ (order_items)
CREATE TABLE IF NOT EXISTS order_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id VARCHAR(20) NOT NULL,
    product_id VARCHAR(10) NOT NULL,
    ordered_qty INT NOT NULL,
    delivered_qty INT NOT NULL,
    shortage_qty INT NOT NULL DEFAULT 0,
    unit_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (product_id) REFERENCES product(id_product)
);

-- 7. ตารางใบส่งสินค้า (delivery_notes)
CREATE TABLE IF NOT EXISTS delivery_notes (
    delivery_no VARCHAR(20) PRIMARY KEY,
    order_id VARCHAR(20) NOT NULL,
    delivery_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    delivered_qty_total INT NOT NULL,
    shortage_qty_total INT NOT NULL DEFAULT 0,
    delivery_status ENUM('จัดส่งครบตามออเดอร์', 'จัดส่งบางส่วน/ค้างส่ง') NOT NULL,
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

-- 8. ตารางใบเสร็จรับเงิน (receipts)
CREATE TABLE IF NOT EXISTS receipts (
    receipt_no VARCHAR(20) PRIMARY KEY,
    order_id VARCHAR(20) NOT NULL,
    term_number INT NOT NULL,
    total_terms INT NOT NULL,
    amount_paid DECIMAL(10,2) NOT NULL,
    remaining_after DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('รอฝ่ายบัญชีออกใบเสร็จ', 'ออกใบเสร็จเรียบร้อย') NOT NULL DEFAULT 'รอฝ่ายบัญชีออกใบเสร็จ',
    receipt_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

-- 9. ตารางใบสั่งซื้อเข้าคลัง (purchase_orders)
CREATE TABLE IF NOT EXISTS purchase_orders (
    po_no VARCHAR(20) PRIMARY KEY,
    product_id VARCHAR(10) NOT NULL,
    supplier_name VARCHAR(150) NOT NULL,
    ordered_qty INT NOT NULL,
    po_date DATE NOT NULL,
    status ENUM('รอตรวจรับสินค้า', 'ตรวจรับเข้าคลังแล้ว') NOT NULL DEFAULT 'รอตรวจรับสินค้า',
    FOREIGN KEY (product_id) REFERENCES product(id_product)
);

-- 10. ตารางใบรับสินค้าเข้าคลัง (goods_receipts)
CREATE TABLE IF NOT EXISTS goods_receipts (
    gr_no VARCHAR(20) PRIMARY KEY,
    po_no VARCHAR(20) NOT NULL,
    supplier_inv_no VARCHAR(50) NOT NULL,
    received_qty INT NOT NULL,
    control_01_verified BOOLEAN NOT NULL DEFAULT TRUE,
    received_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (po_no) REFERENCES purchase_orders(po_no)
);

-- 11. ตารางหมวดหมู่สินค้า (categories)
CREATE TABLE IF NOT EXISTS categories (
    category_name VARCHAR(50) PRIMARY KEY
);

-- 12. ตารางคำขอเติมสต็อกสินค้า (restock_requests)
CREATE TABLE IF NOT EXISTS restock_requests (
    req_id VARCHAR(20) PRIMARY KEY,
    product_id VARCHAR(10) NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    shortage_qty INT NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'รอดำเนินการ',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 13. ตารางประวัติการใช้งานระบบ (activity_logs)
CREATE TABLE IF NOT EXISTS activity_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    actor VARCHAR(100) NOT NULL,
    action VARCHAR(150) NOT NULL,
    detail VARCHAR(255) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================================
-- ข้อมูลตัวอย่างสำหรับทดสอบรัน (Sample Data)
-- ==========================================================
INSERT IGNORE INTO users (user_id, username, password_hash, role) VALUES
('U001', 'admin_pkt', 'hash_1234', 'admin'),
('U002', 'sales_01', 'hash_1234', 'sales'),
('U003', 'acc_01', 'hash_1234', 'account'),
('U004', 'wh_01', 'hash_1234', 'warehouse');

INSERT IGNORE INTO product (id_product, product_name, category, unit, stock_qty, exported_qty, sell_price) VALUES
('P001', 'กระดาษถ่ายเอกสาร A4 80 แกรม (5 รีม)', 'กระดาษ', 'แพ็ค', 50, 120, 550.00),
('P002', 'ปากกาลูกลื่นน้ำเงิน 0.5mm (แพ็ค 12 ด้าม)', 'เครื่องเขียน', 'แพ็ค', 45, 210, 65.00),
('P003', 'แฟ้มสันกว้าง 3 นิ้ว สีดำ', 'อุปกรณ์จัดเก็บ', 'แพ็ค', 15, 45, 240.00),
('P004', 'สมุดโน้ตปกอ่อน A5 (แพ็ค 10 เล่ม)', 'กระดาษ', 'แพ็ค', 80, 180, 150.00),
('P005', 'ลวดเย็บกระดาษ เบอร์ 10 (แพ็ค 24 กล่อง)', 'อุปกรณ์สำนักงาน', 'แพ็ค', 0, 130, 180.00);

INSERT IGNORE INTO customer (customer_id, customer_name, vat_type, tax_id, tel) VALUES
('C001', 'บจก. อันดามัน ออฟฟิศ ซัพพลาย (ภูเก็ต)', 'Exclude 7%', '0835566778899', '076-211001'),
('C002', 'ร้านเครื่องเขียนตลาดใหญ่', 'No VAT', NULL, '081-9988776'),
('C003', 'โรงแรมป่าตอง บีช รีสอร์ท', 'Include 7%', '0835500112233', '076-340555');

INSERT IGNORE INTO quotations (quotation_no, customer_id, sales_user_id, quotation_date, valid_until, subtotal, vat_amount, grand_total, status) VALUES
('QT-2026-001', 'C001', 'U002', '2026-12-10', '2026-12-25', 4800.00, 336.00, 5136.00, 'อนุมัติเป็นออเดอร์แล้ว');

INSERT IGNORE INTO sales_orders (order_id, quotation_no, customer_id, order_date, payment_plan, total_terms, grand_total, paid_so_far, remaining_balance) VALUES
('SO-2026-001', 'QT-2026-001', 'C001', NOW(), 'split3', 3, 5136.00, 2000.00, 3136.00);

INSERT IGNORE INTO order_items (order_id, product_id, ordered_qty, delivered_qty, shortage_qty, unit_price)
SELECT 'SO-2026-001', 'P003', 20, 15, 5, 240.00
WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = 'SO-2026-001' AND product_id = 'P003');

INSERT IGNORE INTO delivery_notes (delivery_no, order_id, delivery_date, delivered_qty_total, shortage_qty_total, delivery_status) VALUES
('DN-2026-001', 'SO-2026-001', NOW(), 15, 5, 'จัดส่งบางส่วน/ค้างส่ง');

INSERT IGNORE INTO receipts (receipt_no, order_id, term_number, total_terms, amount_paid, remaining_after, payment_status, receipt_date) VALUES
('REC-2026-001', 'SO-2026-001', 1, 3, 2000.00, 3136.00, 'ออกใบเสร็จเรียบร้อย', NOW());

INSERT IGNORE INTO purchase_orders (po_no, product_id, supplier_name, ordered_qty, po_date, status) VALUES
('PO-2026-001', 'P003', 'บมจ. สยามสเตชั่นเนอรี่', 30, '2026-12-12', 'ตรวจรับเข้าคลังแล้ว'),
('PO-2026-002', 'P005', 'บจก. สยามเปเปอร์ ซัพพลาย', 50, '2026-12-13', 'รอตรวจรับสินค้า');

INSERT IGNORE INTO goods_receipts (gr_no, po_no, supplier_inv_no, received_qty, control_01_verified, received_date) VALUES
('GR-2026-001', 'PO-2026-001', 'INV-99812', 30, TRUE, NOW());
