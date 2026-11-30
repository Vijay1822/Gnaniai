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

export const FALLBACK_DEMO_BUSINESS = {
  _id: '6aef46cc9d8afd132180a54d',
  businessName: 'StockSaathi Kirana & Retail',
  ownerName: 'Ramesh Kirana',
  phone: '9876543210',
  address: 'Madhapur Main Road, Hyderabad',
  currency: 'INR',
  preferredLanguage: 'English',
  isDemo: true,
  offline: true,
};

export const OFFLINE_STARTER_PRODUCTS = [
  { _id: 'prod_1', name: 'Amul Taaza Milk 500ml', brand: 'Amul', sku: 'MILK-001', category: 'Dairy', unit: 'packet', costPrice: 26, sellingPrice: 30, currentStock: 18, minimumStock: 8, targetStock: 30, image: '/products/amul_milk.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 4).toISOString() },
  { _id: 'prod_2', name: 'India Gate Basmati Rice', brand: 'India Gate', sku: 'RICE-001', category: 'Staples', unit: 'kg', costPrice: 88, sellingPrice: 115, currentStock: 45, minimumStock: 15, targetStock: 60, image: '/products/basmati_rice.jpg', trackExpiry: false },
  { _id: 'prod_3', name: 'Aashirvaad Shudh Chakki Atta', brand: 'Aashirvaad', sku: 'ATTA-001', category: 'Staples', unit: 'kg', costPrice: 42, sellingPrice: 52, currentStock: 13, minimumStock: 15, targetStock: 40, image: '/products/atta.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 22).toISOString() },
  { _id: 'prod_4', name: 'Freedom Refined Sunflower Oil', brand: 'Freedom', sku: 'OIL-001', category: 'Grocery', unit: 'litre', costPrice: 128, sellingPrice: 155, currentStock: 6, minimumStock: 10, targetStock: 25, image: '/products/cooking_oil.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: 'prod_5', name: 'Tata Salt Vacuum Evaporated', brand: 'Tata', sku: 'SALT-001', category: 'Grocery', unit: 'packet', costPrice: 22, sellingPrice: 28, currentStock: 50, minimumStock: 15, targetStock: 60, image: '/products/tata_salt.jpg', trackExpiry: false },
  { _id: 'prod_6', name: 'Organic Tattva Toor Dal', brand: 'Organic Tattva', sku: 'DAL-001', category: 'Staples', unit: 'kg', costPrice: 140, sellingPrice: 175, currentStock: 25, minimumStock: 10, targetStock: 40, image: '/products/toor_dal.jpg', trackExpiry: false },
  { _id: 'prod_7', name: 'Dabur Ashwagandha Churna 100g', brand: 'Dabur', sku: 'ASHW-001', category: 'PersonalCare', unit: 'box', costPrice: 165, sellingPrice: 210, currentStock: 28, minimumStock: 10, targetStock: 45, image: '/products/ashwagandha.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: 'prod_8', name: 'Parle-G Gold Biscuits', brand: 'Parle', sku: 'SNK-001', category: 'Snacks', unit: 'packet', costPrice: 8, sellingPrice: 10, currentStock: 42, minimumStock: 20, targetStock: 80, image: '/products/parle_g.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: 'prod_9', name: 'Madhur Pure Refined Sugar', brand: 'Madhur', sku: 'SUGR-001', category: 'Staples', unit: 'kg', costPrice: 41, sellingPrice: 48, currentStock: 4, minimumStock: 12, targetStock: 35, image: '/products/sugar.jpg', trackExpiry: false },
  { _id: 'prod_10', name: 'Heritage Fresh Paneer Pack', brand: 'Heritage', sku: 'PANR-001', category: 'Dairy', unit: 'packet', costPrice: 75, sellingPrice: 95, currentStock: 3, minimumStock: 5, targetStock: 15, image: '/products/paneer.jpg', trackExpiry: true, expiryDate: new Date(Date.now() - 86400000 * 3).toISOString() },
  { _id: 'prod_11', name: 'Tata Tea Gold Leaf Blend', brand: 'Tata Tea', sku: 'TEA-001', category: 'Beverages', unit: 'packet', costPrice: 110, sellingPrice: 140, currentStock: 22, minimumStock: 8, targetStock: 35, image: '/products/tata_tea.jpg', trackExpiry: false },
  { _id: 'prod_12', name: 'Dettol Original Bathing Soap', brand: 'Dettol', sku: 'SOAP-001', category: 'PersonalCare', unit: 'piece', costPrice: 38, sellingPrice: 48, currentStock: 34, minimumStock: 12, targetStock: 50, image: '/products/dettol_soap.jpg', trackExpiry: false },
  { _id: 'prod_13', name: 'Clinic Plus Strong & Long Shampoo', brand: 'Clinic Plus', sku: 'SHMP-001', category: 'PersonalCare', unit: 'bottle', costPrice: 85, sellingPrice: 110, currentStock: 19, minimumStock: 8, targetStock: 30, image: '/products/shampoo.jpg', trackExpiry: false },
];

export const OFFLINE_STARTER_SUPPLIERS = [
  { _id: 'sup_1', name: 'Sri Balaji Wholesale Traders', contactPerson: 'Venkat Rao', phone: '9848011223', email: 'balaji.wholesale@gmail.com', category: 'Staples', address: 'Begum Bazaar, Hyderabad', paymentTerms: 'Net 15', leadTimeDays: 2 },
  { _id: 'sup_2', name: 'Metro Cash & Carry Hub', contactPerson: 'Rajesh Sharma', phone: '9848022334', email: 'metro.fmcg@supply.in', category: 'FMCG', address: 'Moosapet, Hyderabad', paymentTerms: 'Immediate', leadTimeDays: 1 },
  { _id: 'sup_3', name: 'Heritage Distribution Depot', contactPerson: 'K. Srinivas', phone: '9848033445', email: 'dairy.heritage@dist.in', category: 'Dairy', address: 'Uppal, Hyderabad', paymentTerms: 'Weekly', leadTimeDays: 1 },
];

export const OFFLINE_STARTER_SALES = [
  { _id: 'sale_1', invoiceNumber: 'INV-1001', customerName: 'Lakshmi Devi', totalAmount: 50, estimatedProfit: 10, paymentMethod: 'Cash', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 2).toISOString(), items: [{ productName: 'Parle-G Gold Biscuits', quantity: 5, price: 10 }] },
  { _id: 'sale_2', invoiceNumber: 'INV-1002', customerName: 'Ramesh Kumar', totalAmount: 385, estimatedProfit: 81, paymentMethod: 'UPI', status: 'completed', saleDate: new Date().toISOString(), items: [{ productName: 'India Gate Basmati Rice', quantity: 2, price: 115 }, { productName: 'Freedom Refined Sunflower Oil', quantity: 1, price: 155 }] },
  { _id: 'sale_3', invoiceNumber: 'INV-1003', customerName: 'Suresh Verma', totalAmount: 260, estimatedProfit: 50, paymentMethod: 'Credit', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 3).toISOString(), items: [{ productName: 'Aashirvaad Shudh Chakki Atta', quantity: 5, price: 52 }] },
  { _id: 'sale_4', invoiceNumber: 'INV-1004', customerName: 'Priya Sharma', totalAmount: 140, estimatedProfit: 30, paymentMethod: 'Cash', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 4).toISOString(), items: [{ productName: 'Tata Tea Gold Leaf Blend', quantity: 1, price: 140 }] },
];

export function getOfflineDemoAnalytics(period = 'This week') {
  return {
    success: true,
    offline: true,
    business: FALLBACK_DEMO_BUSINESS,
    analytics: {
      totalProducts: 13,
      totalStockQuantity: 309,
      inventoryValue: 21032,
      totalInventoryCostValue: 21032,
      totalInventorySalesValue: 26711,
      healthyStockCount: 9,
      lowStockCount: 4,
      outOfStockCount: 0,
      expiredCount: 1,
      expiringCount: 2,
      totalAlertsCount: 7,
      period,
      totalSalesRevenue: 835,
      totalRevenue: 835,
      periodRevenueTotal: 835,
      totalTransactionsCount: 4,
      totalTransactions: 4,
      totalProfitEstimate: 171,
      totalProfit: 171,
      periodProfit: 171,
      periodProfitHasCostData: true,
      averageOrderValue: 208.75,
      cashCollections: 190,
      upiCollections: 385,
      creditSalesTotal: 260,
      periodCreditSalesTotal: 260,
      allTimeCashCollections: 190,
      allTimeUpiCollections: 385,
      allTimeCreditSalesTotal: 260,
      allTimeRevenue: 835,
      allTimeTransactions: 4,
      allTimeProfit: 171,
      todaySalesCount: 1,
      todayRevenue: 385,
      todayProfit: 81,
      todayProfitHasCostData: true,
      monthRevenue: 835,
      monthSalesCount: 4,
      pendingPurchaseOrdersCount: 1,
    },
    revenueSeries: [
      { day: 'Mon', label: 'Mon', date: '2026-11-22', sales: 0, revenue: 0 },
      { day: 'Tue', label: 'Tue', date: '2026-11-23', sales: 0, revenue: 0 },
      { day: 'Wed', label: 'Wed', date: '2026-11-24', sales: 0, revenue: 0 },
      { day: 'Thu', label: 'Thu', date: '2026-11-25', sales: 140, revenue: 140 },
      { day: 'Fri', label: 'Fri', date: '2026-11-26', sales: 260, revenue: 260 },
      { day: 'Sat', label: 'Sat', date: '2026-11-27', sales: 50, revenue: 50 },
      { day: 'Sun', label: 'Sun', date: '2026-11-28', sales: 385, revenue: 385 },
    ],
    lowStockProducts: OFFLINE_STARTER_PRODUCTS.filter(p => p.currentStock <= p.minimumStock),
    expiringProducts: OFFLINE_STARTER_PRODUCTS.filter(p => p.trackExpiry),
    pendingPurchaseOrders: [
      { _id: 'po_1', orderNumber: 'PO-1001', supplierName: 'Sri Balaji Wholesale Traders', status: 'Ordered', createdAt: new Date().toISOString(), items: [{ productName: 'Aashirvaad Shudh Chakki Atta', quantity: 20, unitPrice: 42 }] }
    ],
    recentSales: OFFLINE_STARTER_SALES,
    recentTransactions: OFFLINE_STARTER_SALES,
    recentInventoryChanges: [],
  };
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
    } catch (err) {
      console.warn('Backend API connection notice (falling back to demo mode):', err.message);
      cachedBusiness = FALLBACK_DEMO_BUSINESS;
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
  try {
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
  } catch (err) {
    console.warn('Backend update notice (saved locally in demo session):', err.message);
    cachedBusiness = { ...(cachedBusiness || FALLBACK_DEMO_BUSINESS), ...updates };
    emitDataUpdated(['business', 'dashboard']);
    return cachedBusiness;
  }
}

export async function resetDemoData() {
  try {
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
  } catch (err) {
    console.warn('Backend reset notice:', err.message);
    emitDataUpdated(['all']);
    return { success: true };
  }
}

// ---------------- DASHBOARD & COPILOT ----------------

export async function getDashboardAnalytics(period = 'This week') {
  try {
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
  } catch (err) {
    console.warn('Backend dashboard analytics notice (using demo snapshot):', err.message);
    return getOfflineDemoAnalytics(period);
  }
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
  try {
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
  } catch (err) {
    console.warn('Backend products notice (using starter catalog):', err.message);
    return OFFLINE_STARTER_PRODUCTS;
  }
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
  try {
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
  } catch (err) {
    console.warn('Backend sales notice (using starter ledger):', err.message);
    return OFFLINE_STARTER_SALES;
  }
}

export async function getSalesSummary() {
  try {
    const businessId = await getActiveBusinessId();
    const response = await fetch(
      `${API_URL}/sales/summary?businessId=${encodeURIComponent(businessId)}`
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to fetch sales summary');
    }
    return result.data;
  } catch (err) {
    console.warn('Backend sales summary notice:', err.message);
    return {
      totalRevenue: 835,
      totalOrders: 4,
      cashCollections: 190,
      upiCollections: 385,
      creditTotal: 260,
    };
  }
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
  try {
    const businessId = await getActiveBusinessId();
    const params = new URLSearchParams({ businessId });
    if (search) params.append('search', search);
    const response = await fetch(`${API_URL}/suppliers?${params}`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to load suppliers');
    }
    return result.data;
  } catch (err) {
    console.warn('Backend suppliers notice (using starter suppliers):', err.message);
    return OFFLINE_STARTER_SUPPLIERS;
  }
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
  try {
    const businessId = await getActiveBusinessId();
    const params = new URLSearchParams({ businessId });
    if (status && status !== 'All') params.append('status', status);
    const response = await fetch(`${API_URL}/purchase-orders?${params}`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to load purchase orders');
    }
    return result.data;
  } catch (err) {
    console.warn('Backend PO notice:', err.message);
    return [
      {
        _id: 'po_1',
        orderNumber: 'PO-1001',
        supplierId: 'sup_1',
        supplierName: 'Sri Balaji Wholesale Traders',
        status: 'Ordered',
        totalAmount: 840,
        createdAt: new Date().toISOString(),
        items: [{ productName: 'Aashirvaad Shudh Chakki Atta', quantity: 20, unitPrice: 42, subtotal: 840 }],
      },
    ];
  }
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
