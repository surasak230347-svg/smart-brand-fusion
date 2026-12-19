const PRIMARY_BASE_URL = '/api';
const DIRECT_BASE_URL = 'http://127.0.0.1:5000/api';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    const parseErr = new Error(`Invalid JSON response (${res.status})`);
    parseErr.status = res.status;
    parseErr.isNonJson = true;
    throw parseErr;
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function request(path, options = {}) {
  try {
    return await fetchJson(`${PRIMARY_BASE_URL}${path}`, options);
  } catch (err) {
    // Fallback to direct Flask URL when Vite /api proxy is unavailable (e.g., preview/static)
    if (err.isNonJson || err.status === 404 || err.status === 502 || err.status === 503) {
      return fetchJson(`${DIRECT_BASE_URL}${path}`, options);
    }
    throw err;
  }
}

export const api = {
  health: () => request('/health'),
  initDb: () => request('/init-db', { method: 'POST' }),
  bootstrap: () => request('/bootstrap'),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  // Products & Categories
  createProduct: (payload) =>
    request('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  restockProduct: (id, qty) =>
    request(`/products/${id}/restock`, {
      method: 'POST',
      body: JSON.stringify({ qty }),
    }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  createCategory: (name) =>
    request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  deleteCategory: (name, fallback = 'ทั่วไป') =>
    request(`/categories/${encodeURIComponent(name)}?fallback=${encodeURIComponent(fallback)}`, {
      method: 'DELETE',
    }),
  renameCategory: (oldName, newName) =>
    request('/categories/rename', {
      method: 'POST',
      body: JSON.stringify({ oldName, newName }),
    }),

  // Customers
  createCustomer: (payload) =>
    request('/customers', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: (id, payload) =>
    request(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),

  // Quotations & Sales Orders
  createQuotation: (payload) =>
    request('/quotations', { method: 'POST', body: JSON.stringify(payload) }),
  createSalesOrder: (payload) =>
    request('/sales-orders', { method: 'POST', body: JSON.stringify(payload) }),
  paySalesOrder: (orderId, amount) =>
    request(`/sales-orders/${orderId}/pay`, {
      method: 'POST',
      body: JSON.stringify(amount !== undefined ? { amount } : {}),
    }),
  deleteSalesOrder: (orderId) =>
    request(`/sales-orders/${orderId}`, { method: 'DELETE' }),

  // Purchase Orders & Goods Receipts
  createPurchaseOrder: (payload) =>
    request('/purchase-orders', { method: 'POST', body: JSON.stringify(payload) }),
  receivePurchaseOrder: (poNo, payload) =>
    request(`/purchase-orders/${poNo}/receive`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePurchaseOrder: (poNo) =>
    request(`/purchase-orders/${poNo}`, { method: 'DELETE' }),

  // Users & Logs & Restock Requests
  createUser: (payload) =>
    request('/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) =>
    request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  createRestockRequest: (payload) =>
    request('/restock-requests', { method: 'POST', body: JSON.stringify(payload) }),
  deleteRestockRequest: (reqId) =>
    request(`/restock-requests/${reqId}`, { method: 'DELETE' }),
  createLog: (payload) =>
    request('/logs', { method: 'POST', body: JSON.stringify(payload) }),
};
