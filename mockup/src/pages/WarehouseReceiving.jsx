import React, { useState } from 'react';
import {
  initialProducts,
  initialCategories,
  initialPurchaseOrders,
  initialOrders,
} from '../data/mockData';
import ProductCategoryManager from '../components/ProductCategoryManager';
import { api } from '../api/client';

const isPoReceived = (status) =>
  status === 'รับสินค้าแล้ว' || status === 'ตรวจรับเข้าคลังแล้ว';

export default function WarehouseReceiving({
  user,
  onLogout,
  products: sharedProducts,
  setProducts: setSharedProducts,
  categories: sharedCategories,
  setCategories: setSharedCategories,
  purchaseOrders: sharedPurchaseOrders,
  setPurchaseOrders: setSharedPurchaseOrders,
  orders: sharedOrders,
  restockRequests = [],
  setRestockRequests,
  embedded = false,
  canManageAll = false,
  addLog,
  activeTab: controlledTab,
  onTabChange,
  dbStatus = 'offline',
  onRefreshDb,
}) {
  const [localTab, setLocalTab] = useState('delivery');
  const activeTab = controlledTab ?? localTab;
  const setActiveTab = onTabChange ?? setLocalTab;

  const [localProducts, setLocalProducts] = useState(initialProducts);
  const [localCategories, setLocalCategories] = useState(initialCategories);
  const [localPoList, setLocalPoList] = useState(initialPurchaseOrders);

  const products = sharedProducts ?? localProducts;
  const setProducts = setSharedProducts ?? setLocalProducts;
  const categoriesList = sharedCategories ?? localCategories;
  const setCategoriesList = setSharedCategories ?? setLocalCategories;
  const poList = sharedPurchaseOrders ?? localPoList;
  const setPoList = setSharedPurchaseOrders ?? setLocalPoList;
  const ordersList = sharedOrders ?? initialOrders;

  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');
  const [deliveryPreview, setDeliveryPreview] = useState(null);

  // State สำหรับสร้าง PO ใหม่
  const [newPoProductId, setNewPoProductId] = useState(products[0]?.id || '');
  const [newPoSupplier, setNewPoSupplier] = useState('บจก. สยามเปเปอร์ ซัพพลาย');
  const [newPoQty, setNewPoQty] = useState(50);

  // สร้าง PO ใหม่
  const handleCreatePo = async (e) => {
    e.preventDefault();
    const targetProd = products.find((p) => p.id === newPoProductId) || products[0];
    if (!targetProd) return;
    const qtyVal = Math.max(1, Number(newPoQty) || 1);

    if (dbStatus === 'connected') {
      try {
        const res = await api.createPurchaseOrder({
          productId: targetProd.id,
          supplier: newPoSupplier.trim() || 'ซัพพลายเออร์ทั่วไป',
          orderedQty: qtyVal,
        });
        await onRefreshDb?.();
        addLog?.('สร้างใบสั่งซื้อ (PO)', `${res.poId}: ${targetProd.name} (${qtyVal} แพ็ค)`);
        return;
      } catch (err) {
        alert(err.message);
        return;
      }
    }

    const poNum = poList.length + 13;
    const newPo = {
      poId: `PO-2026-${String(poNum).padStart(3, '0')}`,
      supplier: newPoSupplier.trim() || 'ซัพพลายเออร์ทั่วไป',
      productId: targetProd.id,
      productName: targetProd.name,
      orderedQty: qtyVal,
      unitCost: Math.round(targetProd.price * 0.75),
      status: 'รอรับสินค้าเข้าคลัง',
    };
    setPoList([newPo, ...poList]);
    addLog?.('สร้างใบสั่งซื้อ (PO)', `${newPo.poId}: ${targetProd.name} (${newPo.orderedQty} แพ็ค)`);
  };

  // นำสินค้าจาก PO เข้าคลังโดยตรง
  const handleStockInPo = async (po) => {
    if (isPoReceived(po.status)) return;
    if (dbStatus === 'connected') {
      try {
        await api.receivePurchaseOrder(po.poId, {
          invoiceRef: `STOCK-IN-${po.poId.slice(-3)}`,
          receivedQty: po.orderedQty,
          verified: true,
        });
        await onRefreshDb?.();
        addLog?.('นำสินค้าเข้าคลัง', `${po.poId} (+${po.orderedQty} แพ็ค)`);
        return;
      } catch (err) {
        alert(err.message);
        return;
      }
    }

    setPoList(
      poList.map((item) =>
        item.poId === po.poId
          ? { ...item, status: 'รับสินค้าแล้ว', receivedQty: item.orderedQty }
          : item
      )
    );
    setProducts(
      products.map((prod) =>
        prod.id === po.productId
          ? { ...prod, stock: prod.stock + Number(po.orderedQty) }
          : prod
      )
    );
    addLog?.('นำสินค้าเข้าคลัง', `${po.poId} (+${po.orderedQty} แพ็ค)`);
  };

  const handleConvertRequestToPo = async (req) => {
    if (dbStatus === 'connected') {
      try {
        const res = await api.createPurchaseOrder({
          productId: req.productId,
          supplier: 'บจก. สยามเปเปอร์ ซัพพลาย',
          orderedQty: req.shortageQty,
        });
        await onRefreshDb?.();
        if (setRestockRequests) {
          setRestockRequests(restockRequests.filter((r) => r.reqId !== req.reqId));
        }
        addLog?.('แปลงคำขอเติมของเป็น PO', `${req.reqId} -> ${res.poId}`);
        return;
      } catch (err) {
        alert(err.message);
        return;
      }
    }

    const targetProd = products.find((p) => p.id === req.productId);
    const poNum = poList.length + 13;
    const newPo = {
      poId: `PO-2026-${String(poNum).padStart(3, '0')}`,
      supplier: 'บจก. สยามเปเปอร์ ซัพพลาย',
      productId: req.productId,
      productName: req.productName,
      orderedQty: req.shortageQty,
      unitCost: targetProd ? Math.round(targetProd.price * 0.75) : 100,
      status: 'รอรับสินค้าเข้าคลัง',
    };
    setPoList([newPo, ...poList]);
    if (setRestockRequests) {
      setRestockRequests(restockRequests.filter((r) => r.reqId !== req.reqId));
    }
    addLog?.('แปลงคำขอเติมของเป็น PO', `${req.reqId} -> ${newPo.poId}`);
  };

  const handleDeletePo = async (po) => {
    if (!window.confirm(`ต้องการยกเลิกและลบใบสั่งซื้อ ${po.poId} หรือไม่?`)) return;
    if (dbStatus === 'connected') {
      try {
        await api.deletePurchaseOrder(po.poId);
        await onRefreshDb?.();
        addLog?.('ลบใบสั่งซื้อ (PO)', po.poId);
        return;
      } catch (err) {
        alert(err.message);
        return;
      }
    }
    setPoList(poList.filter((item) => item.poId !== po.poId));
    addLog?.('ลบใบสั่งซื้อ (PO)', po.poId);
  };

  return (
    <div style={embedded ? styles.embeddedLayout : styles.layout}>
      {!embedded && (
        <header style={styles.navbar}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px' }}>
              Smart Brand Fusion | ระบบคลังสินค้าและจัดส่ง (Warehouse)
            </h2>
            <small style={{ color: '#cbd5e1' }}>
              บริษัท เจริญทรัพย์มั่งคั่ง (ภูเก็ต) — ผู้ปฏิบัติงาน: {user?.username}
            </small>
          </div>
          <button onClick={onLogout} style={styles.logoutBtn}>
            ออกจากระบบ
          </button>
        </header>
      )}

      <main style={embedded ? styles.embeddedMain : styles.main}>
        <div className="sbf-tab-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            onClick={() => setActiveTab('delivery')}
            className={`sbf-tab-btn ${activeTab === 'delivery' ? 'active' : ''}`}
          >
            <span>ใบส่งสินค้า (Delivery Note PDF)</span>
            <span className="sbf-tab-badge">{ordersList.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('po')}
            className={`sbf-tab-btn ${activeTab === 'po' ? 'active' : ''}`}
          >
            <span>แฟ้มใบสั่งซื้อเข้าคลัง (PO)</span>
            <span className="sbf-tab-badge">{poList.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`sbf-tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
          >
            <span>คำขอเติมของจากฝ่ายขาย</span>
            {restockRequests.length > 0 && (
              <span className="sbf-tab-badge">{restockRequests.length}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`sbf-tab-btn ${activeTab === 'stock' ? 'active' : ''}`}
          >
            <span>สต็อกคงเหลือ & หมวดหมู่สินค้า</span>
            <span className="sbf-tab-badge">{products.length}</span>
          </button>
        </div>

        {/* แท็บ 1: ใบส่งสินค้า (Delivery Note PDF) */}
        {activeTab === 'delivery' && (
          <div style={styles.grid}>
            <section style={styles.panel}>
              <h3 style={styles.panelTitle}>รายการใบส่งสินค้า (แผนกคลังสินค้า)</h3>
              {ordersList.length === 0 ? (
                <p style={{ margin: 0, color: '#64748b', fontSize: '13.5px' }}>
                  ยังไม่มีรายการใบส่งสินค้าในระบบ
                </p>
              ) : (
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>เลขที่ออเดอร์ / ใบส่งของ</th>
                      <th style={styles.th}>ลูกค้า</th>
                      <th style={styles.th}>สินค้า</th>
                      <th style={styles.th}>ส่งแล้ว / ขาด</th>
                      <th style={styles.th}>สถานะ</th>
                      <th style={styles.th}>พิมพ์เอกสาร</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersList.map((ord) => {
                      const custName =
                        typeof ord.customer === 'string'
                          ? ord.customer
                          : ord.customerName || ord.customer?.name || '-';
                      return (
                        <tr key={ord.id}>
                          <td style={styles.td}>
                            <strong>{ord.deliveryNo || ord.id}</strong>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{ord.id}</div>
                          </td>
                          <td style={styles.td}>{custName}</td>
                          <td style={styles.td}>{ord.productName || ord.product?.name || '-'}</td>
                          <td style={styles.td}>
                            ส่ง {ord.canDeliverQty ?? '-'} / ขาด{' '}
                            <strong style={{ color: (ord.shortageQty ?? ord.backorderQty ?? 0) > 0 ? '#dc2626' : '#16a34a' }}>
                              {ord.shortageQty ?? ord.backorderQty ?? 0}
                            </strong>
                          </td>
                          <td style={styles.td}>{ord.deliveryStatus}</td>
                          <td style={styles.td}>
                            <button
                              type="button"
                              onClick={() =>
                                setDeliveryPreview({
                                  deliveryNo: ord.deliveryNo || `DN-${ord.id}`,
                                  orderId: ord.id,
                                  date: ord.date || new Date().toLocaleDateString('th-TH'),
                                  customer: custName,
                                  productName: ord.productName || ord.product?.name || 'สินค้าตามรายการสั่งซื้อ',
                                  orderQty: ord.orderQty ?? '-',
                                  deliveredQty: ord.canDeliverQty ?? '-',
                                  shortageQty: ord.shortageQty ?? ord.backorderQty ?? 0,
                                  deliveryStatus: ord.deliveryStatus,
                                })
                              }
                              style={styles.primaryBtnSmall}
                            >
                              พิมพ์ใบส่งสินค้า
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>

            <section style={styles.panel}>
              <h3 style={styles.panelTitle}>ตัวอย่างใบส่งสินค้า (Delivery Note PDF)</h3>
              {deliveryPreview ? (
                <div className="sbf-printable-bill" style={styles.paper}>
                  <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '8px', marginBottom: '12px' }}>
                    <h4 style={{ margin: 0 }}>บริษัท เจริญทรัพย์มั่งคั่ง (จังหวัดภูเก็ต)</h4>
                    <small>
                      ใบส่งสินค้า (DELIVERY NOTE) เลขที่: <strong>{deliveryPreview.deliveryNo}</strong>
                    </small>
                  </div>
                  <p style={{ fontSize: '13.5px', lineHeight: '1.7' }}>
                    <strong>วันที่จัดส่ง:</strong> {deliveryPreview.date}<br />
                    <strong>อ้างอิงออเดอร์:</strong> {deliveryPreview.orderId}<br />
                    <strong>ผู้รับสินค้า / ลูกค้า:</strong> {deliveryPreview.customer}<br />
                    <strong>รายการสินค้า:</strong> {deliveryPreview.productName}<br />
                    <strong>จำนวนสั่งซื้อ:</strong> {deliveryPreview.orderQty} แพ็ค<br />
                    <strong>จำนวนจัดส่งจริง:</strong> {deliveryPreview.deliveredQty} แพ็ค<br />
                    <strong>ค้างส่ง:</strong> {deliveryPreview.shortageQty} แพ็ค<br />
                    <strong>สถานะ:</strong> {deliveryPreview.deliveryStatus}
                  </p>
                  <button
                    type="button"
                    className="sbf-no-print"
                    onClick={() => window.print()}
                    style={{ ...styles.primaryBtn, width: '100%', marginTop: '12px' }}
                  >
                    พิมพ์ / บันทึกใบส่งสินค้าเป็น PDF
                  </button>
                </div>
              ) : (
                <div style={{ color: '#94a3b8', textAlign: 'center', padding: '50px 20px', fontSize: '14px' }}>
                  กดปุ่ม "พิมพ์ใบส่งสินค้า" ในตารางด้านซ้ายเพื่อดูตัวอย่างและสั่งพิมพ์เป็น PDF
                </div>
              )}
            </section>
          </div>
        )}

        {/* แท็บ 2: แฟ้มใบสั่งซื้อที่รอรับเข้าคลัง */}
        {activeTab === 'po' && (
          <section style={styles.panel}>
            <h3 style={styles.panelTitle}>แฟ้มใบสั่งซื้อ (PO) & นำสินค้าเข้าคลัง</h3>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>เลขที่ PO</th>
                  <th style={styles.th}>ซัพพลายเออร์</th>
                  <th style={styles.th}>รายการสินค้า</th>
                  <th style={styles.th}>สั่งซื้อ (แพ็ค)</th>
                  <th style={styles.th}>สถานะ</th>
                  <th style={styles.th}>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {poList.map((po) => (
                  <tr key={po.poId}>
                    <td style={styles.td}><strong>{po.poId}</strong></td>
                    <td style={styles.td}>{po.supplier}</td>
                    <td style={styles.td}>{po.productName}</td>
                    <td style={styles.td}>{po.orderedQty}</td>
                    <td style={styles.td}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          backgroundColor: isPoReceived(po.status) ? '#dcfce7' : '#fef3c7',
                          color: isPoReceived(po.status) ? '#166534' : '#92400e',
                        }}
                      >
                        {po.status}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {!isPoReceived(po.status) && (
                          <button
                            type="button"
                            onClick={() => handleStockInPo(po)}
                            style={styles.primaryBtnSmall}
                          >
                            + นำเข้าคลัง
                          </button>
                        )}
                        {canManageAll && (
                          <button
                            type="button"
                            onClick={() => handleDeletePo(po)}
                            style={styles.deleteBtn}
                          >
                            ลบ
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {products.length > 0 && (
              <form onSubmit={handleCreatePo} style={styles.createPoForm}>
                <strong style={{ fontSize: '13px', color: '#334155' }}>สร้างใบสั่งซื้อ (PO) ใหม่:</strong>
                <select
                  value={newPoProductId}
                  onChange={(e) => setNewPoProductId(e.target.value)}
                  style={styles.select}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="ชื่อซัพพลายเออร์"
                  value={newPoSupplier}
                  onChange={(e) => setNewPoSupplier(e.target.value)}
                  style={styles.input}
                />
                <input
                  type="number"
                  min="1"
                  value={newPoQty}
                  onChange={(e) => setNewPoQty(e.target.value)}
                  style={{ ...styles.input, width: '90px' }}
                  title="จำนวนสั่งซื้อ (แพ็ค)"
                />
                <button type="submit" style={styles.primaryBtnSmall}>
                  + เปิดใบสั่งซื้อ (PO)
                </button>
              </form>
            )}
          </section>
        )}

        {/* แท็บ 3: คำขอเติมของจากฝ่ายขาย */}
        {activeTab === 'requests' && (
          <section style={{ ...styles.panel, borderLeft: '4px solid #dc2626' }}>
            <h3 style={{ ...styles.panelTitle, color: '#991b1b' }}>
              คำขอสั่งซื้อสินค้าเพิ่มจากฝ่ายขาย ({restockRequests.length} รายการ)
            </h3>
            {restockRequests.length === 0 ? (
              <p style={{ margin: 0, color: '#64748b', fontSize: '13.5px' }}>
                ยังไม่มีคำขอสั่งซื้อสินค้าเพิ่มจากฝ่ายขายในขณะนี้
              </p>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>รหัสแจ้งเตือน</th>
                    <th style={styles.th}>สินค้าที่ขาด</th>
                    <th style={styles.th}>จำนวนที่ขอเพิ่ม</th>
                    <th style={styles.th}>อ้างอิงลูกค้า</th>
                    <th style={styles.th}>ดำเนินการ</th>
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
                      <td style={styles.td}>
                        <button
                          type="button"
                          onClick={() => handleConvertRequestToPo(req)}
                          style={styles.primaryBtnSmall}
                        >
                          + ออกใบสั่งซื้อ (PO)
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* แท็บ 4: ตารางสรุปสต็อกคงเหลือ & เพิ่มสินค้า/หมวดหมู่ใหม่ */}
        {activeTab === 'stock' && (
          <section style={styles.panel}>
            <div style={styles.panelHeaderRow}>
              <h3 style={{ ...styles.panelTitle, margin: 0 }}>
                ยอดสต็อกคงเหลือในคลังปัจจุบัน
              </h3>
              <div>
                <label style={{ marginRight: '8px', fontSize: '13.5px' }}>
                  กรองตามหมวดหมู่:
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  style={styles.select}
                >
                  {['ทั้งหมด', ...new Set([...categoriesList, ...products.map((p) => p.category)])].map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    )
                  )}
                </select>
              </div>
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
                {(selectedCategory === 'ทั้งหมด'
                  ? products
                  : products.filter((p) => p.category === selectedCategory)
                ).map((p) => (
                  <tr key={p.id}>
                    <td style={styles.td}>{p.id}</td>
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
              categories={categoriesList}
              setCategories={setCategoriesList}
              accentColor="#ea580c"
              allowDeleteCategory={canManageAll}
              dbStatus={dbStatus}
              onRefreshDb={onRefreshDb}
            />
          </section>
        )}
      </main>
    </div>
  );
}

const styles = {
  layout: { minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'sans-serif' },
  embeddedLayout: { fontFamily: 'sans-serif' },
  navbar: { backgroundColor: '#7c2d12', color: '#fff', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  logoutBtn: { backgroundColor: '#ef4444', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' },
  main: { maxWidth: '1200px', margin: '0 auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  embeddedMain: { padding: 0, display: 'flex', flexDirection: 'column', gap: '20px' },
  grid: { display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '20px' },
  panel: { backgroundColor: '#fff', padding: '20px', borderRadius: '10px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' },
  panelHeaderRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' },
  panelTitle: { margin: '0 0 14px', fontSize: '16px', color: '#0f172a' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
  th: { textAlign: 'left', padding: '10px', backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' },
  td: { padding: '10px', borderBottom: '1px solid #e2e8f0' },
  createPoForm: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' },
  input: { padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px' },
  select: { padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', backgroundColor: '#fff' },
  primaryBtn: { backgroundColor: '#ea580c', color: '#fff', border: 'none', padding: '11px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' },
  primaryBtnSmall: { backgroundColor: '#ea580c', color: '#fff', border: 'none', padding: '7px 12px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12.5px', cursor: 'pointer' },
  deleteBtn: { backgroundColor: '#ef4444', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' },
  paper: { border: '1px solid #cbd5e1', padding: '18px', borderRadius: '6px', backgroundColor: '#fff' },
};
