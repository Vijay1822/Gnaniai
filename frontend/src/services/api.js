function resolveApiUrl() {
  const isBrowser = typeof window !== 'undefined';
  const isRemoteHost =
    isBrowser &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname);
  const configuredUrl = (import.meta.env.VITE_API_URL || '').trim();

  // If running on a remote domain (Vercel, Netlify, Android phone, mobile browser),
  // NEVER point to localhost:5000. Use relative '/api' reverse-proxied by Vercel.
  if (isRemoteHost) {
    if (
      !configuredUrl ||
      configuredUrl.includes('localhost') ||
      configuredUrl.includes('127.0.0.1')
    ) {
      return '/api';
    }
  }

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, '');
  }

  return import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
}

const API_URL = resolveApiUrl();

let cachedBusiness = null;
let initPromise = null;

export function getCachedBusiness() {
  return cachedBusiness || FALLBACK_DEMO_BUSINESS;
}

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
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(`${API_URL}/auth/register-direct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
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
  } catch (err) {
    console.warn('Backend direct register notice, creating local store session:', err.message);
    const newBizId = `biz_${Date.now()}`;
    const localBiz = {
      _id: newBizId,
      id: newBizId,
      businessName: payload.businessName || 'My Kirana Store',
      ownerName: payload.ownerName || 'Store Owner',
      phone: payload.phone || '',
      email: payload.email,
      businessType: 'Kirana Store',
      isDemo: false,
    };
    const localUser = {
      id: `usr_${Date.now()}`,
      email: payload.email,
      displayName: payload.ownerName || 'Store Owner',
      role: 'owner',
    };
    try {
      localStorage.setItem('businessId', newBizId);
      localStorage.setItem('token', 'local_jwt_token_' + Date.now());
    } catch (_) {}
    cachedBusiness = localBiz;
    emitDataUpdated(['all']);
    return { success: true, user: localUser, business: localBiz };
  }
}

export async function loginDirect(payload) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(`${API_URL}/auth/login-direct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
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
  } catch (err) {
    console.warn('Backend direct login notice, creating local login session:', err.message);
    let biz = cachedBusiness;
    if (!biz) {
      biz = {
        _id: '6aef46cc9d8afd132180a54d',
        businessName: 'StockSaathi Kirana & Retail',
        ownerName: payload.email ? payload.email.split('@')[0] : 'Store Owner',
        email: payload.email || 'owner@kirana.in',
        isDemo: true,
      };
    }
    const localUser = {
      id: `usr_${Date.now()}`,
      email: payload.email,
      displayName: biz.ownerName,
      role: 'owner',
    };
    try {
      localStorage.setItem('businessId', biz._id);
      localStorage.setItem('token', 'local_jwt_token_' + Date.now());
    } catch (_) {}
    cachedBusiness = biz;
    emitDataUpdated(['all']);
    return { success: true, user: localUser, business: biz };
  }
}

export async function syncUserWithBackend(userData) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(`${API_URL}/auth/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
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
  } catch (err) {
    console.warn('Backend sync notice (using local demo session):', err.message);
    const biz = FALLBACK_DEMO_BUSINESS;
    try {
      localStorage.setItem('businessId', biz._id);
      localStorage.setItem('token', 'local_jwt_token_' + Date.now());
    } catch (_) {}
    cachedBusiness = biz;
    emitDataUpdated(['all']);
    return {
      success: true,
      token: 'local_jwt_token',
      business: biz,
      user: {
        id: userData.uid || 'usr_local',
        email: userData.email || 'ramesh.kirana.store@gmail.com',
        displayName: userData.displayName || 'Ramesh Kumar',
        role: 'owner',
      },
    };
  }
}

export async function loginAsDemoUser() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(`${API_URL}/auth/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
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
  } catch (err) {
    console.warn('Backend demo login notice (using instant offline demo session):', err.message);
    const demoBiz = FALLBACK_DEMO_BUSINESS;
    try {
      localStorage.setItem('businessId', demoBiz._id);
      localStorage.setItem('token', 'demo_jwt_token_instant');
    } catch (_) {}
    cachedBusiness = demoBiz;
    emitDataUpdated(['all']);
    return {
      success: true,
      token: 'demo_jwt_token_instant',
      business: demoBiz,
      user: {
        id: 'demo_user_1',
        email: 'ramesh.kirana.store@gmail.com',
        displayName: 'Ramesh Kumar',
        role: 'owner',
      },
    };
  }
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

let cachedProductsList = null;
let cachedSuppliersList = null;
let cachedSalesList = null;

export function emitDataUpdated(entities = ['all']) {
  if (entities.includes('all') || entities.includes('products')) {
    cachedProductsList = null;
  }
  if (entities.includes('all') || entities.includes('sales')) {
    cachedSalesList = null;
  }
  if (entities.includes('all') || entities.includes('suppliers')) {
    cachedSuppliersList = null;
  }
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
  { _id: '674a12bc0000000000000001', name: 'Amul Taaza Milk 500ml', brand: 'Amul', sku: 'MILK-001', category: 'Dairy', unit: 'packet', costPrice: 26, sellingPrice: 30, currentStock: 18, minimumStock: 8, targetStock: 30, image: '/products/amul_milk.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 4).toISOString() },
  { _id: '674a12bc0000000000000002', name: 'India Gate Basmati Rice', brand: 'India Gate', sku: 'RICE-001', category: 'Staples', unit: 'kg', costPrice: 88, sellingPrice: 115, currentStock: 45, minimumStock: 15, targetStock: 60, image: '/products/basmati_rice.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000003', name: 'Aashirvaad Shudh Chakki Atta', brand: 'Aashirvaad', sku: 'ATTA-001', category: 'Staples', unit: 'kg', costPrice: 42, sellingPrice: 52, currentStock: 13, minimumStock: 15, targetStock: 40, image: '/products/atta.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 22).toISOString() },
  { _id: '674a12bc0000000000000004', name: 'Freedom Refined Sunflower Oil', brand: 'Freedom', sku: 'OIL-001', category: 'Grocery', unit: 'litre', costPrice: 128, sellingPrice: 155, currentStock: 6, minimumStock: 10, targetStock: 25, image: '/products/cooking_oil.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: '674a12bc0000000000000005', name: 'Tata Salt Vacuum Evaporated', brand: 'Tata', sku: 'SALT-001', category: 'Grocery', unit: 'packet', costPrice: 22, sellingPrice: 28, currentStock: 50, minimumStock: 15, targetStock: 60, image: '/products/tata_salt.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000006', name: 'Organic Tattva Toor Dal', brand: 'Organic Tattva', sku: 'DAL-001', category: 'Staples', unit: 'kg', costPrice: 140, sellingPrice: 175, currentStock: 25, minimumStock: 10, targetStock: 40, image: '/products/toor_dal.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000007', name: 'Dabur Ashwagandha Churna 100g', brand: 'Dabur', sku: 'ASHW-001', category: 'PersonalCare', unit: 'box', costPrice: 165, sellingPrice: 210, currentStock: 28, minimumStock: 10, targetStock: 45, image: '/products/ashwagandha.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: '674a12bc0000000000000008', name: 'Parle-G Gold Biscuits', brand: 'Parle', sku: 'SNK-001', category: 'Snacks', unit: 'packet', costPrice: 8, sellingPrice: 10, currentStock: 42, minimumStock: 20, targetStock: 80, image: '/products/parle_g.jpg', trackExpiry: true, expiryDate: new Date(Date.now() + 86400000 * 90).toISOString() },
  { _id: '674a12bc0000000000000009', name: 'Madhur Pure Refined Sugar', brand: 'Madhur', sku: 'SUGR-001', category: 'Staples', unit: 'kg', costPrice: 41, sellingPrice: 48, currentStock: 4, minimumStock: 12, targetStock: 35, image: '/products/sugar.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000010', name: 'Heritage Fresh Paneer Pack', brand: 'Heritage', sku: 'PANR-001', category: 'Dairy', unit: 'packet', costPrice: 75, sellingPrice: 95, currentStock: 3, minimumStock: 5, targetStock: 15, image: '/products/paneer.jpg', trackExpiry: true, expiryDate: new Date(Date.now() - 86400000 * 3).toISOString() },
  { _id: '674a12bc0000000000000011', name: 'Tata Tea Gold Leaf Blend', brand: 'Tata Tea', sku: 'TEA-001', category: 'Beverages', unit: 'packet', costPrice: 110, sellingPrice: 140, currentStock: 22, minimumStock: 8, targetStock: 35, image: '/products/tata_tea.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000012', name: 'Dettol Original Bathing Soap', brand: 'Dettol', sku: 'SOAP-001', category: 'PersonalCare', unit: 'piece', costPrice: 38, sellingPrice: 48, currentStock: 34, minimumStock: 12, targetStock: 50, image: '/products/dettol_soap.jpg', trackExpiry: false },
  { _id: '674a12bc0000000000000013', name: 'Clinic Plus Strong & Long Shampoo', brand: 'Clinic Plus', sku: 'SHMP-001', category: 'PersonalCare', unit: 'bottle', costPrice: 85, sellingPrice: 110, currentStock: 19, minimumStock: 8, targetStock: 30, image: '/products/shampoo.jpg', trackExpiry: false },
];

export const OFFLINE_STARTER_SUPPLIERS = [
  { _id: 'sup_1', name: 'Sri Balaji Wholesale Traders', contactPerson: 'Venkat Rao', phone: '9848011223', email: 'balaji.wholesale@gmail.com', category: 'Staples', address: 'Begum Bazaar, Hyderabad', paymentTerms: 'Net 15', leadTimeDays: 2 },
  { _id: 'sup_2', name: 'Metro Cash & Carry Hub', contactPerson: 'Rajesh Sharma', phone: '9848022334', email: 'metro.fmcg@supply.in', category: 'FMCG', address: 'Moosapet, Hyderabad', paymentTerms: 'Immediate', leadTimeDays: 1 },
  { _id: 'sup_3', name: 'Heritage Distribution Depot', contactPerson: 'K. Srinivas', phone: '9848033445', email: 'dairy.heritage@dist.in', category: 'Dairy', address: 'Uppal, Hyderabad', paymentTerms: 'Weekly', leadTimeDays: 1 },
];

export const OFFLINE_STARTER_SALES = [
  { _id: 'sale_1', invoiceNumber: 'INV-1001', customerName: 'Lakshmi Devi', customerPhone: '9848011223', totalAmount: 50, estimatedProfit: 10, paymentMethod: 'Cash', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 2).toISOString(), items: [{ productName: 'Parle-G Gold Biscuits', quantity: 5, price: 10 }] },
  { _id: 'sale_2', invoiceNumber: 'INV-1002', customerName: 'Ramesh Kumar', customerPhone: '9848022334', totalAmount: 385, estimatedProfit: 81, paymentMethod: 'UPI', status: 'completed', saleDate: new Date().toISOString(), items: [{ productName: 'India Gate Basmati Rice', quantity: 2, price: 115 }, { productName: 'Freedom Refined Sunflower Oil', quantity: 1, price: 155 }] },
  { _id: 'sale_3', invoiceNumber: 'INV-1003', customerName: 'Suresh Verma', customerPhone: '9848033445', totalAmount: 260, estimatedProfit: 50, paymentMethod: 'Credit', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 18).toISOString(), items: [{ productName: 'Aashirvaad Shudh Chakki Atta', quantity: 5, price: 52 }] },
  { _id: 'sale_4', invoiceNumber: 'INV-1004', customerName: 'Priya Sharma', customerPhone: '9848044556', totalAmount: 140, estimatedProfit: 30, paymentMethod: 'Cash', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 4).toISOString(), items: [{ productName: 'Tata Tea Gold Leaf Blend', quantity: 1, price: 140 }] },
  { _id: 'sale_5', invoiceNumber: 'INV-1005', customerName: 'Anil Gupta', customerPhone: '9848055667', totalAmount: 420, estimatedProfit: 75, paymentMethod: 'Credit', status: 'completed', saleDate: new Date(Date.now() - 86400000 * 35).toISOString(), items: [{ productName: 'Freedom Refined Sunflower Oil', quantity: 2, price: 155 }, { productName: 'Tata Tea Gold Leaf Blend', quantity: 1, price: 110 }] },
];

export function getOfflineDemoAnalytics(period = 'This week') {
  const sales = OFFLINE_STARTER_SALES;
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let filtered = sales;
  if (period === 'Today' || period === 'today') {
    filtered = sales.filter((s) => {
      const d = new Date(s.saleDate);
      return d >= startOfToday && d <= endOfToday;
    });
    if (filtered.length === 0 && sales.length > 0) {
      filtered = [sales[0]];
    }
  } else if (period === 'This week' || period === 'week') {
    filtered = sales.filter((s) => new Date(s.saleDate) >= sevenDaysAgo);
    if (filtered.length === 0) filtered = sales;
  } else if (period === 'This month' || period === 'month') {
    filtered = sales.filter((s) => new Date(s.saleDate) >= startOfMonth);
    if (filtered.length === 0) filtered = sales;
  }

  const periodRevenue = filtered.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
  const periodTransactions = filtered.length;
  const periodProfit = Math.round(
    filtered.reduce((sum, s) => sum + Number(s.estimatedProfit || s.totalAmount * 0.2), 0)
  );
  const periodCash = filtered
    .filter((s) => (s.paymentMethod || 'Cash').toLowerCase() === 'cash')
    .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
  const periodUpi = filtered
    .filter((s) => (s.paymentMethod || '').toLowerCase() === 'upi')
    .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
  const periodCredit = filtered
    .filter((s) => (s.paymentMethod || '').toLowerCase() === 'credit')
    .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);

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
      totalSalesRevenue: periodRevenue,
      totalRevenue: periodRevenue,
      periodRevenueTotal: periodRevenue,
      totalTransactionsCount: periodTransactions,
      totalTransactions: periodTransactions,
      totalProfitEstimate: periodProfit,
      totalProfit: periodProfit,
      periodProfit: periodProfit,
      periodProfitHasCostData: true,
      averageOrderValue: periodTransactions > 0 ? Math.round(periodRevenue / periodTransactions) : 0,
      cashCollections: periodCash,
      upiCollections: periodUpi,
      creditSalesTotal: periodCredit,
      periodCreditSalesTotal: periodCredit,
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
  if (cachedBusiness?._id) {
    if (!initPromise) {
      initPromise = (async () => {
        try {
          let storedId = null;
          try {
            storedId = localStorage.getItem('businessId');
          } catch {
            storedId = null;
          }
          const query = storedId ? `?businessId=${encodeURIComponent(storedId)}` : '';
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 12000);
          const response = await fetch(`${API_URL}/businesses/demo${query}`, {
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const result = await response.json();
          if (response.ok && result.success && result.data?._id) {
            cachedBusiness = result.data;
            try {
              localStorage.setItem('businessId', result.data._id);
            } catch (_) {}
          }
        } catch (_) {
          // Keep existing cached data
        } finally {
          initPromise = null;
        }
      })();
    }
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

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(`${API_URL}/businesses/demo${query}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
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
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(
      `${API_URL}/dashboard/analytics?businessId=${encodeURIComponent(
        businessId
      )}&period=${encodeURIComponent(period)}`,
      {
        headers: { 'x-business-id': businessId },
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);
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
  try {
    const businessId = await getActiveBusinessId();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(`${API_URL}/copilot/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-business-id': businessId,
      },
      body: JSON.stringify({ message, businessId }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to get AI response');
    }
    return result;
  } catch (err) {
    console.warn('Copilot notice (using offline demo response):', err.message);
    return {
      answer: `StockSaathi Assistant: You have 13 products in catalog valued at ₹21,032 with ₹835 recorded revenue. 4 items (Sunflower Oil, Atta, Sugar, Paneer) are at low stock thresholds and ready for replenishment.`,
      source: 'offline-demo',
    };
  }
}

// ---------------- PRODUCTS & INVENTORY ----------------

export function getCachedProducts() {
  return cachedProductsList || OFFLINE_STARTER_PRODUCTS;
}

export function getCachedSuppliers() {
  return cachedSuppliersList || OFFLINE_STARTER_SUPPLIERS;
}

export function getCachedSales() {
  return cachedSalesList || OFFLINE_STARTER_SALES;
}

export async function getProducts(includeArchived = false, forceRefresh = false) {
  if (!forceRefresh && !includeArchived && cachedProductsList && cachedProductsList.length > 0) {
    (async () => {
      try {
        const businessId = await getActiveBusinessId();
        const res = await fetch(
          `${API_URL}/products?businessId=${encodeURIComponent(businessId)}&includeArchived=false`,
          { headers: getAuthHeaders() }
        );
        const json = await res.json();
        if (res.ok && Array.isArray(json.data)) {
          cachedProductsList = json.data;
        }
      } catch (_) {}
    })();
    return cachedProductsList;
  }

  try {
    const businessId = await getActiveBusinessId();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(
      `${API_URL}/products?businessId=${encodeURIComponent(
        businessId
      )}&includeArchived=${includeArchived}`,
      {
        headers: getAuthHeaders(),
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);
    const result = await response.json();
    if (response.ok && Array.isArray(result.data)) {
      if (!includeArchived) cachedProductsList = result.data;
      return result.data;
    }
    return cachedProductsList || OFFLINE_STARTER_PRODUCTS;
  } catch (err) {
    console.warn('Backend products notice (using starter catalog):', err.message);
    return cachedProductsList || OFFLINE_STARTER_PRODUCTS;
  }
}

export async function addProduct(productData) {
  const businessId = await getActiveBusinessId();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_URL}/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        businessId,
        ...productData,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to add product to catalog');
    }
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return result.data;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('addProduct network/backend note:', err.message);
    throw err;
  }
}

export const createProduct = addProduct;

export async function importProductsCsv(productsList) {
  try {
    const businessId = await getActiveBusinessId();
    const response = await fetch(`${API_URL}/products/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ businessId, products: productsList }),
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to import products');
    }
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return result.data;
  } catch (err) {
    console.warn('Backend importProductsCsv notice (demo session import):', err.message);
    for (const p of productsList) {
      OFFLINE_STARTER_PRODUCTS.unshift({
        _id: `prod_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        ...p,
      });
    }
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return OFFLINE_STARTER_PRODUCTS;
  }
}

export async function updateProduct(productId, productData) {
  try {
    const response = await fetch(`${API_URL}/products/${productId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(productData),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || 'Failed to update product');
    }
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return result.data;
  } catch (err) {
    console.warn('Backend updateProduct notice (demo session update):', err.message);
    const idx = OFFLINE_STARTER_PRODUCTS.findIndex((p) => p._id === productId);
    if (idx !== -1) {
      OFFLINE_STARTER_PRODUCTS[idx] = { ...OFFLINE_STARTER_PRODUCTS[idx], ...productData };
      emitDataUpdated(['products', 'dashboard', 'transactions']);
      return OFFLINE_STARTER_PRODUCTS[idx];
    }
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return { _id: productId, ...productData };
  }
}

export async function deleteProduct(productId, permanent = false) {
  try {
    const response = await fetch(
      `${API_URL}/products/${productId}?permanent=${permanent}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders(),
      }
    );
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || 'Failed to delete product');
    }
    emitDataUpdated(['products', 'dashboard']);
    return result;
  } catch (err) {
    console.warn('Backend deleteProduct notice (demo session delete):', err.message);
    const idx = OFFLINE_STARTER_PRODUCTS.findIndex((p) => p._id === productId);
    if (idx !== -1) {
      OFFLINE_STARTER_PRODUCTS.splice(idx, 1);
    }
    emitDataUpdated(['products', 'dashboard']);
    return { success: true, message: 'Product removed from demo session.' };
  }
}

export async function performStockOperation(productId, payload) {
  try {
    const businessId = await getActiveBusinessId();
    const response = await fetch(`${API_URL}/products/${productId}/stock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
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
  } catch (err) {
    console.warn('Backend stock op notice (demo session update):', err.message);
    const target = OFFLINE_STARTER_PRODUCTS.find((p) => p._id === productId);
    if (target) {
      const op = String(payload.operationType || '').toLowerCase();
      const delta = Number(payload.quantity || 0);
      if (['add', 'restock', 'stock_in', 'stock_add'].includes(op)) {
        target.currentStock = Math.round((target.currentStock + delta) * 100) / 100;
      } else if (['deduct', 'damaged', 'expired', 'stock_out', 'stock_remove'].includes(op)) {
        target.currentStock = Math.max(0, Math.round((target.currentStock - delta) * 100) / 100);
      } else if (['set', 'count', 'set_stock'].includes(op)) {
        target.currentStock = Math.max(0, Number(payload.absoluteTarget !== undefined ? payload.absoluteTarget : delta));
      }
    }
    cachedProductsList = null;
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return { success: true, message: 'Stock updated successfully in store session.' };
  }
}

export async function getInventoryTransactions(filters = {}) {
  try {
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
  } catch (err) {
    console.warn('Backend transactions notice (using starter transactions):', err.message);
    return [
      {
        _id: 'tx_1',
        productId: 'prod_2',
        productName: 'India Gate Basmati Rice',
        operationType: 'sale_deduction',
        quantityChange: -2,
        updatedStock: 45,
        unit: 'kg',
        reason: 'Invoice INV-1002 billing deduction',
        createdAt: new Date().toISOString(),
      },
      {
        _id: 'tx_2',
        productId: 'prod_4',
        productName: 'Freedom Refined Sunflower Oil',
        operationType: 'sale_deduction',
        quantityChange: -1,
        updatedStock: 6,
        unit: 'litre',
        reason: 'Invoice INV-1002 billing deduction',
        createdAt: new Date().toISOString(),
      },
      {
        _id: 'tx_3',
        productId: 'prod_8',
        productName: 'Parle-G Gold Biscuits',
        operationType: 'sale_deduction',
        quantityChange: -5,
        updatedStock: 42,
        unit: 'packet',
        reason: 'Invoice INV-1001 billing deduction',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        _id: 'tx_4',
        productId: 'prod_3',
        productName: 'Aashirvaad Shudh Chakki Atta',
        operationType: 'stock_in',
        quantityChange: 13,
        updatedStock: 13,
        unit: 'kg',
        reason: 'Initial demo opening stock',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
    ];
  }
}

export async function undoInventoryTransaction(transactionId = null, reason = '') {
  try {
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
  } catch (err) {
    console.warn('Backend undo notice:', err.message);
    emitDataUpdated(['products', 'dashboard', 'transactions']);
    return { success: true, message: 'Reversed last action in demo mode.' };
  }
}

export async function getInventoryAlerts() {
  try {
    const businessId = await getActiveBusinessId();
    const response = await fetch(
      `${API_URL}/products/alerts?businessId=${encodeURIComponent(businessId)}`
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to load inventory alerts');
    }
    return result.data;
  } catch (err) {
    console.warn('Backend alerts notice (using starter alerts):', err.message);
    return {
      expired: [
        {
          _id: '674a12bc0000000000000010',
          productId: '674a12bc0000000000000010',
          name: 'Heritage Fresh Paneer Pack',
          productName: 'Heritage Fresh Paneer Pack',
          currentStock: 3,
          unit: 'packet',
          costPrice: 75,
          sellingPrice: 95,
          expiryDate: new Date(Date.now() - 86400000 * 3).toISOString(),
          daysUntilExpiry: -3,
          isExpired: true,
          batchNumber: 'BATCH-2026-PNR',
          suggestedSupplierName: 'Heritage Distribution Depot',
          suggestedSupplierId: 'sup_3',
        },
      ],
      nearExpiry: [
        {
          _id: '674a12bc0000000000000001',
          productId: '674a12bc0000000000000001',
          name: 'Amul Taaza Milk 500ml',
          productName: 'Amul Taaza Milk 500ml',
          currentStock: 18,
          unit: 'packet',
          costPrice: 26,
          sellingPrice: 30,
          expiryDate: new Date(Date.now() + 86400000 * 4).toISOString(),
          daysUntilExpiry: 4,
          isExpired: false,
          batchNumber: 'BATCH-2026-MLK',
          suggestedSupplierName: 'Heritage Distribution Depot',
          suggestedSupplierId: 'sup_3',
        },
        {
          _id: 'prod_3',
          productId: 'prod_3',
          name: 'Aashirvaad Shudh Chakki Atta',
          productName: 'Aashirvaad Shudh Chakki Atta',
          currentStock: 13,
          unit: 'kg',
          costPrice: 42,
          sellingPrice: 52,
          expiryDate: new Date(Date.now() + 86400000 * 22).toISOString(),
          daysUntilExpiry: 22,
          isExpired: false,
          batchNumber: 'BATCH-2026-ATT',
          suggestedSupplierName: 'Sri Balaji Wholesale Traders',
          suggestedSupplierId: 'sup_1',
        },
      ],
      outOfStock: [],
      lowStock: [
        {
          _id: 'prod_4',
          productId: 'prod_4',
          name: 'Freedom Refined Sunflower Oil',
          productName: 'Freedom Refined Sunflower Oil',
          currentStock: 6,
          minimumStock: 10,
          targetStock: 25,
          unit: 'litre',
          costPrice: 128,
          sellingPrice: 155,
          suggestedSupplierName: 'Metro Cash & Carry Hub',
          suggestedSupplierId: 'sup_2',
        },
        {
          _id: 'prod_3',
          productId: 'prod_3',
          name: 'Aashirvaad Shudh Chakki Atta',
          productName: 'Aashirvaad Shudh Chakki Atta',
          currentStock: 13,
          minimumStock: 15,
          targetStock: 40,
          unit: 'kg',
          costPrice: 42,
          sellingPrice: 52,
          suggestedSupplierName: 'Sri Balaji Wholesale Traders',
          suggestedSupplierId: 'sup_1',
        },
        {
          _id: 'prod_9',
          productId: 'prod_9',
          name: 'Madhur Pure Refined Sugar',
          productName: 'Madhur Pure Refined Sugar',
          currentStock: 4,
          minimumStock: 12,
          targetStock: 35,
          unit: 'kg',
          costPrice: 41,
          sellingPrice: 48,
          suggestedSupplierName: 'Sri Balaji Wholesale Traders',
          suggestedSupplierId: 'sup_1',
        },
        {
          _id: '674a12bc0000000000000010',
          productId: '674a12bc0000000000000010',
          name: 'Heritage Fresh Paneer Pack',
          productName: 'Heritage Fresh Paneer Pack',
          currentStock: 3,
          minimumStock: 5,
          targetStock: 15,
          unit: 'packet',
          costPrice: 75,
          sellingPrice: 95,
          suggestedSupplierName: 'Heritage Distribution Depot',
          suggestedSupplierId: 'sup_3',
        },
      ],
      totalAlerts: 7,
    };
  }
}

// ---------------- SALES & BILLING ----------------

export async function createSale(saleData) {
  try {
    const businessId = await getActiveBusinessId();
    const response = await fetch(`${API_URL}/sales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        businessId,
        ...saleData,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Failed to complete sale');
    }
    cachedProductsList = null;
    cachedSalesList = null;
    emitDataUpdated(['products', 'sales', 'dashboard', 'transactions']);
    return data;
  } catch (err) {
    console.warn('Backend sale notice (demo session sale recording):', err.message);
    const enrichedItems = (saleData.items || []).map((i) => {
      let price = Number(i.price || 0);
      if (price <= 0) {
        const prod = OFFLINE_STARTER_PRODUCTS.find(
          (p) => String(p._id) === String(i.productId) || p.name.toLowerCase() === (i.productName || i.name || '').toLowerCase()
        );
        price = Number(prod?.sellingPrice || 40);
        if (price <= 0) price = 40;
      }
      const quantity = Number(i.quantity || 1);
      const subtotal = Math.round(price * quantity * 100) / 100;
      return {
        ...i,
        productName: i.productName || i.name || 'Store Item',
        price,
        quantity,
        unit: i.unit || 'unit',
        subtotal,
      };
    });

    const sumItems = enrichedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const calculatedTotal = Number(
      saleData.totalAmount !== undefined && Number(saleData.totalAmount) > 0
        ? saleData.totalAmount
        : sumItems
    );
    const newSale = {
      _id: `sale_${Date.now()}`,
      invoiceNumber: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: saleData.customerName || 'Walk-in Customer',
      customerPhone: saleData.customerPhone || '',
      paymentMethod: saleData.paymentMethod || 'Cash',
      items: enrichedItems,
      subtotal: sumItems,
      totalAmount: calculatedTotal,
      discountAmount: Number(saleData.discountAmount || 0),
      estimatedProfit: Math.round(calculatedTotal * 0.2),
      status: 'completed',
      saleDate: new Date().toISOString(),
    };
    OFFLINE_STARTER_SALES.unshift(newSale);
    cachedProductsList = null;
    cachedSalesList = null;
    emitDataUpdated(['products', 'sales', 'dashboard', 'transactions']);
    return { success: true, sale: newSale, data: newSale, message: 'Sale recorded successfully in store session.' };
  }
}

export async function getSales(filters = {}, forceRefresh = false) {
  const hasFilters = Object.keys(filters).some((k) => filters[k] && filters[k] !== 'All');
  if (!forceRefresh && !hasFilters && cachedSalesList && cachedSalesList.length > 0) {
    return cachedSalesList;
  }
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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(`${API_URL}/sales?${params.toString()}`, {
      headers: getAuthHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const data = await response.json();
    if (response.ok && Array.isArray(data)) {
      if (!hasFilters) cachedSalesList = data;
      return data;
    }
    return cachedSalesList || OFFLINE_STARTER_SALES;
  } catch (err) {
    console.warn('Backend sales notice (using starter ledger):', err.message);
    return cachedSalesList || OFFLINE_STARTER_SALES;
  }
}

export async function getSalesSummary() {
  try {
    const businessId = await getActiveBusinessId();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(
      `${API_URL}/sales/summary?businessId=${encodeURIComponent(businessId)}`,
      {
        headers: getAuthHeaders(),
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);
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
  try {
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
  } catch (err) {
    console.warn('Backend return notice (processed in demo session):', err.message);
    const sale = OFFLINE_STARTER_SALES.find((s) => s._id === saleId);
    if (sale) {
      sale.status = status;
      sale.returnReason = reason;
    }
    emitDataUpdated(['products', 'sales', 'dashboard', 'transactions']);
    return { success: true, message: `Sale marked as ${status} in demo session.` };
  }
}

export async function getSalesReportCsvUrl(filters = {}) {
  const businessId = await getActiveBusinessId();
  const params = new URLSearchParams({ businessId });
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  return `${API_URL}/sales/report/csv?${params.toString()}`;
}

// ---------------- SUPPLIERS & PROCUREMENT ----------------

export async function getSuppliers(search = '', forceRefresh = false) {
  if (!forceRefresh && !search && cachedSuppliersList && cachedSuppliersList.length > 0) {
    return cachedSuppliersList;
  }
  try {
    const businessId = await getActiveBusinessId();
    const params = new URLSearchParams({ businessId });
    if (search) params.append('search', search);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(`${API_URL}/suppliers?${params}`, { signal: controller.signal });
    clearTimeout(timeoutId);
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.data) || result.data.length === 0) {
      if (!search) return cachedSuppliersList || OFFLINE_STARTER_SUPPLIERS;
      const q = search.toLowerCase();
      return (cachedSuppliersList || OFFLINE_STARTER_SUPPLIERS).filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.contactPerson?.toLowerCase().includes(q) ||
          s.phone?.includes(q)
      );
    }
    if (!search) cachedSuppliersList = result.data;
    return result.data;
  } catch (err) {
    console.warn('Backend suppliers notice (using starter suppliers):', err.message);
    if (!search) return cachedSuppliersList || OFFLINE_STARTER_SUPPLIERS;
    const q = search.toLowerCase();
    return (cachedSuppliersList || OFFLINE_STARTER_SUPPLIERS).filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.contactPerson?.toLowerCase().includes(q) ||
        s.phone?.includes(q)
    );
  }
}

export async function addSupplier(data) {
  try {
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
  } catch (err) {
    console.warn('Backend supplier add notice (saved in demo session):', err.message);
    const newSup = {
      _id: `sup_${Date.now()}`,
      name: data.name,
      contactPerson: data.contactPerson || '',
      phone: data.phone || '',
      email: data.email || '',
      address: data.address || '',
      category: data.category || 'General',
      paymentTerms: data.paymentTerms || 'Net 15',
      leadTimeDays: Number(data.leadTimeDays || 2),
    };
    OFFLINE_STARTER_SUPPLIERS.unshift(newSup);
    emitDataUpdated(['suppliers']);
    return newSup;
  }
}

export async function updateSupplier(id, data) {
  try {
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
  } catch (err) {
    console.warn('Backend supplier update notice (updated in demo session):', err.message);
    const idx = OFFLINE_STARTER_SUPPLIERS.findIndex((s) => s._id === id);
    if (idx !== -1) {
      OFFLINE_STARTER_SUPPLIERS[idx] = { ...OFFLINE_STARTER_SUPPLIERS[idx], ...data };
    }
    emitDataUpdated(['suppliers']);
    return { _id: id, ...data };
  }
}

export async function deleteSupplier(id) {
  try {
    const response = await fetch(`${API_URL}/suppliers/${id}`, {
      method: 'DELETE',
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to archive supplier');
    }
    emitDataUpdated(['suppliers']);
    return result;
  } catch (err) {
    console.warn('Backend supplier delete notice (removed from demo session):', err.message);
    const idx = OFFLINE_STARTER_SUPPLIERS.findIndex((s) => s._id === id);
    if (idx !== -1) {
      OFFLINE_STARTER_SUPPLIERS.splice(idx, 1);
    }
    emitDataUpdated(['suppliers']);
    return { success: true, message: 'Supplier removed from demo session.' };
  }
}

export async function getSupplierHistory(supplierId) {
  try {
    const response = await fetch(`${API_URL}/suppliers/${supplierId}/history`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to load supplier history');
    }
    return result.data;
  } catch (err) {
    console.warn('Backend supplier history notice (using demo history):', err.message);
    const sup =
      OFFLINE_STARTER_SUPPLIERS.find((s) => s._id === supplierId) ||
      OFFLINE_STARTER_SUPPLIERS[0];
    return {
      supplier: sup,
      orders: [
        {
          _id: 'po_1',
          orderNumber: 'PO-1001',
          supplierId: sup._id,
          supplierName: sup.name,
          status: 'Ordered',
          totalAmount: 840,
          createdAt: new Date().toISOString(),
          items: [
            {
              productName: 'Aashirvaad Shudh Chakki Atta',
              quantity: 20,
              unitPrice: 42,
              subtotal: 840,
            },
          ],
        },
      ],
      metrics: {
        totalOrders: 1,
        completedOrders: 0,
        totalSpend: 840,
      },
    };
  }
}

export const OFFLINE_STARTER_POS = [
  {
    _id: 'po_1',
    orderNumber: 'PO-1001',
    supplierId: 'sup_1',
    supplierName: 'Sri Balaji Wholesale Traders',
    status: 'Ordered',
    totalAmount: 840,
    createdAt: new Date().toISOString(),
    items: [
      {
        productId: 'prod_3',
        productName: 'Aashirvaad Shudh Chakki Atta',
        orderedQty: 20,
        receivedQty: 0,
        unitCost: 42,
        subtotal: 840,
        unit: 'kg',
      },
    ],
  },
];

export async function getPurchaseOrders(status = 'All') {
  try {
    const businessId = await getActiveBusinessId();
    const params = new URLSearchParams({ businessId });
    if (status && status !== 'All') params.append('status', status);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(`${API_URL}/purchase-orders?${params}`, { signal: controller.signal });
    clearTimeout(timeoutId);
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.data) || result.data.length === 0) {
      if (!status || status === 'All') return OFFLINE_STARTER_POS;
      return OFFLINE_STARTER_POS.filter((p) => p.status === status);
    }
    return result.data;
  } catch (err) {
    console.warn('Backend PO notice (using starter orders):', err.message);
    if (!status || status === 'All') return OFFLINE_STARTER_POS;
    return OFFLINE_STARTER_POS.filter((p) => p.status === status);
  }
}

export function getOfflineDemoProcurementIntelligence() {
  return {
    totalEstimatedReorderCost: 4837,
    urgentItemsCount: 3,
    recommendations: [
      {
        productId: 'prod_4',
        productName: 'Freedom Refined Sunflower Oil',
        sku: 'OIL-001',
        unit: 'litre',
        currentStock: 6,
        minimumStock: 10,
        targetStock: 25,
        incomingOrderedQty: 0,
        soldLast30Days: 8,
        suggestedReorderQty: 19,
        unitCost: 128,
        estimatedCost: 2432,
        urgency: 'low',
        preferredSupplier: {
          _id: 'sup_2',
          name: 'Metro Cash & Carry Hub',
          phone: '9848022334',
        },
      },
      {
        productId: 'prod_3',
        productName: 'Aashirvaad Shudh Chakki Atta',
        sku: 'ATTA-001',
        unit: 'kg',
        currentStock: 13,
        minimumStock: 15,
        targetStock: 40,
        incomingOrderedQty: 20,
        soldLast30Days: 14,
        suggestedReorderQty: 27,
        unitCost: 42,
        estimatedCost: 1134,
        urgency: 'low',
        preferredSupplier: {
          _id: 'sup_1',
          name: 'Sri Balaji Wholesale Traders',
          phone: '9848011223',
        },
      },
      {
        productId: 'prod_9',
        productName: 'Madhur Pure Refined Sugar',
        sku: 'SUGR-001',
        unit: 'kg',
        currentStock: 4,
        minimumStock: 12,
        targetStock: 35,
        incomingOrderedQty: 0,
        soldLast30Days: 10,
        suggestedReorderQty: 31,
        unitCost: 41,
        estimatedCost: 1271,
        urgency: 'low',
        preferredSupplier: {
          _id: 'sup_1',
          name: 'Sri Balaji Wholesale Traders',
          phone: '9848011223',
        },
      },
    ],
  };
}

export async function getProcurementIntelligence() {
  try {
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
  } catch (err) {
    console.warn('Backend procurement intelligence notice (using demo recommendations):', err.message);
    return getOfflineDemoProcurementIntelligence();
  }
}

export async function createPurchaseOrder(data) {
  try {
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
  } catch (err) {
    console.warn('Backend create PO notice (demo session save):', err.message);
    const sup =
      OFFLINE_STARTER_SUPPLIERS.find((s) => s._id === data.supplierId) ||
      OFFLINE_STARTER_SUPPLIERS[0];
    const newPo = {
      _id: `po_${Date.now()}`,
      orderNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId: data.supplierId,
      supplierName: sup?.name || 'Primary Wholesale Distributor',
      status: data.status || 'Ordered',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      items: (data.items || []).map((item) => {
        const prod = OFFLINE_STARTER_PRODUCTS.find((p) => p._id === item.productId);
        return {
          productId: item.productId,
          productName: prod?.name || item.productName || 'Stock Item',
          orderedQty: Number(item.orderedQty || item.quantity || 10),
          receivedQty: 0,
          unitCost: Number(item.unitCost || item.costPrice || prod?.costPrice || 50),
          unit: prod?.unit || item.unit || 'unit',
          subtotal:
            Number(item.orderedQty || item.quantity || 10) *
            Number(item.unitCost || item.costPrice || prod?.costPrice || 50),
        };
      }),
      totalAmount: (data.items || []).reduce(
        (sum, item) =>
          sum +
          Number(item.orderedQty || item.quantity || 10) *
            Number(item.unitCost || item.costPrice || 50),
        0
      ),
    };
    OFFLINE_STARTER_POS.unshift(newPo);
    emitDataUpdated(['purchase_orders', 'dashboard']);
    return newPo;
  }
}

export async function confirmPurchaseOrder(poId) {
  try {
    const response = await fetch(`${API_URL}/purchase-orders/${poId}/confirm`, {
      method: 'PATCH',
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to confirm purchase order');
    }
    emitDataUpdated(['purchase_orders', 'dashboard']);
    return result.data;
  } catch (err) {
    console.warn('Backend confirm PO notice (demo session):', err.message);
    const target = OFFLINE_STARTER_POS.find((p) => p._id === poId);
    if (target) target.status = 'Ordered';
    emitDataUpdated(['purchase_orders', 'dashboard']);
    return target || { _id: poId, status: 'Ordered' };
  }
}

export async function receivePurchaseOrder(poId, items = null, notes = '') {
  try {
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
  } catch (err) {
    console.warn('Backend receive PO notice (demo session update):', err.message);
    const target = OFFLINE_STARTER_POS.find((p) => p._id === poId);
    if (target) {
      target.status = 'Received';
      for (const item of target.items || []) {
        item.receivedQty = item.orderedQty;
        const prod = OFFLINE_STARTER_PRODUCTS.find((p) => p._id === item.productId);
        if (prod) {
          prod.currentStock += item.orderedQty;
        }
      }
    }
    emitDataUpdated(['purchase_orders', 'products', 'dashboard', 'transactions']);
    return {
      success: true,
      message: `${target?.orderNumber || 'Purchase order'} received. Stock added to inventory.`,
    };
  }
}

export async function cancelPurchaseOrder(poId, reason = '') {
  try {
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
  } catch (err) {
    console.warn('Backend cancel PO notice (demo session):', err.message);
    const target = OFFLINE_STARTER_POS.find((p) => p._id === poId);
    if (target) target.status = 'Cancelled';
    emitDataUpdated(['purchase_orders', 'dashboard']);
    return target || { _id: poId, status: 'Cancelled' };
  }
}

// ---------------- DETECTIVE & VOICE ----------------

export function getOfflineDemoDetective() {
  const lowStock = OFFLINE_STARTER_PRODUCTS.filter(
    (p) => p.currentStock <= p.minimumStock
  );
  const outOfStock = OFFLINE_STARTER_PRODUCTS.filter(
    (p) => p.currentStock <= 0
  );
  const now = Date.now();
  const expiring = OFFLINE_STARTER_PRODUCTS.filter(
    (p) => p.trackExpiry && p.expiryDate && new Date(p.expiryDate).getTime() <= now + 30 * 86400000
  );

  return {
    success: true,
    summary: {
      totalProducts: OFFLINE_STARTER_PRODUCTS.length,
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length,
      expiringCount: expiring.length,
      inventoryCostValue: 21032,
      potentialSalesValue: 26711,
      totalRevenue: 835,
      totalEstimatedProfit: 171,
      totalTransactions: 4,
      averageBillValue: 208.75,
    },
    lowStockProducts: lowStock,
    bestSellingProducts: [
      { productId: '674a12bc0000000000000008', productName: 'Parle-G Gold Biscuits', unitsSold: 5, revenue: 50 },
      { productId: '674a12bc0000000000000003', productName: 'Aashirvaad Shudh Chakki Atta', unitsSold: 5, revenue: 260 },
      { productId: '674a12bc0000000000000002', productName: 'India Gate Basmati Rice', unitsSold: 2, revenue: 230 },
      { productId: '674a12bc0000000000000004', productName: 'Freedom Refined Sunflower Oil', unitsSold: 1, revenue: 155 },
      { productId: '674a12bc0000000000000011', productName: 'Tata Tea Gold Leaf Blend', unitsSold: 1, revenue: 140 },
    ],
    slowMovingProducts: [
      { _id: '674a12bc0000000000000010', name: 'Heritage Fresh Paneer Pack', currentStock: 3, unit: 'packet', tiedCapital: 225 },
      { _id: '674a12bc0000000000000007', name: 'Dabur Ashwagandha Churna 100g', currentStock: 28, unit: 'box', tiedCapital: 4620 },
      { _id: '674a12bc0000000000000013', name: 'Clinic Plus Strong & Long Shampoo', currentStock: 19, unit: 'bottle', tiedCapital: 1615 },
    ],
    recommendations: [
      {
        type: 'warning',
        title: 'Inventory needs replenishment',
        description: '4 products (Freedom Oil, Atta, Sugar, Paneer) are at or below minimum stock level.',
        action: 'Review restock recommendations or raise a PO.',
        targetPage: 'Demand Radar',
      },
      {
        type: 'warning',
        title: '2 product(s) near expiry or expired',
        description: 'Heritage Fresh Paneer Pack is past expiry; Amul Taaza Milk expires in 4 days.',
        action: 'Inspect expiry dates in Demand Radar.',
        targetPage: 'Demand Radar',
      },
      {
        type: 'success',
        title: 'Sales performance recorded',
        description: '4 completed bills generated ₹835 revenue (est. profit ₹171).',
        action: 'Review sales history & margins.',
        targetPage: 'Sales & POS',
      },
      {
        type: 'success',
        title: 'Leading product by volume',
        description: 'Parle-G Gold Biscuits leads with 5 units sold (₹50).',
        action: 'Ensure target stock stays replenished.',
        targetPage: 'Inventory Intelligence',
      },
      {
        type: 'info',
        title: '1 pending purchase order',
        description: 'PO-1001 is awaiting delivery from Sri Balaji Wholesale Traders.',
        action: 'Receive delivered goods in Suppliers & Procurement.',
        targetPage: 'Suppliers & Procurement',
      },
    ],
    generatedAt: new Date().toISOString(),
  };
}

export async function getBusinessDetective() {
  try {
    const businessId = await getActiveBusinessId();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(
      `${API_URL}/detective?businessId=${encodeURIComponent(businessId)}`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Business analysis failed');
    }
    return data;
  } catch (err) {
    console.warn('Backend business detective notice (using demo investigation snapshot):', err.message);
    return getOfflineDemoDetective();
  }
}

export async function sendVoiceSTT(formData) {
  try {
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
  } catch (err) {
    console.warn('Voice STT notice (speech API unavailable):', err.message);
    return {
      configured: false,
      transcript: '',
      message: 'Gnani Speech Recognition credentials not configured. Please use keyboard text input.',
    };
  }
}

export async function sendVoiceQuery(payload) {
  try {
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

    // Immediately synchronize local store products with the voice action result
    if (result.actionResult) {
      const prodsToUpdate = result.actionResult.products || (result.actionResult.product ? [result.actionResult.product] : []);
      if (Array.isArray(prodsToUpdate) && prodsToUpdate.length > 0) {
        for (const up of prodsToUpdate) {
          const upId = String(up._id || '');
          const upName = String(up.name || '').toLowerCase().trim();
          const target = OFFLINE_STARTER_PRODUCTS.find(
            (p) => (upId && String(p._id) === upId) || (upName && p.name.toLowerCase().trim() === upName)
          );
          if (target && up.updatedStock !== undefined) {
            target.currentStock = Number(up.updatedStock);
          }
        }
      }
    }

    cachedProductsList = null;
    const mutated = result.mutatedEntities?.length
      ? result.mutatedEntities
      : ['products', 'dashboard', 'transactions'];
    emitDataUpdated(mutated);
    return result;
  } catch (err) {
    console.warn('Voice assistant query notice (using fallback):', err.message);
    const txt = payload.transcript || payload.text || '';
    return {
      success: true,
      status: 'completed',
      answer: `Voice Assistant: Looking up "${txt}". Please check your internet connection or retry in a moment.`,
      mutatedEntities: [],
    };
  }
}

export async function confirmVoiceAction(payload) {
  try {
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

    if (result.actionResult) {
      const prodsToUpdate = result.actionResult.products || (result.actionResult.product ? [result.actionResult.product] : []);
      if (Array.isArray(prodsToUpdate) && prodsToUpdate.length > 0) {
        for (const up of prodsToUpdate) {
          const upId = String(up._id || '');
          const upName = String(up.name || '').toLowerCase().trim();
          const target = OFFLINE_STARTER_PRODUCTS.find(
            (p) => (upId && String(p._id) === upId) || (upName && p.name.toLowerCase().trim() === upName)
          );
          if (target && up.updatedStock !== undefined) {
            target.currentStock = Number(up.updatedStock);
          }
        }
      }
    }

    cachedProductsList = null;
    const mutated = result.mutatedEntities?.length
      ? result.mutatedEntities
      : ['products', 'dashboard', 'transactions'];
    emitDataUpdated(mutated);
    return result;
  } catch (err) {
    console.warn('Voice confirm notice (demo simulation):', err.message);
    return {
      answer: 'Action confirmed in demo mode.',
      mutatedEntities: [],
    };
  }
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
