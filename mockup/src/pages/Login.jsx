import React, { useState } from 'react';
import { api } from '../api/client';

export default function Login({
  onLogin,
  users = [],
  dbStatus = 'offline',
  dbError = '',
  onRetryDb,
  onInitDb,
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = username.trim();
    const trimmedPass = password.trim();
    if (!trimmedName || !trimmedPass) {
      setErrorMsg('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน');
      return;
    }

    if (dbStatus === 'connected') {
      try {
        setSubmitting(true);
        const userFromDb = await api.login({
          username: trimmedName,
          password: trimmedPass,
          role,
        });
        onLogin(userFromDb);
        return;
      } catch (err) {
        setErrorMsg(err.message || 'เข้าสู่ระบบไม่สำเร็จ');
        return;
      } finally {
        setSubmitting(false);
      }
    }

    // Fallback offline mode
    const matched = users.find(
      (u) => u.username.toLowerCase() === trimmedName.toLowerCase() && u.role === role
    );
    if (matched && matched.active === false) {
      setErrorMsg('บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว');
      return;
    }
    if (trimmedPass !== '1234' && trimmedPass !== 'hash_1234') {
      setErrorMsg('รหัสผ่านไม่ถูกต้อง');
      return;
    }

    onLogin({
      id: matched?.id || 'U001',
      username: matched?.username || trimmedName,
      role,
      isSuperUser: role === 'admin',
    });
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <span style={styles.badge}>Smart Brand Fusion</span>
          <h2 style={styles.title}>บริษัท เจริญทรัพย์มั่งคั่ง</h2>
          <p style={styles.subtitle}>ระบบบริหารจัดการคลังสินค้าและงานขาย (จังหวัดภูเก็ต)</p>

          <div
            style={{
              ...styles.dbStatusPill,
              backgroundColor: dbStatus === 'connected' ? '#dcfce7' : '#fef3c7',
              color: dbStatus === 'connected' ? '#166534' : '#92400e',
              borderColor: dbStatus === 'connected' ? '#86efac' : '#fcd34d',
            }}
          >
            <span>
              {dbStatus === 'connected'
                ? '● เชื่อมต่อฐานข้อมูล XAMPP (smart_brand_fusion) แล้ว'
                : dbStatus === 'connecting'
                ? '◌ กำลังเชื่อมต่อฐานข้อมูล XAMPP...'
                : '○ โหมดทดสอบ (ยังไม่เชื่อมต่อ Backend / XAMPP)'}
            </span>
          </div>
          {dbStatus === 'offline' && (
            <div style={styles.dbActions}>
              <button type="button" onClick={onRetryDb} style={styles.dbActionBtn}>
                เชื่อมต่อใหม่
              </button>
              <button type="button" onClick={onInitDb} style={styles.dbActionBtn}>
                สร้างตาราง DB (Init)
              </button>
              {dbError && <div style={styles.dbErrText}>{dbError}</div>}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>ตำแหน่งผู้ใช้งาน</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={styles.select}
            >
              <option value="admin">แอดมิน (Admin)</option>
              <option value="sales">ฝ่ายขาย (Sales)</option>
              <option value="account">ฝ่ายบัญชี (Account)</option>
              <option value="warehouse">คลังสินค้า (Warehouse)</option>
            </select>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>ชื่อผู้ใช้งาน</label>
            <input
              type="text"
              placeholder="กรอกชื่อผู้ใช้งาน"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>รหัสผ่าน</label>
            <input
              type="password"
              placeholder="กรอกรหัสผ่าน"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

          <button type="submit" disabled={submitting} style={styles.button}>
            {submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f4f6f9',
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: '#ffffff',
    padding: '32px',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)',
  },
  header: { textAlign: 'center', marginBottom: '20px' },
  badge: {
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    padding: '4px 12px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: 'bold',
  },
  title: { margin: '12px 0 4px', color: '#0f172a', fontSize: '22px' },
  subtitle: { margin: '0 0 12px', color: '#64748b', fontSize: '14px' },
  dbStatusPill: {
    display: 'inline-block',
    padding: '5px 12px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '12px',
    fontWeight: '600',
  },
  dbActions: {
    marginTop: '8px',
    display: 'flex',
    gap: '6px',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  dbActionBtn: {
    backgroundColor: '#ffffff',
    color: '#0284c7',
    border: '1px solid #bae6fd',
    borderRadius: '6px',
    padding: '4px 10px',
    fontSize: '11.5px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  dbErrText: {
    width: '100%',
    fontSize: '11px',
    color: '#92400e',
    marginTop: '4px',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '14px', fontWeight: '600', color: '#334155' },
  input: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
  },
  select: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
    backgroundColor: '#fff',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '13px',
  },
  button: {
    marginTop: '8px',
    padding: '12px',
    backgroundColor: '#00b4f0',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
};
