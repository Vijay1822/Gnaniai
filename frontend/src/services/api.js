const devBackendHost = 'localhost:5000';
const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/api' : `http://${devBackendHost}/api`)
).replace(/\/$/, '');

let cachedBusiness = null;
let initPromise = null;

export function clearApiAuthSession() {
  cachedBusiness = null;
  initPromise = null;
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('businessId');
  } catch (_) {}
  emitDataUpdated(['all']);
}

export function getAuthHeaders() {
  const headers = {};
  try {
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const bizId = localStorage.getItem('businessId');
    if (bizId) headers['x-business-id'] = bizId;
  } catch (_) {}
  return headers;
}

export async function registerDirect(payload) {
  const response = await fetch(`${API_URL}/auth/register-direct`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Registration failed');
  }
  if (result.token) {
    localStorage.setItem('token', result.token);
  }
  if (result.business?._id || result.business?.id) {
    const bId = result.business._id || result.business.id;
    localStorage.setItem('businessId', bId);
    cachedBusiness = result.business;
  }
  emitDataUpdated(['all']);
  return result;
}

export async function loginDirect(payload) {
  const response = await fetch(`${API_URL}/auth/login-direct`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Login failed');
  }
  if (result.token) {
    localStorage.setItem('token', result.token);
  }
  if (result.business?._id || result.business?.id) {
    const bId = result.business._id || result.business.id;
    localStorage.setItem('businessId', bId);
    cachedBusiness = result.business;
  }
  emitDataUpdated(['all']);
  return result;
}

export async function syncUserWithBackend(userData) {
  const response = await fetch(`${API_URL}/auth/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to sync user session');
  }
  if (result.token) {
    localStorage.setItem('token', result.token);
  }
  if (result.business?._id || result.business?.id) {
    const bId = result.business._id || result.business.id;
    localStorage.setItem('businessId', bId);
    cachedBusiness = result.business;
  }
  emitDataUpdated(['all']);
  return result;
}

export async function loginAsDemoUser() {
  const response = await fetch(`${API_URL}/auth/demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to start demo session');
  }
  if (result.token) {
    localStorage.setItem('token', result.token);
  }
  if (result.business?._id || result.business?.id) {
    const bId = result.business._id || result.business.id;
    localStorage.setItem('businessId', bId);
    cachedBusiness = result.business;
  }
  emitDataUpdated(['all']);
  return result;
}

export async function getCurrentUser() {
  const headers = getAuthHeaders();
  if (!headers['Authorization']) return null;
  try {
    const response = await fetch(`${API_URL}/auth/me`, { headers });
    const result = await response.json();
    if (!response.ok || !result.success) return null;
    return result;
  } catch {
    return null;
  }
}

export function emitDataUpdated(entities = ['all']) {
  window.dispatchEvent(new Event('inventory-updated'));
  window.dispatchEvent(
    new CustomEvent('stocksaathi-data-updated', { detail: { entities } })
  );
}

/**
 * Ensures the browser has a validated Business ID backed by MongoDB.
 * Works across incognito windows, cleared localStorage, and fresh devices.
 */
export async function ensureBusinessInitialized() {
  if (cachedBusiness?._id && localStorage.getItem('businessId') === cachedBusiness._id) {
    return cachedBusiness;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      let storedId = null;
      try {
        storedId = localStorage.getItem('businessId');
      } catch {
        storedId = null;
      }

      const query = storedId
        ? `?businessId=${encodeURIComponent(storedId)}`
        : '';

      const response = await fetch(`${API_URL}/businesses/demo${query}`);
      const result = await response.json();

      if (!response.ok || !result.success || !result.data?._id) {
        throw new Error(
          result.message || 'Unable to initialize demo business.'
        );
      }

      cachedBusiness = result.data;
      try {
        localStorage.setItem('businessId', result.data._id);
      } catch (e) {
        console.warn('localStorage unavailable:', e);
      }
      return cachedBusiness;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function getActiveBusinessId() {
  const biz = await ensureBusinessInitialized();
  return biz._id;
}

export async function getBusinessDetails() {
  return ensureBusinessInitialized();
}

export async function updateBusinessSettings(updates) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/businesses/${businessId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to update store settings');
  }
  cachedBusiness = result.data;
  emitDataUpdated(['business', 'dashboard']);
  return result.data;
}

export async function resetDemoData() {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/businesses/${businessId}/reset-demo`, {
    method: 'POST',
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to reset demo data');
  }
  emitDataUpdated(['all']);
  return result;
}

// ---------------- DASHBOARD & COPILOT ----------------

export async function getDashboardAnalytics(period = 'This week') {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/dashboard/analytics?businessId=${encodeURIComponent(
      businessId
    )}&period=${encodeURIComponent(period)}`,
    {
      headers: { 'x-business-id': businessId },
    }
  );
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load dashboard analytics');
  }
  return result;
}

export async function askBusinessCopilot(message) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/copilot/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-business-id': businessId,
    },
    body: JSON.stringify({ message, businessId }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to get AI response');
  }
  return result;
}

// ---------------- PRODUCTS & INVENTORY ----------------

export async function getProducts(includeArchived = false) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/products?businessId=${encodeURIComponent(
      businessId
    )}&includeArchived=${includeArchived}`
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to fetch products');
  }
  return result.data;
}

export async function addProduct(productData) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId,
      ...productData,
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to add product');
  }
  emitDataUpdated(['products', 'dashboard', 'transactions']);
  return result.data;
}

export const createProduct = addProduct;

export async function importProductsCsv(productsList) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/products/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, products: productsList }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to import products');
  }
  emitDataUpdated(['products', 'dashboard', 'transactions']);
  return result;
}

export async function updateProduct(productId, productData) {
  const response = await fetch(`${API_URL}/products/${productId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(productData),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to update product');
  }
  emitDataUpdated(['products', 'dashboard', 'transactions']);
  return result.data;
}

export async function deleteProduct(productId, permanent = false) {
  const response = await fetch(
    `${API_URL}/products/${productId}?permanent=${permanent}`,
    { method: 'DELETE' }
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to delete product');
  }
  emitDataUpdated(['products', 'dashboard']);
  return result;
}

export async function performStockOperation(productId, payload) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/products/${productId}/stock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId,
      ...payload,
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to update stock');
  }
  emitDataUpdated(['products', 'dashboard', 'transactions']);
  return result;
}

export async function getInventoryTransactions(filters = {}) {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (filters.productId) params.append('productId', filters.productId);
  if (filters.operationType && filters.operationType !== 'All') {
    params.append('operationType', filters.operationType);
  }
  if (filters.limit) params.append('limit', String(filters.limit));

  const response = await fetch(`${API_URL}/products/transactions?${params}`);
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load stock transactions');
  }
  return result.data;
}

export async function undoInventoryTransaction(transactionId = null, reason = '') {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/products/transactions/undo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, transactionId, reason }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Unable to undo transaction');
  }
  emitDataUpdated(['products', 'dashboard', 'transactions']);
  return result;
}

export async function getInventoryAlerts() {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/products/alerts?businessId=${encodeURIComponent(businessId)}`
  );
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load inventory alerts');
  }
  return result.data;
}

// ---------------- SALES & BILLING ----------------

export async function createSale(saleData) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/sales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId,
      ...saleData,
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to complete sale');
  }
  emitDataUpdated(['products', 'sales', 'dashboard', 'transactions']);
  return data;
}

export async function getSales(filters = {}) {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (filters.paymentMethod && filters.paymentMethod !== 'All') {
    params.append('paymentMethod', filters.paymentMethod);
  }
  if (filters.status && filters.status !== 'All') {
    params.append('status', filters.status);
  }
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);

  const response = await fetch(`${API_URL}/sales?${params.toString()}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch sales');
  }
  return data;
}

export async function getSalesSummary() {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/sales/summary?businessId=${encodeURIComponent(businessId)}`
  );
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to fetch sales summary');
  }
  return result.data;
}

export async function returnOrCancelSale(saleId, status = 'returned', reason = '') {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/sales/${saleId}/return`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, status, reason }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to process return');
  }
  emitDataUpdated(['products', 'sales', 'dashboard', 'transactions']);
  return result;
}

export async function getSalesReportCsvUrl(filters = {}) {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  return `${API_URL}/sales/report/csv?${params.toString()}`;
}

// ---------------- SUPPLIERS & PROCUREMENT ----------------

export async function getSuppliers(search = '') {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (search) params.append('search', search);
  const response = await fetch(`${API_URL}/suppliers?${params}`);
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load suppliers');
  }
  return result.data;
}

export async function addSupplier(data) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/suppliers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, ...data }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to add supplier');
  }
  emitDataUpdated(['suppliers']);
  return result.data;
}

export async function updateSupplier(id, data) {
  const response = await fetch(`${API_URL}/suppliers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to update supplier');
  }
  emitDataUpdated(['suppliers']);
  return result.data;
}

export async function deleteSupplier(id) {
  const response = await fetch(`${API_URL}/suppliers/${id}`, {
    method: 'DELETE',
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to archive supplier');
  }
  emitDataUpdated(['suppliers']);
  return result;
}

export async function getSupplierHistory(supplierId) {
  const response = await fetch(`${API_URL}/suppliers/${supplierId}/history`);
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load supplier history');
  }
  return result.data;
}

export async function getPurchaseOrders(status = 'All') {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (status && status !== 'All') params.append('status', status);
  const response = await fetch(`${API_URL}/purchase-orders?${params}`);
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load purchase orders');
  }
  return result.data;
}

export async function getProcurementIntelligence() {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/purchase-orders/intelligence?businessId=${encodeURIComponent(
      businessId
    )}`
  );
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load reorder suggestions');
  }
  return result.data;
}

export async function createPurchaseOrder(data) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/purchase-orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, ...data }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to create purchase order');
  }
  emitDataUpdated(['purchase_orders', 'dashboard']);
  return result.data;
}

export async function confirmPurchaseOrder(poId) {
  const response = await fetch(`${API_URL}/purchase-orders/${poId}/confirm`, {
    method: 'PATCH',
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to confirm purchase order');
  }
  emitDataUpdated(['purchase_orders', 'dashboard']);
  return result.data;
}

export async function receivePurchaseOrder(poId, items = null, notes = '') {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/purchase-orders/${poId}/receive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, items, notes }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to receive purchase order');
  }
  emitDataUpdated(['purchase_orders', 'products', 'dashboard', 'transactions']);
  return result;
}

export async function cancelPurchaseOrder(poId, reason = '') {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/purchase-orders/${poId}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, reason }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to cancel purchase order');
  }
  emitDataUpdated(['purchase_orders', 'dashboard']);
  return result.data;
}

// ---------------- DETECTIVE & VOICE ----------------

export async function getBusinessDetective() {
  const businessId = await getActiveBusinessId();
  const response = await fetch(
    `${API_URL}/detective?businessId=${encodeURIComponent(businessId)}`
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Business analysis failed');
  }
  return data;
}

export async function sendVoiceSTT(formData) {
  const response = await fetch(`${API_URL}/voice/stt`, {
    method: 'POST',
    body: formData,
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    if (result?.configured === false || response.status === 503) {
      return { configured: false, transcript: '', message: result.message };
    }
    throw new Error(result.message || 'Speech recognition failed');
  }
  return result.data;
}

export async function sendVoiceQuery(payload) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/voice-assistant/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, ...payload }),
  });
  const result = await response.json();
  if (!response.ok && !result.answer) {
    throw new Error(result.message || 'Voice AI processing failed');
  }
  if (result.mutatedEntities?.length) {
    emitDataUpdated(result.mutatedEntities);
  }
  return result;
}

export async function confirmVoiceAction(payload) {
  const businessId = await getActiveBusinessId();
  const response = await fetch(`${API_URL}/voice-assistant/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId, ...payload }),
  });
  const result = await response.json();
  if (!response.ok && !result.answer) {
    throw new Error(result.message || 'Failed to confirm voice action');
  }
  if (result.mutatedEntities?.length) {
    emitDataUpdated(result.mutatedEntities);
  }
  return result;
}

export async function sendVoiceTTS(text, language = 'en-IN', voice = 'Shivani') {
  try {
    const response = await fetch(`${API_URL}/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language, voice }),
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      return { configured: false, audio: null, message: result.message };
    }
    return result;
  } catch (err) {
    return { configured: false, audio: null, message: err.message };
  }
}

export { API_URL };
