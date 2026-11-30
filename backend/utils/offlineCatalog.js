/**
 * StockSaathi In-Memory Offline Catalog Store
 * Ensures stock changes, product additions, and deductions are persisted in memory
 * when MongoDB Atlas is disconnected, offline, or buffering.
 */

const INITIAL_OFFLINE_PRODUCTS = [
  {
    _id: '674a12bc0000000000000001',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Ashirvaad Atta',
    brand: 'Aashirvaad',
    sku: 'ATTA-001',
    barcode: '8901725123456',
    category: 'Staples',
    unit: 'kg',
    costPrice: 42,
    sellingPrice: 52,
    currentStock: 18,
    minimumStock: 15,
    targetStock: 50,
    aliases: ['atta', 'aashirvaad', 'aata', 'wheat flour'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000002',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Basmati Rice',
    brand: 'India Gate',
    sku: 'RICE-001',
    barcode: '8901058000101',
    category: 'Staples',
    unit: 'kg',
    costPrice: 88,
    sellingPrice: 115,
    currentStock: 45,
    minimumStock: 15,
    targetStock: 60,
    aliases: ['rice', 'chawal', 'basmati'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000003',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Tata Salt',
    brand: 'Tata',
    sku: 'SALT-001',
    barcode: '8901058000202',
    category: 'Staples',
    unit: 'packet',
    costPrice: 22,
    sellingPrice: 28,
    currentStock: 50,
    minimumStock: 10,
    targetStock: 60,
    aliases: ['salt', 'namak'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000004',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Toor Dal',
    brand: 'Popular',
    sku: 'DAL-001',
    barcode: '8901058000303',
    category: 'Staples',
    unit: 'kg',
    costPrice: 140,
    sellingPrice: 168,
    currentStock: 25,
    minimumStock: 10,
    targetStock: 35,
    aliases: ['dal', 'tuvar dal', 'toor dal'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000005',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Fortune Sunflower Oil',
    brand: 'Fortune',
    sku: 'OIL-001',
    barcode: '8901058000404',
    category: 'EdibleOil',
    unit: 'litre',
    costPrice: 130,
    sellingPrice: 155,
    currentStock: 22,
    minimumStock: 10,
    targetStock: 35,
    aliases: ['oil', 'tel', 'sunflower oil'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000006',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Parle-G Gold Biscuits',
    brand: 'Parle',
    sku: 'PARLE-001',
    barcode: '8901719101010',
    category: 'Snacks',
    unit: 'packet',
    costPrice: 8,
    sellingPrice: 10,
    currentStock: 80,
    minimumStock: 20,
    targetStock: 100,
    aliases: ['biscuit', 'parle-g', 'parle g'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000007',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Colgate Strong Teeth',
    brand: 'Colgate',
    sku: 'COLG-001',
    barcode: '8901314010101',
    category: 'PersonalCare',
    unit: 'piece',
    costPrice: 52,
    sellingPrice: 65,
    currentStock: 35,
    minimumStock: 12,
    targetStock: 50,
    aliases: ['toothpaste', 'colgate'],
    location: 'Main Store',
    isActive: true,
  },
  {
    _id: '674a12bc0000000000000008',
    businessId: '6aef46cc9d8afd132180a54d',
    name: 'Dabur Ashwagandha Churna',
    brand: 'Dabur',
    sku: 'ASHW-001',
    barcode: '8901207000215',
    category: 'PersonalCare',
    unit: 'box',
    costPrice: 165,
    sellingPrice: 210,
    currentStock: 28,
    minimumStock: 10,
    targetStock: 45,
    aliases: ['ashwagandha'],
    location: 'Main Store',
    isActive: true,
  },
];

// Persistent state across requests in current process
const offlineProductsStore = INITIAL_OFFLINE_PRODUCTS.map((p) => ({ ...p }));

function getOfflineProducts(includeArchived = false) {
  return offlineProductsStore
    .filter((p) => (includeArchived ? true : p.isActive !== false))
    .map((p) => ({ ...p }));
}

function findOfflineProduct(idOrQuery) {
  if (!idOrQuery) return null;
  const q = String(idOrQuery).trim().toLowerCase();
  return (
    offlineProductsStore.find((p) => String(p._id) === q || (p.sku && p.sku.toLowerCase() === q)) ||
    offlineProductsStore.find((p) => p.name.toLowerCase() === q) ||
    offlineProductsStore.find((p) => p.name.toLowerCase().includes(q)) ||
    offlineProductsStore.find((p) => (p.aliases || []).some((a) => a.toLowerCase() === q || a.toLowerCase().includes(q))) ||
    null
  );
}

function updateOfflineProductStock(idOrQuery, quantityChange, isAbsoluteTarget = false) {
  const product = findOfflineProduct(idOrQuery);
  if (!product) return null;

  const previousStock = Number(product.currentStock || 0);
  let updatedStock = previousStock;

  if (isAbsoluteTarget) {
    updatedStock = Math.max(0, Number(quantityChange) || 0);
  } else {
    updatedStock = Math.max(0, Math.round((previousStock + Number(quantityChange || 0)) * 100) / 100);
  }

  product.currentStock = updatedStock;
  product.lastRestockedAt = new Date().toISOString();

  return {
    product: { ...product },
    previousStock,
    updatedStock,
    quantityChange: updatedStock - previousStock,
  };
}

function addOfflineProduct(productData) {
  const newId = productData._id || 'prod_' + Date.now();
  const sku =
    productData.sku ||
    `SKU-${(productData.name || 'ITEM').slice(0, 4).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const newProd = {
    _id: newId,
    businessId: productData.businessId || '6aef46cc9d8afd132180a54d',
    name: String(productData.name || 'New Item').trim(),
    brand: (productData.brand || '').trim(),
    sku,
    barcode: (productData.barcode || '').trim(),
    category: (productData.category || 'General').trim(),
    unit: productData.unit || 'piece',
    costPrice: Number(productData.costPrice || 40),
    sellingPrice: Number(productData.sellingPrice || 50),
    currentStock: Math.max(0, Number(productData.currentStock ?? productData.initialStock ?? 0)),
    minimumStock: Number(productData.minimumStock || 5),
    targetStock: Number(productData.targetStock || 20),
    aliases: Array.isArray(productData.aliases) ? productData.aliases : [productData.name.toLowerCase()],
    location: productData.location || 'Main Store',
    isActive: true,
  };

  offlineProductsStore.unshift(newProd);
  return { ...newProd };
}

function removeOfflineProduct(idOrQuery) {
  const product = findOfflineProduct(idOrQuery);
  if (!product) return false;
  product.isActive = false;
  return true;
}

module.exports = {
  getOfflineProducts,
  findOfflineProduct,
  updateOfflineProductStock,
  addOfflineProduct,
  removeOfflineProduct,
};
