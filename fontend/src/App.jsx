import React, { useEffect, useState, useCallback } from 'react';
import { api } from './api/client';
import Login from './pages/Login';
import Register from './pages/Register';
import RoleWorkspace from './pages/RoleWorkspace';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [regPrefill, setRegPrefill] = useState({ username: '', role: 'admin', message: '' });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [salesRecords, setSalesRecords] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [restockRequests, setRestockRequests] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);

  const [dbStatus, setDbStatus] = useState('connecting');
  const [dbError, setDbError] = useState('');

  const addLog = useCallback((action, detail = '', actorOverride = null) => {
    const time = new Date().toLocaleTimeString('th-TH');
    const actor = actorOverride || currentUser?.username || 'ระบบ';
    setActivityLogs((prev) => [
      {
        id: prev.length + 1,
        time,
        actor,
        action,
        detail,
      },
      ...prev,
    ]);
    api.createLog({ actor, action, detail }).catch(() => {});
  }, [currentUser]);

  const refreshFromDb = useCallback(async () => {
    try {
      setDbStatus('connecting');
      const data = await api.bootstrap();
      setProducts(data.products || []);
      setCategories(data.categories || []);
      setCustomers(data.customers || []);
      setOrders(data.salesOrders || []);
      setSalesRecords(data.salesOrders || []);
      setQuotations(data.quotations || []);
      setReceipts(data.receipts || []);
      setPurchaseOrders(data.purchaseOrders || []);
      setRestockRequests(data.restockRequests || []);
      setActivityLogs(data.activityLogs || []);
      setUsers(data.users || []);
      setDbStatus('connected');
      setDbError('');
      return true;
    } catch (err) {
      setDbStatus('offline');
      setDbError(err.message || 'ไม่สามารถเชื่อมต่อ Backend / XAMPP MySQL ได้');
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .bootstrap()
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setCategories(data.categories || []);
        setCustomers(data.customers || []);
        setOrders(data.salesOrders || []);
        setSalesRecords(data.salesOrders || []);
        setQuotations(data.quotations || []);
        setReceipts(data.receipts || []);
        setPurchaseOrders(data.purchaseOrders || []);
        setRestockRequests(data.restockRequests || []);
        setActivityLogs(data.activityLogs || []);
        setUsers(data.users || []);
        setDbStatus('connected');
        setDbError('');
      })
      .catch((err) => {
        if (!active) return;
        setDbStatus('offline');
        setDbError(err.message || 'ไม่สามารถเชื่อมต่อ Backend / XAMPP MySQL ได้');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleInitDb = async () => {
    try {
      await api.initDb();
      await refreshFromDb();
      addLog('สร้างฐานข้อมูล XAMPP', 'smart_brand_fusion (10 ตาราง)');
      alert('สร้างฐานข้อมูล smart_brand_fusion และข้อมูลเริ่มต้นใน XAMPP เรียบร้อยแล้ว');
    } catch (err) {
      alert(`ไม่สามารถสร้างฐานข้อมูลได้: ${err.message}`);
    }
  };

  if (!currentUser) {
    if (authMode === 'register') {
      return (
        <Register
          dbStatus={dbStatus}
          onSwitchToLogin={() => setAuthMode('login')}
          onSuccess={async (createdUser) => {
            await refreshFromDb();
            addLog('สมัครสมาชิกใหม่', `${createdUser.username} (${createdUser.role})`, createdUser.username);
            setRegPrefill({
              username: createdUser.username,
              role: createdUser.role,
              message: `สมัครสมาชิก "${createdUser.username}" สำเร็จแล้ว กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบ`,
            });
            setAuthMode('login');
          }}
        />
      );
    }

    return (
      <Login
        dbStatus={dbStatus}
        dbError={dbError}
        onRetryDb={refreshFromDb}
        onInitDb={handleInitDb}
        initialUsername={regPrefill.username}
        initialRole={regPrefill.role}
        successMessage={regPrefill.message}
        onSwitchToRegister={() => {
          setRegPrefill({ username: '', role: 'admin', message: '' });
          setAuthMode('register');
        }}
        onLogin={async (userData) => {
          await refreshFromDb();
          setRegPrefill({ username: '', role: 'admin', message: '' });
          setCurrentUser(userData);
          addLog('เข้าสู่ระบบ', `ตำแหน่ง: ${userData.role}`, userData.username);
        }}
      />
    );
  }

  const handleLogout = () => {
    addLog('ออกจากระบบ', currentUser.role);
    setCurrentUser(null);
  };

  const validRoles = ['admin', 'sales', 'account', 'warehouse'];
  if (!validRoles.includes(currentUser.role)) {
    return (
      <Login
        dbStatus={dbStatus}
        dbError={dbError}
        onRetryDb={refreshFromDb}
        onInitDb={handleInitDb}
        onLogin={(userData) => setCurrentUser(userData)}
      />
    );
  }

  return (
    <RoleWorkspace
      user={currentUser}
      onLogout={handleLogout}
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
      quotations={quotations}
      receipts={receipts}
      restockRequests={restockRequests}
      setRestockRequests={setRestockRequests}
      purchaseOrders={purchaseOrders}
      setPurchaseOrders={setPurchaseOrders}
      users={users}
      setUsers={setUsers}
      activityLogs={activityLogs}
      addLog={addLog}
      dbStatus={dbStatus}
      dbError={dbError}
      refreshFromDb={refreshFromDb}
      onInitDb={handleInitDb}
    />
  );
}
