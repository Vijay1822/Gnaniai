const mongoose = require('mongoose');
const Business = require('../models/Business');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const PurchaseOrder = require('../models/PurchaseOrder');
const InventoryTransaction = require('../models/InventoryTransaction');
const PendingAction = require('../models/PendingAction');

const DEMO_KEY = 'stocksaathi-public-demo';
const LEGACY_DEMO_ID = '6aef46cc9d8afd132180a54d';

const FALLBACK_DEMO_BIZ = {
  _id: LEGACY_DEMO_ID,
  demoKey: DEMO_KEY,
  isDemo: true,
  businessName: 'StockSaathi Kirana & Retail',
  businessType: 'Kirana Store',
  ownerName: 'Ramesh Kirana',
  phone: '9876543210',
  email: 'owner@stocksaathi.demo',
  address: 'Madhapur Main Road, Hyderabad',
  preferredLanguage: 'English',
  currency: 'INR',
  confirmationMode: 'risky_only',
  allowNegativeStock: false,
  lowStockAlertEnabled: true,
  expiryAlertDays: 30,
};

async function ensureDemoBusiness() {
  if (mongoose.connection?.readyState !== 1) {
    return FALLBACK_DEMO_BIZ;
  }
  // 1. Check by canonical demoKey
  let business = await Business.findOne({ demoKey: DEMO_KEY });
  if (business) return business;

  // 2. Check by legacy ID from existing database
  business = await Business.findById(LEGACY_DEMO_ID);
  if (business) {
    business.demoKey = DEMO_KEY;
    business.isDemo = true;
    await business.save();
    return business;
  }

  // 3. Check if any business marked isDemo exists
  business = await Business.findOne({ isDemo: true });
  if (business) {
    business.demoKey = DEMO_KEY;
    await business.save();
    return business;
  }

  // 4. Create the stable canonical demo business
  business = await Business.create({
    _id: LEGACY_DEMO_ID,
    demoKey: DEMO_KEY,
    isDemo: true,
    businessName: 'StockSaathi Kirana & Retail',
    businessType: 'Kirana Store',
    ownerName: 'Ramesh Kirana',
    phone: '9876543210',
    email: 'owner@stocksaathi.demo',
    address: 'Madhapur Main Road, Hyderabad',
    preferredLanguage: 'English',
    currency: 'INR',
    confirmationMode: 'risky_only',
    allowNegativeStock: false,
    lowStockAlertEnabled: true,
    expiryAlertDays: 30,
  });

  return business;
}

async function seedDemoData(businessId, { forceReset = false } = {}) {
  if (forceReset) {
    await Promise.all([
      InventoryTransaction.deleteMany({ businessId }),
      Sale.deleteMany({ businessId }),
      PurchaseOrder.deleteMany({ businessId }),
      Product.deleteMany({ businessId }),
      Supplier.deleteMany({ businessId }),
      PendingAction.deleteMany({ businessId }),
    ]);
  }

  let suppliers = await Supplier.find({ businessId });
  if (suppliers.length === 0) {
    suppliers = await Supplier.insertMany([
      {
        businessId,
        name: 'Srinivas Wholesale Traders',
        contactPerson: 'Srinivas Rao',
        phone: '9848011223',
        email: 'orders@srinivastraders.in',
        address: 'Begum Bazar, Hyderabad',
        gstNumber: '36AABCS1429B1ZB',
        categories: ['Staples', 'Grocery'],
        notes: 'Primary staples and grain supplier (1-day delivery)',
      },
      {
        businessId,
        name: 'Annapurna FMCG Distributors',
        contactPerson: 'Kavitha Reddy',
        phone: '9989044556',
        email: 'supply@annapurnafmcg.in',
        address: 'Kukatpally Industrial Estate, Hyderabad',
        gstNumber: '36AACCA2219C1Z5',
        categories: ['Dairy', 'Snacks', 'PersonalCare', 'Beverages', 'Household'],
        notes: 'FMCG, dairy and packaged goods distributor',
      },
    ]);
  }

  const staplesSupplier = suppliers[0];
  const fmcgSupplier = suppliers[1] || suppliers[0];

  const existingProductsCount = await Product.countDocuments({ businessId });
  let products = [];

  if (existingProductsCount === 0) {
    const now = new Date();
    const in10Days = new Date(now);
    in10Days.setDate(now.getDate() + 10);
    const in22Days = new Date(now);
    in22Days.setDate(now.getDate() + 22);
    const in90Days = new Date(now);
    in90Days.setDate(now.getDate() + 90);
    const expired3DaysAgo = new Date(now);
    expired3DaysAgo.setDate(now.getDate() - 3);

    products = await Product.insertMany([
      {
        businessId,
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
        aliases: ['ashwagandha', 'ashvagandha', 'aswagandha', 'dabur ashwagandha', 'ayurvedic churna'],
        supplierId: fmcgSupplier._id,
        image: '/products/ashwagandha.jpg',
        trackExpiry: true,
        expiryDate: in90Days,
      },
      {
        businessId,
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
        aliases: ['rice', 'chawal', 'biyyam', 'basmati'],
        supplierId: staplesSupplier._id,
        image: '/products/basmati_rice.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Ashirvaad Atta',
        brand: 'Aashirvaad',
        sku: 'ATTA-001',
        barcode: '8901725123456',
        category: 'Staples',
        unit: 'kg',
        costPrice: 42,
        sellingPrice: 52,
        currentStock: 13,
        minimumStock: 15,
        targetStock: 40,
        aliases: ['atta', 'aata', 'wheat flour', 'gehu', 'godhumapindi', 'ashirvaad atta', 'ashirvaad aata'],
        supplierId: staplesSupplier._id,
        image: '/products/atta.jpg',
        trackExpiry: true,
        expiryDate: in22Days,
      },
      {
        businessId,
        name: 'Sunflower Cooking Oil',
        brand: 'Freedom',
        sku: 'OIL-001',
        barcode: '8906001241002',
        category: 'Grocery',
        unit: 'litre',
        costPrice: 128,
        sellingPrice: 155,
        currentStock: 6,
        minimumStock: 10,
        targetStock: 25,
        aliases: ['oil', 'tel', 'noone', 'sunflower oil', 'cooking oil'],
        supplierId: staplesSupplier._id,
        image: '/products/cooking_oil.jpg',
        trackExpiry: true,
        expiryDate: in90Days,
      },
      {
        businessId,
        name: 'Tata Salt',
        brand: 'Tata',
        sku: 'SALT-001',
        barcode: '8904043901015',
        category: 'Grocery',
        unit: 'packet',
        costPrice: 22,
        sellingPrice: 28,
        currentStock: 50,
        minimumStock: 15,
        targetStock: 60,
        aliases: ['salt', 'namak', 'uppu', 'tata salt'],
        supplierId: staplesSupplier._id,
        image: '/products/tata_salt.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Toor Dal',
        brand: 'Organic Tattva',
        sku: 'DAL-001',
        barcode: '8906055440012',
        category: 'Staples',
        unit: 'kg',
        costPrice: 140,
        sellingPrice: 175,
        currentStock: 25,
        minimumStock: 10,
        targetStock: 40,
        aliases: ['dal', 'pappu', 'kandi pappu', 'toor dal'],
        supplierId: staplesSupplier._id,
        image: '/products/toor_dal.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Amul Taaza Milk',
        brand: 'Amul',
        sku: 'MILK-001',
        barcode: '8901262010018',
        category: 'Dairy',
        unit: 'packet',
        costPrice: 27,
        sellingPrice: 32,
        currentStock: 18,
        minimumStock: 10,
        targetStock: 30,
        aliases: ['milk', 'doodh', 'paalu', 'amul milk'],
        supplierId: fmcgSupplier._id,
        image: '/products/amul_milk.jpg',
        trackExpiry: true,
        expiryDate: in10Days,
      },
      {
        businessId,
        name: 'Parle-G Biscuits',
        brand: 'Parle',
        sku: 'BISC-001',
        barcode: '8901719110016',
        category: 'Snacks',
        unit: 'packet',
        costPrice: 8,
        sellingPrice: 10,
        currentStock: 42,
        minimumStock: 20,
        targetStock: 80,
        aliases: ['biscuits', 'biscuit', 'biskut', 'parle g', 'parleg'],
        supplierId: fmcgSupplier._id,
        image: '/products/parle_g.jpg',
        trackExpiry: true,
        expiryDate: in90Days,
      },
      {
        businessId,
        name: 'Refined Sugar',
        brand: 'Madhur',
        sku: 'SUGR-001',
        barcode: '8906009880019',
        category: 'Staples',
        unit: 'kg',
        costPrice: 41,
        sellingPrice: 48,
        currentStock: 4,
        minimumStock: 12,
        targetStock: 35,
        aliases: ['sugar', 'cheeni', 'panchadara', 'shakkar'],
        supplierId: staplesSupplier._id,
        image: '/products/sugar.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Fresh Paneer Pack',
        brand: 'Heritage',
        sku: 'PANR-001',
        barcode: '8904089900112',
        category: 'Dairy',
        unit: 'packet',
        costPrice: 75,
        sellingPrice: 95,
        currentStock: 3,
        minimumStock: 5,
        targetStock: 15,
        aliases: ['paneer', 'fresh paneer'],
        supplierId: fmcgSupplier._id,
        image: '/products/paneer.jpg',
        trackExpiry: true,
        expiryDate: expired3DaysAgo,
      },
      {
        businessId,
        name: 'Tata Tea Gold',
        brand: 'Tata Tea',
        sku: 'TEA-001',
        barcode: '8901052002105',
        category: 'Beverages',
        unit: 'packet',
        costPrice: 110,
        sellingPrice: 140,
        currentStock: 22,
        minimumStock: 8,
        targetStock: 35,
        aliases: ['tea', 'chai', 'chai patti', 'tata tea gold'],
        supplierId: fmcgSupplier._id,
        image: '/products/tata_tea.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Dettol Bathing Soap',
        brand: 'Dettol',
        sku: 'SOAP-001',
        barcode: '8901396001021',
        category: 'PersonalCare',
        unit: 'piece',
        costPrice: 38,
        sellingPrice: 48,
        currentStock: 34,
        minimumStock: 12,
        targetStock: 50,
        aliases: ['soap', 'sabun', 'dettol soap'],
        supplierId: fmcgSupplier._id,
        image: '/products/dettol_soap.jpg',
        trackExpiry: false,
      },
      {
        businessId,
        name: 'Clinic Plus Strong & Long Shampoo',
        brand: 'Clinic Plus',
        sku: 'SHMP-001',
        barcode: '8901030010214',
        category: 'PersonalCare',
        unit: 'bottle',
        costPrice: 85,
        sellingPrice: 110,
        currentStock: 19,
        minimumStock: 8,
        targetStock: 30,
        aliases: ['shampoo', 'clinic plus'],
        supplierId: fmcgSupplier._id,
        image: '/products/shampoo.jpg',
        trackExpiry: false,
      },
    ]);

    // Seed initial opening-stock ledger transactions
    const openingTx = products.map((product) => ({
      businessId,
      productId: product._id,
      productName: product.name,
      operationType: 'stock_in',
      quantity: product.currentStock,
      quantityChange: product.currentStock,
      unit: product.unit,
      previousStock: 0,
      updatedStock: product.currentStock,
      reason: 'Initial demo catalog opening stock',
      source: 'system',
    }));
    await InventoryTransaction.insertMany(openingTx);
  } else {
    products = await Product.find({ businessId });
  }

  const existingSalesCount = await Sale.countDocuments({ businessId });
  if (existingSalesCount === 0 && products.length >= 3) {
    const rice = products.find((p) => p.sku === 'RICE-001') || products[0];
    const oil = products.find((p) => p.sku === 'OIL-001') || products[1];
    const biscuits = products.find((p) => p.sku === 'BISC-001') || products[2];

    const todaySaleItems = [
      {
        productId: rice._id,
        productName: rice.name,
        unit: rice.unit,
        quantity: 2,
        price: rice.sellingPrice,
        costPrice: rice.costPrice,
        subtotal: rice.sellingPrice * 2,
        profit: (rice.sellingPrice - rice.costPrice) * 2,
      },
      {
        productId: oil._id,
        productName: oil.name,
        unit: oil.unit,
        quantity: 1,
        price: oil.sellingPrice,
        costPrice: oil.costPrice,
        subtotal: oil.sellingPrice,
        profit: oil.sellingPrice - oil.costPrice,
      },
    ];

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const yesterdaySaleItems = [
      {
        productId: biscuits._id,
        productName: biscuits.name,
        unit: biscuits.unit,
        quantity: 5,
        price: biscuits.sellingPrice,
        costPrice: biscuits.costPrice,
        subtotal: biscuits.sellingPrice * 5,
        profit: (biscuits.sellingPrice - biscuits.costPrice) * 5,
      },
    ];

    const atta = products.find((p) => p.sku === 'ATTA-001') || products[0];
    const tea = products.find((p) => p.sku === 'TEA-001') || products[1];

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const creditSaleItems = [
      {
        productId: atta._id,
        productName: atta.name,
        unit: atta.unit,
        quantity: 5,
        price: atta.sellingPrice,
        costPrice: atta.costPrice,
        subtotal: atta.sellingPrice * 5,
        profit: (atta.sellingPrice - atta.costPrice) * 5,
      },
    ];

    const teaSaleItems = [
      {
        productId: tea._id,
        productName: tea.name,
        unit: tea.unit,
        quantity: 1,
        price: tea.sellingPrice,
        costPrice: tea.costPrice,
        subtotal: tea.sellingPrice,
        profit: tea.sellingPrice - tea.costPrice,
      },
    ];

    await Sale.insertMany([
      {
        businessId,
        invoiceNumber: 'INV-1001',
        items: yesterdaySaleItems,
        subtotal: 50,
        discountAmount: 0,
        totalAmount: 50,
        totalCost: biscuits.costPrice * 5,
        estimatedProfit: 50 - biscuits.costPrice * 5,
        paymentMethod: 'Cash',
        customerName: 'Lakshmi Devi',
        customerPhone: '9848012345',
        status: 'completed',
        source: 'pos',
        saleDate: yesterday,
      },
      {
        businessId,
        invoiceNumber: 'INV-1002',
        items: todaySaleItems,
        subtotal: rice.sellingPrice * 2 + oil.sellingPrice,
        discountAmount: 0,
        totalAmount: rice.sellingPrice * 2 + oil.sellingPrice,
        totalCost: rice.costPrice * 2 + oil.costPrice,
        estimatedProfit:
          rice.sellingPrice * 2 +
          oil.sellingPrice -
          (rice.costPrice * 2 + oil.costPrice),
        paymentMethod: 'UPI',
        customerName: 'Ramesh Kumar',
        customerPhone: '9848056789',
        status: 'completed',
        source: 'pos',
        saleDate: new Date(),
      },
      {
        businessId,
        invoiceNumber: 'INV-1003',
        items: creditSaleItems,
        subtotal: atta.sellingPrice * 5,
        discountAmount: 0,
        totalAmount: atta.sellingPrice * 5,
        totalCost: atta.costPrice * 5,
        estimatedProfit: (atta.sellingPrice - atta.costPrice) * 5,
        paymentMethod: 'Credit',
        customerName: 'Suresh Verma',
        customerPhone: '9848011223',
        status: 'completed',
        source: 'pos',
        saleDate: twoDaysAgo,
      },
      {
        businessId,
        invoiceNumber: 'INV-1004',
        items: teaSaleItems,
        subtotal: tea.sellingPrice,
        discountAmount: 0,
        totalAmount: tea.sellingPrice,
        totalCost: tea.costPrice,
        estimatedProfit: tea.sellingPrice - tea.costPrice,
        paymentMethod: 'Cash',
        customerName: 'Priya Sharma',
        customerPhone: '9848099887',
        status: 'completed',
        source: 'pos',
        saleDate: threeDaysAgo,
      },
    ]);
  }

  const existingPOCount = await PurchaseOrder.countDocuments({ businessId });
  if (existingPOCount === 0 && products.length >= 2) {
    const atta = products.find((p) => p.sku === 'ATTA-001') || products[0];
    const sugar = products.find((p) => p.sku === 'SUGR-001') || products[1];

    await PurchaseOrder.create({
      businessId,
      orderNumber: 'PO-1001',
      supplierId: staplesSupplier._id,
      supplierName: staplesSupplier.name,
      status: 'Ordered',
      items: [
        {
          productId: atta._id,
          productName: atta.name,
          sku: atta.sku,
          unit: atta.unit,
          orderedQty: 25,
          receivedQty: 0,
          unitCost: atta.costPrice,
          lineTotal: 25 * atta.costPrice,
        },
        {
          productId: sugar._id,
          productName: sugar.name,
          sku: sugar.sku,
          unit: sugar.unit,
          orderedQty: 30,
          receivedQty: 0,
          unitCost: sugar.costPrice,
          lineTotal: 30 * sugar.costPrice,
        },
      ],
      totalAmount: 25 * atta.costPrice + 30 * sugar.costPrice,
      expectedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      notes: 'Weekly staples replenishment order',
      orderedAt: new Date(),
      source: 'manual_ui',
    });
  }

  return {
    businessId,
    productsCount: await Product.countDocuments({ businessId }),
    suppliersCount: await Supplier.countDocuments({ businessId }),
  };
}

module.exports = {
  DEMO_KEY,
  LEGACY_DEMO_ID,
  ensureDemoBusiness,
  seedDemoData,
};
