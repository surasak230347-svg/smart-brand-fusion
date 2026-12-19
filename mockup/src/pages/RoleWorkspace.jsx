import React, { useState } from 'react';
import OwnerDashboard from './OwnerDashboard';
import SalesDashboard from './SalesDashboard';
import AccountDashboard from './AccountDashboard';
import WarehouseReceiving from './WarehouseReceiving';
import SystemAdminPanel from './SystemAdminPanel';
import ProductCategoryManager from '../components/ProductCategoryManager';
import { NavIcon, FeatureCardIcon } from '../components/AppIcons';
import { api } from '../api/client';

export default function RoleWorkspace({
  user,
  onLogout,
  products,
  setProducts,
  categories,
  setCategories,
  customers,
  setCustomers,
  orders,
  setOrders,
  salesRecords,
  setSalesRecords,
  restockRequests,
  setRestockRequests,
  purchaseOrders,
  setPurchaseOrders,
  users,
  setUsers,
  activityLogs,
  addLog,
  dbStatus = 'offline',
  refreshFromDb,
}) {
  const role = user.role;
  const isAdmin = role === 'admin';

  const [activeView, setActiveView] = useState('hub');
  const [adminSection, setAdminSection] = useState('products');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [stockFilterCat, setStockFilterCat] = useState('ทั้งหมด');

  const pendingRestockCount = restockRequests.length;
  const pendingPoCount = purchaseOrders.filter(
    (po) => po.status !== 'รับสินค้าแล้ว' && po.status !== 'ตรวจรับเข้าคลังแล้ว'
  ).length;
  const unpaidOrderCount = orders.filter((o) => o.paidInstallments < o.installments).length;

  const openView = (viewKey) => {
    setShowUserMenu(false);
    if (viewKey.startsWith('admin:')) {
      const sec = viewKey.split(':')[1];
      setAdminSection(sec);
      setActiveView('admin');
      return;
    }
    setActiveView(viewKey);
  };

  const handleNavigateTab = (tabId) => {
    if (tabId === 'admin') {
      setAdminSection('products');
      setActiveView('admin');
    } else if (tabId === 'owner') {
      setActiveView('analytics');
    } else {
      openView(tabId);
    }
  };

  // แปลงคำขอเติมของเป็น PO (สำหรับ Warehouse)
  const handleConvertRequestToPo = async (req) => {
    if (dbStatus === 'connected') {
      try {
        const res = await api.createPurchaseOrder({
          productId: req.productId,
          supplier: 'บจก. สยามเปเปอร์ ซัพพลาย',
          orderedQty: req.shortageQty,
        });
        await refreshFromDb?.();
        setRestockRequests(restockRequests.filter((r) => r.reqId !== req.reqId));
        addLog?.('สร้าง PO จากคำขอเติมของ', `${req.reqId} -> ${res.poId}`);
        alert(`สร้างใบสั่งซื้อ ${res.poId} เรียบร้อยแล้ว`);
        return;
      } catch (err) {
        alert(err.message);
        return;
      }
    }
    const targetProd = products.find((p) => p.id === req.productId);
    const poNum = purchaseOrders.length + 13;
    const newPo = {
      poId: `PO-2026-${String(poNum).padStart(3, '0')}`,
      supplier: 'บจก. สยามเปเปอร์ ซัพพลาย',
      productId: req.productId,
      productName: req.productName,
      orderedQty: req.shortageQty,
      unitCost: targetProd ? Math.round(targetProd.price * 0.75) : 100,
      status: 'รอตรวจรับสินค้า',
      invoiceRef: '',
      receivedQty: 0,
      receivedBy: '',
      receivedDate: '',
    };
    setPurchaseOrders([newPo, ...purchaseOrders]);
    setRestockRequests(restockRequests.filter((r) => r.reqId !== req.reqId));
    addLog?.('สร้าง PO จากคำขอเติมของ', `${req.reqId} -> ${newPo.poId}`);
    alert(`สร้างใบสั่งซื้อ ${newPo.poId} เรียบร้อยแล้ว`);
  };

  // --- กำหนดเมนู Sidebar, Top Bar, และ Cards ตามแต่ละ Role ---
  const roleConfigs = {
    admin: {
      badge: 'Admin',
      roleLabel: 'แอดมิน (Admin)',
      sidebarTitle: 'ตั้งค่า',
      hubTitle: 'ตั้งค่าร้านค้า',
      topNav: [
        { id: 'sales', icon: 'order', label: 'ออเดอร์' },
        { id: 'admin:products', icon: 'product', label: 'สินค้า' },
        { id: 'analytics', icon: 'report', label: 'รายงาน' },
        { id: 'admin:customers', icon: 'contact', label: 'ผู้ติดต่อ' },
        { id: 'warehouse', icon: 'warehouse', label: 'คลังสินค้า' },
        { id: 'admin:logs', icon: 'history', label: 'ประวัติ' },
        { id: 'hub', icon: 'gear', label: 'ตั้งค่าร้านค้า' },
      ],
      sidebar: [
        { id: 'analytics', icon: 'shop', label: 'ข้อมูลร้านค้า & รายงาน' },
        { id: 'hub', icon: 'gear', label: 'ตั้งค่าร้านค้า (เมนูทั้งหมด)' },
        { id: 'sales', icon: 'order', label: 'ออเดอร์ & งานขาย' },
        { id: 'warehouse', icon: 'warehouse', label: 'คลังสินค้า & ตรวจรับ' },
        { id: 'admin:products', icon: 'product', label: 'สินค้า & หมวดหมู่' },
        { id: 'account', icon: 'payment', label: 'การชำระเงิน & บัญชี' },
        { id: 'admin:orders', icon: 'tax', label: 'ใบวางบิล & บิลขาย' },
        { id: 'admin:purchasing', icon: 'po', label: 'จัดซื้อ & ใบสั่งซื้อ (PO)' },
        { id: 'admin:customers', icon: 'contact', label: 'ผู้ติดต่อ / ลูกค้า (CRM)' },
        { id: 'admin:users', icon: 'users', label: 'ตั้งค่าผู้ใช้งาน' },
        { id: 'admin:logs', icon: 'history', label: 'ประวัติการใช้งาน' },
      ],
      cards: [
        {
          id: 'sales',
          icon: 'order',
          title: 'ออเดอร์ & ขาย',
          badge: salesRecords.length > 0 ? `${salesRecords.length} บิลใหม่` : null,
          bullets: [
            'เปิดบิลขาย / ใบเสนอราคา',
            'แบ่งจ่าย 2-3 งวดอัตโนมัติ',
            'เช็คสต็อกและแจ้งของขาดทันที',
          ],
        },
        {
          id: 'warehouse',
          icon: 'warehouse',
          title: 'คลังสินค้า & ใบส่งสินค้า',
          badge: pendingPoCount > 0 ? `รอรับ ${pendingPoCount} PO` : null,
          bullets: [
            'ออกและพิมพ์ใบส่งสินค้า (PDF)',
            'นำสินค้าจากใบสั่งซื้อ (PO) เข้าคลัง',
            'จัดการสต็อกคงเหลือรายแพ็ค',
          ],
        },
        {
          id: 'admin:products',
          icon: 'product',
          title: 'สินค้า',
          badge: `${products.length} รายการ`,
          bullets: [
            'เพิ่ม / แก้ไข / ลบรายการสินค้า',
            'ปรับราคาและจำนวนสต็อกทันที',
            'เพิ่ม / เปลี่ยนชื่อ / ลบหมวดหมู่',
          ],
        },
        {
          id: 'account',
          icon: 'payment',
          title: 'การชำระเงิน',
          badge: unpaidOrderCount > 0 ? `ค้างชำระ ${unpaidOrderCount}` : null,
          bullets: [
            'รับชำระเงินรายงวดลูกค้า',
            'ออกใบเสร็จรับเงิน (PDF)',
            'ส่งออกรายงานสต็อก Excel / CSV',
          ],
        },
        {
          id: 'admin:orders',
          icon: 'vat',
          title: 'ใบวางบิล & ใบเสร็จ',
          badge: `${orders.length} บิล`,
          bullets: [
            'ตรวจสอบใบวางบิลและสถานะ VAT',
            'ปิดยอดชำระครบทั้งหมดได้',
            'จัดการ / ลบบิลในระบบ',
          ],
        },
        {
          id: 'admin:purchasing',
          icon: 'po',
          title: 'จัดซื้อ & เติมสต็อก',
          badge: pendingRestockCount > 0 ? `แจ้งขาด ${pendingRestockCount}` : null,
          bullets: [
            'แปลงคำขอเติมของเป็น PO ทันที',
            'เปิดใบสั่งซื้อจากซัพพลายเออร์',
            'กดรับสินค้าเข้าคลังด่วนได้',
          ],
        },
        {
          id: 'admin:customers',
          icon: 'crm',
          title: 'ระบบติดตามลูกค้า',
          badge: `${customers.length} ราย`,
          bullets: [
            'เพิ่ม / แก้ไขฐานข้อมูลลูกค้า (CRM)',
            'ตั้งค่า VAT Exclude / Include / No VAT',
            'จัดการข้อมูลเบอร์ติดต่อ',
          ],
        },
        {
          id: 'analytics',
          icon: 'report',
          title: 'รายงาน & ภาพรวม',
          bullets: [
            'เปรียบเทียบยอดขายรายเดือน YoY',
            'จัดอันดับสินค้าขายดี (Top Sellers)',
            'เติมสต็อกด่วนและแก้ไขสินค้า',
          ],
        },
        {
          id: 'admin:users',
          icon: 'users',
          title: 'ตั้งค่าผู้ใช้งาน',
          badge: `${users.length} บัญชี`,
          bullets: [
            'เพิ่ม / ลบบัญชีพนักงาน',
            'ปรับสิทธิ์ Role ได้ทุกตำแหน่ง',
            'ระงับหรือเปิดใช้งานบัญชี',
          ],
        },
        {
          id: 'admin:logs',
          icon: 'history',
          title: 'ประวัติระบบ',
          badge: activityLogs.length > 0 ? `${activityLogs.length} รายการ` : null,
          bullets: [
            'บันทึกทุกการแก้ไขข้อมูล',
            'ระบุชื่อผู้ดำเนินการและเวลา',
            'ตรวจสอบความเคลื่อนไหวย้อนหลัง',
          ],
        },
      ],
    },
    sales: {
      badge: 'Sales',
      roleLabel: 'ฝ่ายขาย / เซลล์ (Sales & POS)',
      sidebarTitle: 'ฝ่ายขาย',
      hubTitle: 'ศูนย์รวมงานขาย',
      topNav: [
        { id: 'sales', icon: 'order', label: 'ออเดอร์ & ขาย' },
        { id: 'sales:stock', icon: 'product', label: 'เช็คสต็อก' },
        { id: 'sales:customers', icon: 'contact', label: 'ลูกค้า' },
        { id: 'sales:restock', icon: 'po', label: 'แจ้งเติมของ' },
        { id: 'hub', icon: 'gear', label: 'เมนูหลัก' },
      ],
      sidebar: [
        { id: 'hub', icon: 'gear', label: 'เมนูงานขายทั้งหมด' },
        { id: 'sales', icon: 'order', label: 'เปิดบิลขาย & ใบเสนอราคา' },
        { id: 'sales:stock', icon: 'product', label: 'เช็คสต็อกสินค้าคงเหลือ' },
        { id: 'sales:customers', icon: 'contact', label: 'รายชื่อลูกค้า & VAT' },
        { id: 'sales:restock', icon: 'po', label: 'รายการแจ้งเติมสต็อก' },
      ],
      cards: [
        {
          id: 'sales',
          icon: 'order',
          title: 'ออเดอร์ & เปิดบิลขาย',
          badge: salesRecords.length > 0 ? `${salesRecords.length} บิล` : null,
          bullets: [
            'ออกใบเสนอราคา & พิมพ์ PDF',
            'ออกใบวางบิล & พิมพ์ PDF',
            'แบ่งชำระ 2-3 งวดอัตโนมัติ',
          ],
        },
        {
          id: 'sales:stock',
          icon: 'product',
          title: 'เช็คสต็อกสินค้า',
          badge: `${products.length} รายการ`,
          bullets: [
            'ดูจำนวนคงเหลือรายแพ็ค',
            'กรองค้นหาตามหมวดหมู่สินค้า',
            'ตรวจสอบรายการสินค้าหมดสต็อก',
          ],
        },
        {
          id: 'sales:customers',
          icon: 'crm',
          title: 'รายชื่อลูกค้า & VAT',
          badge: `${customers.length} ราย`,
          bullets: [
            'เช็คเงื่อนไข VAT ของลูกค้าแต่ละราย',
            'ดูเบอร์โทรศัพท์ติดต่อลูกค้า',
            'ดึงข้อมูลใช้งานหน้าเปิดบิล',
          ],
        },
        {
          id: 'sales:restock',
          icon: 'po',
          title: 'แจ้งเติมสต็อกสินค้า',
          badge: pendingRestockCount > 0 ? `${pendingRestockCount} รายการ` : null,
          bullets: [
            'ติดตามรายการที่แจ้งของขาด',
            'ดูจำนวนที่ต้องสั่งเพิ่มเข้าคลัง',
            'อ้างอิงชื่อลูกค้าที่รอสินค้า',
          ],
        },
      ],
    },
    account: {
      badge: 'Account',
      roleLabel: 'ฝ่ายบัญชีและการเงิน (Accounting)',
      sidebarTitle: 'ฝ่ายบัญชี',
      hubTitle: 'ศูนย์รวมงานบัญชี',
      topNav: [
        { id: 'account', icon: 'payment', label: 'รับชำระ & ใบเสร็จ' },
        { id: 'account:vat', icon: 'tax', label: 'โปรไฟล์ VAT' },
        { id: 'account:report', icon: 'report', label: 'รายงานสต็อก' },
        { id: 'hub', icon: 'gear', label: 'เมนูหลัก' },
      ],
      sidebar: [
        { id: 'hub', icon: 'gear', label: 'เมนูบัญชีทั้งหมด' },
        { id: 'account', icon: 'payment', label: 'รับชำระเงิน & ใบเสร็จ PDF' },
        { id: 'account:vat', icon: 'tax', label: 'ฐานข้อมูล VAT ลูกค้า' },
        { id: 'account:report', icon: 'report', label: 'รายงานสต็อกประจำเดือน' },
      ],
      cards: [
        {
          id: 'account',
          icon: 'payment',
          title: 'ใบวางบิล & ใบเสร็จ',
          badge: unpaidOrderCount > 0 ? `ค้างชำระ ${unpaidOrderCount}` : null,
          bullets: [
            'พิมพ์ใบวางบิล (PDF)',
            'กดรับชำระและปิดยอดบิล',
            'พิมพ์ใบเสร็จรับเงิน (PDF)',
          ],
        },
        {
          id: 'account:vat',
          icon: 'vat',
          title: 'โปรไฟล์ภาษีลูกค้า (VAT)',
          badge: `${customers.length} ราย`,
          bullets: [
            'ตรวจสอบเงื่อนไข Exclude / Include 7%',
            'ตรวจสอบลูกค้ากลุ่ม No VAT',
            'ดูข้อมูลเบอร์ติดต่อฝ่ายบัญชีลูกค้า',
          ],
        },
        {
          id: 'account:report',
          icon: 'report',
          title: 'รายงานสต็อกประจำเดือน',
          badge: `${products.length} รายการ`,
          bullets: [
            'ดูสรุปสต็อกคงเหลือและยอดส่งออก',
            'คำนวณมูลค่าสินค้าคงคลังรวม',
            'ดาวน์โหลดไฟล์ Excel (.csv)',
          ],
        },
      ],
    },
    warehouse: {
      badge: 'Warehouse',
      roleLabel: 'แผนกคลังสินค้า (Warehouse)',
      sidebarTitle: 'คลังสินค้า',
      hubTitle: 'ศูนย์รวมงานคลังสินค้า',
      topNav: [
        { id: 'warehouse', icon: 'warehouse', label: 'ใบส่งสินค้า & PO' },
        { id: 'warehouse:requests', icon: 'po', label: 'คำขอเติมของ' },
        { id: 'warehouse:stock', icon: 'product', label: 'สต็อก & หมวดหมู่' },
        { id: 'hub', icon: 'gear', label: 'เมนูหลัก' },
      ],
      sidebar: [
        { id: 'hub', icon: 'gear', label: 'เมนูคลังสินค้าทั้งหมด' },
        { id: 'warehouse', icon: 'warehouse', label: 'ใบส่งสินค้า (PDF) & PO' },
        { id: 'warehouse:requests', icon: 'po', label: 'คำขอเติมของจากฝ่ายขาย' },
        { id: 'warehouse:stock', icon: 'product', label: 'สต็อกคงเหลือ & หมวดหมู่' },
      ],
      cards: [
        {
          id: 'warehouse',
          icon: 'warehouse',
          title: 'ใบส่งสินค้า (PDF) & รับเข้าคลัง',
          badge: pendingPoCount > 0 ? `รอรับ ${pendingPoCount} PO` : null,
          bullets: [
            'ออกและพิมพ์ใบส่งสินค้าเป็น PDF',
            'นำสินค้าตามใบสั่งซื้อ (PO) เข้าคลัง',
            'อัปเดตยอดสต็อกคงเหลือทันที',
          ],
        },
        {
          id: 'warehouse:requests',
          icon: 'po',
          title: 'คำขอเติมของจากฝ่ายขาย',
          badge: pendingRestockCount > 0 ? `รอดำเนินการ ${pendingRestockCount}` : null,
          bullets: [
            'ดูรายการสินค้าขาดสต็อกจากฝ่ายขาย',
            'กดแปลงคำขอเป็นใบสั่งซื้อ (PO)',
            'เตรียมรับสินค้าเข้าคลังต่อได้ทันที',
          ],
        },
        {
          id: 'warehouse:stock',
          icon: 'product',
          title: 'สต็อกสินค้า & หมวดหมู่',
          badge: `${products.length} รายการ`,
          bullets: [
            'เช็คจำนวนคงเหลือในคลังรายแพ็ค',
            'เพิ่มสินค้าใหม่เข้าคลัง',
            'เพิ่มหมวดหมู่สินค้าใหม่',
          ],
        },
      ],
    },
  };

  const config = roleConfigs[role] || roleConfigs.sales;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleSidebarItems = normalizedQuery
    ? config.sidebar.filter((item) => item.label.toLowerCase().includes(normalizedQuery))
    : config.sidebar;

  const visibleCards = normalizedQuery
    ? config.cards.filter(
        (card) =>
          card.title.toLowerCase().includes(normalizedQuery) ||
          card.bullets.some((b) => b.toLowerCase().includes(normalizedQuery))
      )
    : config.cards;

  const currentSidebarKey =
    activeView === 'admin' ? `admin:${adminSection}` : activeView;

  const activeItemMeta =
    config.sidebar.find((item) => item.id === currentSidebarKey) || config.sidebar[0];

  const filterCategories = [
    'ทั้งหมด',
    ...new Set([...categories, ...products.map((p) => p.category)]),
  ];
  const filteredProducts =
    stockFilterCat === 'ทั้งหมด'
      ? products
      : products.filter((p) => p.category === stockFilterCat);

  return (
    <div style={styles.shell}>
      {/* TOP NAVIGATION BAR */}
      <header style={styles.topBar}>
        <div style={styles.topLeft}>
          <button
            type="button"
            onClick={() => setActiveView('hub')}
            style={styles.brandBtn}
            title="กลับหน้าหลักเมนู"
          >
            <span style={styles.brandText}>Smart Brand</span>
            <span style={styles.rolePill}>{config.badge}</span>
          </button>

          <nav style={styles.topNav}>
            {config.topNav.map((item) => {
              const isActive = currentSidebarKey === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openView(item.id)}
                  className={`sbf-top-btn ${isActive ? 'active' : ''}`}
                >
                  <NavIcon name={item.icon} size={15} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div style={styles.topRight}>
          <button
            type="button"
            onClick={() => refreshFromDb?.()}
            style={{
              backgroundColor: dbStatus === 'connected' ? '#dcfce7' : '#fef3c7',
              color: dbStatus === 'connected' ? '#166534' : '#92400e',
              border: `1px solid ${dbStatus === 'connected' ? '#86efac' : '#fcd34d'}`,
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '11.5px',
              fontWeight: '600',
              cursor: 'pointer',
              marginRight: '4px',
            }}
            title="คลิกเพื่อรีเฟรชข้อมูลล่าสุดจากฐานข้อมูล XAMPP MySQL"
          >
            {dbStatus === 'connected' ? '● XAMPP MySQL' : '○ Offline'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="sbf-top-btn"
          >
            <span>คู่มือ</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="sbf-top-btn"
            title="คำแนะนำการใช้งาน"
          >
            <NavIcon name="help" size={16} />
          </button>
          <button
            type="button"
            onClick={() => setActiveView('hub')}
            className={`sbf-top-btn ${activeView === 'hub' ? 'active' : ''}`}
            title={config.hubTitle}
          >
            <NavIcon name="gear" size={16} />
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowUserMenu((prev) => !prev)}
              style={styles.userBtn}
            >
              <span>{user.username}</span>
              <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
            </button>

            {showUserMenu && (
              <div style={styles.dropdown}>
                <div style={styles.dropdownHeader}>
                  <div style={{ fontWeight: '700', color: '#0f172a', fontSize: '13px' }}>
                    {user.username}
                  </div>
                  <div style={{ fontSize: '12px', color: '#0284c7', marginTop: '2px' }}>
                    {config.roleLabel}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openView('admin:users')}
                    style={styles.dropdownItem}
                  >
                    จัดการผู้ใช้งาน & สิทธิ์
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openView('hub')}
                  style={styles.dropdownItem}
                >
                  กลับหน้า{config.hubTitle}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  style={{ ...styles.dropdownItem, color: '#dc2626', borderTop: '1px solid #f1f5f9' }}
                >
                  ออกจากระบบ
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY: SIDEBAR + WORKSPACE CONTENT */}
      <div style={styles.bodyWrap}>
        {/* LEFT SIDEBAR */}
        <aside style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#334155', fontWeight: '700', fontSize: '16px' }}>
              <NavIcon name="gear" size={18} color="#475569" />
              <span>{config.sidebarTitle}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery('');
              }}
              style={styles.searchIconBtn}
              title="ค้นหาเมนู"
            >
              <NavIcon name="search" size={16} color="#00a8e8" />
            </button>
          </div>

          {showSearch && (
            <div style={styles.searchBoxWrap}>
              <input
                type="text"
                placeholder="ค้นหาเมนู..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={styles.searchInput}
                autoFocus
              />
            </div>
          )}

          <div style={styles.sidebarList}>
            {visibleSidebarItems.map((item) => {
              const isActive = currentSidebarKey === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openView(item.id)}
                  className={`sbf-sidebar-btn ${isActive ? 'active' : ''}`}
                >
                  <NavIcon
                    name={item.icon}
                    size={16}
                    color={isActive ? '#ffffff' : '#64748b'}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div style={styles.sidebarFooter}>
            <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: '1.5' }}>
              <strong>บริษัท เจริญทรัพย์มั่งคั่ง</strong>
              <br />
              {config.roleLabel}
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main style={styles.contentArea}>
          {/* Breadcrumb */}
          <div style={styles.breadcrumb}>
            <NavIcon name="gear" size={14} color="#94a3b8" />
            <button
              type="button"
              onClick={() => setActiveView('hub')}
              style={styles.breadcrumbLink}
            >
              {config.sidebarTitle}
            </button>
            <span style={{ color: '#cbd5e1' }}>/</span>
            <button
              type="button"
              onClick={() => setActiveView('hub')}
              style={{
                ...styles.breadcrumbLink,
                color: activeView === 'hub' ? '#475569' : '#64748b',
                fontWeight: activeView === 'hub' ? '600' : '400',
              }}
            >
              {config.hubTitle}
            </button>
            {activeView !== 'hub' && (
              <>
                <span style={{ color: '#cbd5e1' }}>/</span>
                <span style={{ color: '#0f172a', fontWeight: '600' }}>
                  {activeItemMeta.label}
                </span>
              </>
            )}
          </div>

          {/* Page Title Bar */}
          <div style={styles.pageTitleRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <NavIcon
                name={activeView === 'hub' ? 'shop' : activeItemMeta.icon}
                size={20}
                color="#475569"
              />
              <h1 style={styles.pageTitle}>
                {activeView === 'hub' ? config.hubTitle : activeItemMeta.label}
              </h1>
            </div>

            {activeView !== 'hub' && (
              <button
                type="button"
                onClick={() => setActiveView('hub')}
                className="sbf-pill-btn"
              >
                ← กลับหน้าปุ่มเมนูทั้งหมด
              </button>
            )}
          </div>

          {/* VIEW: SHIPNITY-STYLE ICON CARD HUB */}
          {activeView === 'hub' && (
            <div style={styles.cardGrid}>
              {visibleCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => openView(card.id)}
                  className="sbf-card"
                >
                  <div style={styles.cardIconWrap}>
                    <FeatureCardIcon name={card.icon} size={56} color="#00b4f0" />
                  </div>

                  <div style={styles.cardTitleRow}>
                    <span style={styles.cardTitle}>{card.title}</span>
                    {card.badge && <span style={styles.cardBadge}>{card.badge}</span>}
                  </div>

                  <ul style={styles.cardBullets}>
                    {card.bullets.map((line) => (
                      <li key={line} style={styles.cardBulletItem}>
                        - {line}
                      </li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
          )}

          {/* VIEW: STORE ANALYTICS (Admin Only) */}
          {activeView === 'analytics' && isAdmin && (
            <OwnerDashboard
              user={user}
              onLogout={onLogout}
              products={products}
              setProducts={setProducts}
              categories={categories}
              setCategories={setCategories}
              orders={orders}
              restockRequests={restockRequests}
              purchaseOrders={purchaseOrders}
              embedded={true}
              canManageAll={true}
              onNavigateTab={handleNavigateTab}
              addLog={addLog}
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* VIEW: SALES DASHBOARD */}
          {activeView === 'sales' && (
            <SalesDashboard
              user={user}
              onLogout={onLogout}
              products={products}
              setProducts={setProducts}
              customers={customers}
              orders={orders}
              setOrders={setOrders}
              salesRecords={salesRecords}
              setSalesRecords={setSalesRecords}
              restockRequests={restockRequests}
              setRestockRequests={setRestockRequests}
              embedded={true}
              canManageAll={isAdmin}
              addLog={addLog}
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* VIEW: ACCOUNT DASHBOARD */}
          {activeView === 'account' && (
            <AccountDashboard
              user={user}
              onLogout={onLogout}
              products={products}
              orders={orders}
              setOrders={setOrders}
              customers={customers}
              setCustomers={setCustomers}
              embedded={true}
              canManageAll={isAdmin}
              addLog={addLog}
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* VIEW: WAREHOUSE */}
          {activeView === 'warehouse' && (
            <WarehouseReceiving
              user={user}
              onLogout={onLogout}
              products={products}
              setProducts={setProducts}
              categories={categories}
              setCategories={setCategories}
              purchaseOrders={purchaseOrders}
              setPurchaseOrders={setPurchaseOrders}
              orders={orders}
              restockRequests={restockRequests}
              setRestockRequests={setRestockRequests}
              embedded={true}
              canManageAll={isAdmin}
              addLog={addLog}
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* VIEW: SYSTEM ADMIN PANEL */}
          {activeView === 'admin' && isAdmin && (
            <SystemAdminPanel
              user={user}
              products={products}
              setProducts={setProducts}
              categories={categories}
              setCategories={setCategories}
              customers={customers}
              setCustomers={setCustomers}
              orders={orders}
              setOrders={setOrders}
              salesRecords={salesRecords}
              setSalesRecords={setSalesRecords}
              restockRequests={restockRequests}
              setRestockRequests={setRestockRequests}
              purchaseOrders={purchaseOrders}
              setPurchaseOrders={setPurchaseOrders}
              users={users}
              setUsers={setUsers}
              activityLogs={activityLogs}
              addLog={addLog}
              onNavigateTab={handleNavigateTab}
              activeSection={adminSection}
              onSectionChange={setAdminSection}
              embeddedInShell={true}
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* FOCUSED SUB-VIEW: SALES STOCK LOOKUP */}
          {activeView === 'sales:stock' && (
            <section style={styles.panel}>
              <div style={styles.panelHeader}>
                <h3 style={styles.panelTitle}>ตรวจสอบสต็อกสินค้าคงเหลือในคลัง</h3>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    value={stockFilterCat}
                    onChange={(e) => setStockFilterCat(e.target.value)}
                    style={styles.select}
                  >
                    {filterCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setActiveView('sales')} style={styles.cyanBtn}>
                    ไปหน้าเปิดบิลขาย
                  </button>
                </div>
              </div>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>รหัส</th>
                    <th style={styles.th}>ชื่อสินค้า</th>
                    <th style={styles.th}>หมวดหมู่</th>
                    <th style={styles.th}>ราคา/แพ็ค</th>
                    <th style={styles.th}>คงเหลือ (แพ็ค)</th>
                    <th style={styles.th}>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td style={styles.td}><strong>{p.id}</strong></td>
                      <td style={styles.td}>{p.name}</td>
                      <td style={styles.td}>{p.category}</td>
                      <td style={styles.td}>฿{p.price}</td>
                      <td style={{ ...styles.td, fontWeight: 'bold', color: p.stock > 0 ? '#16a34a' : '#dc2626' }}>
                        {p.stock} แพ็ค
                      </td>
                      <td style={styles.td}>
                        <span style={p.stock > 0 ? styles.badgeDone : styles.badgePending}>
                          {p.stock > 0 ? 'พร้อมขาย' : 'สินค้าหมด'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* FOCUSED SUB-VIEW: SALES CUSTOMERS / ACCOUNT VAT */}
          {(activeView === 'sales:customers' || activeView === 'account:vat') && (
            <section style={styles.panel}>
              <div style={styles.panelHeader}>
                <h3 style={styles.panelTitle}>ฐานข้อมูลลูกค้าและโปรไฟล์ภาษี (Customer VAT Profile)</h3>
              </div>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>รหัสลูกค้า</th>
                    <th style={styles.th}>ชื่อลูกค้า / บริษัท</th>
                    <th style={styles.th}>เงื่อนไขภาษี (VAT)</th>
                    <th style={styles.th}>เบอร์โทรศัพท์</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td style={styles.td}><strong>{c.id}</strong></td>
                      <td style={styles.td}>{c.name}</td>
                      <td style={{ ...styles.td, fontWeight: 'bold', color: '#0284c7' }}>{c.vatType}</td>
                      <td style={styles.td}>{c.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* FOCUSED SUB-VIEW: SALES RESTOCK REQUESTS & WAREHOUSE REQUESTS */}
          {(activeView === 'sales:restock' || activeView === 'warehouse:requests') && (
            <section style={styles.panel}>
              <div style={styles.panelHeader}>
                <h3 style={styles.panelTitle}>รายการแจ้งเตือนสั่งซื้อสินค้าเพิ่มเข้าคลัง ({restockRequests.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveView(role === 'warehouse' ? 'warehouse' : 'sales')}
                  style={styles.cyanBtn}
                >
                  {role === 'warehouse' ? 'ไปหน้าตรวจรับ (GR)' : 'ไปหน้าเปิดบิลขาย'}
                </button>
              </div>
              {restockRequests.length === 0 ? (
                <p style={{ margin: 0, color: '#64748b', fontSize: '13.5px' }}>
                  ยังไม่มีรายการแจ้งเตือนสั่งซื้อสินค้าเพิ่มในขณะนี้
                </p>
              ) : (
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>รหัสแจ้งเตือน</th>
                      <th style={styles.th}>สินค้าที่ขาด</th>
                      <th style={styles.th}>จำนวนที่ต้องสั่งเพิ่ม</th>
                      <th style={styles.th}>อ้างอิงลูกค้า</th>
                      <th style={styles.th}>เวลาแจ้ง</th>
                      {role === 'warehouse' && <th style={styles.th}>ดำเนินการ</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {restockRequests.map((req) => (
                      <tr key={req.reqId}>
                        <td style={styles.td}><strong>{req.reqId}</strong></td>
                        <td style={styles.td}>{req.productName}</td>
                        <td style={{ ...styles.td, color: '#dc2626', fontWeight: 'bold' }}>
                          {req.shortageQty} แพ็ค
                        </td>
                        <td style={styles.td}>{req.customerName}</td>
                        <td style={styles.td}>{req.time}</td>
                        {role === 'warehouse' && (
                          <td style={styles.td}>
                            <button
                              type="button"
                              onClick={() => handleConvertRequestToPo(req)}
                              style={styles.cyanBtn}
                            >
                              + สร้างใบสั่งซื้อ (PO)
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* FOCUSED SUB-VIEW: ACCOUNT MONTHLY STOCK & COMPARISON REPORT */}
          {activeView === 'account:report' && (
            <AccountDashboard
              user={user}
              onLogout={onLogout}
              products={products}
              orders={orders}
              setOrders={setOrders}
              customers={customers}
              setCustomers={setCustomers}
              embedded={true}
              canManageAll={isAdmin}
              addLog={addLog}
              activeTab="report"
              dbStatus={dbStatus}
              onRefreshDb={refreshFromDb}
            />
          )}

          {/* FOCUSED SUB-VIEW: WAREHOUSE STOCK & CATEGORIES */}
          {activeView === 'warehouse:stock' && (
            <section style={styles.panel}>
              <div style={styles.panelHeader}>
                <h3 style={styles.panelTitle}>ยอดสต็อกคงเหลือ & จัดการหมวดหมู่สินค้า</h3>
                <select
                  value={stockFilterCat}
                  onChange={(e) => setStockFilterCat(e.target.value)}
                  style={styles.select}
                >
                  {filterCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>รหัสสินค้า</th>
                    <th style={styles.th}>ชื่อสินค้า</th>
                    <th style={styles.th}>หมวดหมู่</th>
                    <th style={styles.th}>ราคา/แพ็ค</th>
                    <th style={styles.th}>คงเหลือในคลัง (แพ็ค)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td style={styles.td}><strong>{p.id}</strong></td>
                      <td style={styles.td}>{p.name}</td>
                      <td style={styles.td}>{p.category}</td>
                      <td style={styles.td}>฿{p.price}</td>
                      <td style={{ ...styles.td, fontWeight: 'bold', color: p.stock > 0 ? '#16a34a' : '#dc2626' }}>
                        {p.stock} แพ็ค
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ProductCategoryManager
                products={products}
                setProducts={setProducts}
                categories={categories}
                setCategories={setCategories}
                accentColor="#00b4f0"
                dbStatus={dbStatus}
                onRefreshDb={refreshFromDb}
              />
            </section>
          )}
        </main>
      </div>

      {/* HELP / GUIDE MODAL */}
      {showGuideModal && (
        <div style={styles.modalBackdrop} onClick={() => setShowGuideModal(false)}>
          <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 10px', color: '#0f172a', fontSize: '17px' }}>
              คู่มือการใช้งานระบบ ({config.badge})
            </h3>
            <ul style={{ margin: '0 0 16px', paddingLeft: '18px', fontSize: '13.5px', lineHeight: '1.7', color: '#334155' }}>
              <li>คลิกที่การ์ดเมนูไอคอนสีฟ้าแต่ละใบ หรือเลือกจากแถบเมนูด้านซ้ายและด้านบนเพื่อเข้าสู่การทำงานนั้นทันที</li>
              <li>สามารถกดปุ่ม <strong>← กลับหน้าปุ่มเมนูทั้งหมด</strong> หรือคลิกบน Breadcrumb เพื่อกลับมาหน้าการ์ดเมนูได้ตลอดเวลา</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              style={styles.modalCloseBtn}
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  shell: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f4f6f9',
  },
  topBar: {
    height: '54px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '0 20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    position: 'sticky',
    top: 0,
    zIndex: 30,
  },
  topLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    overflowX: 'auto',
  },
  brandBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 6px',
    whiteSpace: 'nowrap',
  },
  brandText: {
    fontSize: '19px',
    fontWeight: '700',
    color: '#334155',
    letterSpacing: '-0.3px',
  },
  rolePill: {
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    fontSize: '11px',
    fontWeight: '700',
    padding: '2px 8px',
    borderRadius: '999px',
  },
  topNav: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
  },
  topRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0,
  },
  userBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    background: 'transparent',
    border: 'none',
    padding: '6px 10px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13.5px',
    fontWeight: '500',
    color: '#334155',
  },
  dropdown: {
    position: 'absolute',
    right: 0,
    top: '110%',
    width: '220px',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
    overflow: 'hidden',
    zIndex: 50,
  },
  dropdownHeader: {
    padding: '12px 14px',
    backgroundColor: '#f8fafc',
    borderBottom: '1px solid #e2e8f0',
  },
  dropdownItem: {
    width: '100%',
    textAlign: 'left',
    background: '#ffffff',
    border: 'none',
    padding: '10px 14px',
    fontSize: '13px',
    color: '#334155',
    cursor: 'pointer',
  },
  bodyWrap: {
    flex: 1,
    display: 'flex',
    minHeight: 'calc(100vh - 54px)',
  },
  sidebar: {
    width: '236px',
    flexShrink: 0,
    backgroundColor: '#ffffff',
    borderRight: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '18px 18px 12px',
  },
  searchIconBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '4px',
    borderRadius: '6px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBoxWrap: {
    padding: '0 14px 10px',
  },
  searchInput: {
    width: '100%',
    padding: '7px 10px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '13px',
    outline: 'none',
  },
  sidebarList: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    paddingBottom: '12px',
  },
  sidebarFooter: {
    padding: '14px 18px',
    borderTop: '1px solid #f1f5f9',
    backgroundColor: '#fafbfc',
  },
  contentArea: {
    flex: 1,
    padding: '20px 28px 36px',
    minWidth: 0,
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12.5px',
    color: '#64748b',
    marginBottom: '12px',
  },
  breadcrumbLink: {
    background: 'transparent',
    border: 'none',
    padding: 0,
    color: '#64748b',
    fontSize: '12.5px',
    cursor: 'pointer',
  },
  pageTitleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '20px',
  },
  pageTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: '700',
    color: '#1e293b',
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
    gap: '18px',
  },
  cardIconWrap: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: '14px',
    paddingTop: '4px',
  },
  cardTitleRow: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '12px',
  },
  cardTitle: {
    fontSize: '15.5px',
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },
  cardBadge: {
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    fontSize: '11px',
    fontWeight: '600',
    padding: '2px 8px',
    borderRadius: '999px',
  },
  cardBullets: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  cardBulletItem: {
    fontSize: '12.5px',
    color: '#64748b',
    lineHeight: '1.45',
  },
  panel: {
    backgroundColor: '#ffffff',
    padding: '20px',
    borderRadius: '6px',
    border: '1px solid #e9eef5',
    boxShadow: '0 1px 4px rgba(15, 23, 42, 0.05)',
  },
  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    marginBottom: '14px',
  },
  panelTitle: {
    margin: 0,
    fontSize: '16px',
    color: '#0f172a',
  },
  select: {
    padding: '7px 10px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '13px',
    backgroundColor: '#ffffff',
  },
  cyanBtn: {
    backgroundColor: '#00b4f0',
    color: '#ffffff',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  th: {
    textAlign: 'left',
    padding: '10px',
    backgroundColor: '#f8fafc',
    borderBottom: '1px solid #e2e8f0',
    color: '#475569',
  },
  td: {
    padding: '10px',
    borderBottom: '1px solid #f1f5f9',
  },
  badgeDone: {
    backgroundColor: '#dcfce7',
    color: '#166534',
    padding: '3px 8px',
    borderRadius: '999px',
    fontSize: '12px',
  },
  badgePending: {
    backgroundColor: '#fef3c7',
    color: '#92400e',
    padding: '3px 8px',
    borderRadius: '999px',
    fontSize: '12px',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    padding: '16px',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '10px',
    padding: '24px',
    maxWidth: '480px',
    width: '100%',
    boxShadow: '0 15px 35px rgba(15, 23, 42, 0.2)',
  },
  modalCloseBtn: {
    backgroundColor: '#00b4f0',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    padding: '9px 18px',
    fontSize: '13.5px',
    fontWeight: '700',
    cursor: 'pointer',
    width: '100%',
  },
};
