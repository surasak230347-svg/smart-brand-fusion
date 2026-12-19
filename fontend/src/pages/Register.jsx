import React, { useState } from 'react';
import { api } from '../api/client';

export default function Register({
  onSuccess,
  onSwitchToLogin,
  dbStatus = 'offline',
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('sales');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = username.trim();
    const trimmedPass = password.trim();
    const trimmedConfirm = confirmPassword.trim();

    if (!trimmedName || !trimmedPass) {
      setErrorMsg('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน');
      return;
    }
    if (trimmedPass.length < 4) {
      setErrorMsg('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (trimmedPass !== trimmedConfirm) {
      setErrorMsg('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    try {
      setSubmitting(true);
      const created = await api.register({
        username: trimmedName,
        password: trimmedPass,
        role,
      });
      onSuccess?.(created);
    } catch (err) {
      setErrorMsg(
        err.message ||
          'ไม่สามารถสมัครสมาชิกได้ กรุณาตรวจสอบการเชื่อมต่อ Backend / XAMPP MySQL'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <span style={styles.badge}>Smart Brand Fusion</span>
          <h2 style={styles.title}>สมัครสมาชิกผู้ใช้งาน</h2>
          <p style={styles.subtitle}>บริษัท เจริญทรัพย์มั่งคั่ง (จังหวัดภูเก็ต)</p>

          <div
            style={{
              ...styles.dbStatusPill,
              backgroundColor: dbStatus === 'connected' ? '#dcfce7' : '#fef2f2',
              color: dbStatus === 'connected' ? '#166534' : '#991b1b',
              borderColor: dbStatus === 'connected' ? '#86efac' : '#fecaca',
            }}
          >
            <span>
              {dbStatus === 'connected'
                ? '● เชื่อมต่อฐานข้อมูล XAMPP (smart_brand_fusion) แล้ว'
                : '○ ยังไม่เชื่อมต่อ Backend / XAMPP MySQL'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>ตำแหน่งผู้ใช้งาน</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={styles.select}
            >
              <option value="sales">ฝ่ายขาย (Sales)</option>
              <option value="account">ฝ่ายบัญชี (Account)</option>
              <option value="warehouse">คลังสินค้า (Warehouse)</option>
              <option value="admin">แอดมิน (Admin)</option>
            </select>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>ชื่อผู้ใช้งาน</label>
            <input
              type="text"
              placeholder="ตั้งชื่อผู้ใช้งาน (เช่น sales_02)"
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
              placeholder="อย่างน้อย 4 ตัวอักษร"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>ยืนยันรหัสผ่าน</label>
            <input
              type="password"
              placeholder="กรอกรหัสผ่านอีกครั้ง"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

          <button type="submit" disabled={submitting} style={styles.button}>
            {submitting ? 'กำลังบันทึกข้อมูล...' : 'สมัครสมาชิก'}
          </button>
        </form>

        <div style={styles.footerRow}>
          <span style={{ color: '#64748b', fontSize: '13.5px' }}>มีบัญชีผู้ใช้งานอยู่แล้ว?</span>
          <button type="button" onClick={onSwitchToLogin} style={styles.linkBtn}>
            กลับไปหน้าเข้าสู่ระบบ
          </button>
        </div>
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
  form: { display: 'flex', flexDirection: 'column', gap: '14px' },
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
    marginTop: '6px',
    padding: '12px',
    backgroundColor: '#00b4f0',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  footerRow: {
    marginTop: '18px',
    paddingTop: '14px',
    borderTop: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '8px',
  },
  linkBtn: {
    background: 'transparent',
    border: 'none',
    color: '#0284c7',
    fontSize: '13.5px',
    fontWeight: '700',
    cursor: 'pointer',
    padding: 0,
  },
};
