const mongoose = require('mongoose');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const Business = require('../models/Business');
const Groq = require('groq-sdk');
const { createGroqCompletionWithFallback } = require('../utils/groqClient');

function roundQuantity(num) {
  return Math.round((Number(num) || 0) * 1000) / 1000;
}

async function buildBusinessContextSnapshot(businessId) {
  if (mongoose.connection?.readyState !== 1) {
    return {
      businessName: 'StockSaathi Kirana & Retail',
      ownerName: 'Ramesh Kumar',
      preferredLanguage: 'English',
      totalProducts: 8,
      todayRevenue: 1250,
      todaySalesCount: 4,
      monthRevenue: 34200,
      lowStockCount: 2,
      outOfStockCount: 0,
      expiringCount: 1,
      totalSuppliers: 3,
      openPurchaseOrdersCount: 1,
      topSellers: [
        { name: 'Ashirvaad Atta', unitsSold: 45 },
        { name: 'Basmati Rice', unitsSold: 30 },
      ],
      lowStockProducts: [
        { name: 'Dabur Ashwagandha Churna', currentStock: 8, minimumStock: 10, unit: 'box' },
      ],
      expiringProducts: [],
      suppliers: [{ name: 'Sri Balaji Traders' }, { name: 'Metro Cash & Carry' }],
    };
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const [business, products, todaySales, monthSales, recentSales30d, suppliers, purchaseOrders] =
    await Promise.all([
      Business.findById(businessId).lean().catch(() => null),
      Product.find({ businessId, isActive: true }).lean().catch(() => []),
      Sale.find({ businessId, saleDate: { $gte: startOfToday }, status: { $ne: 'cancelled' } }).lean().catch(() => []),
      Sale.find({ businessId, saleDate: { $gte: startOfMonth }, status: { $ne: 'cancelled' } }).lean().catch(() => []),
      Sale.find({ businessId, saleDate: { $gte: thirtyDaysAgo }, status: { $ne: 'cancelled' } }).lean().catch(() => []),
      Supplier.find({ businessId, isActive: true }).lean().catch(() => []),
      PurchaseOrder.find({ businessId }).lean().catch(() => []),
    ]);

  const lowStock = products.filter(
    (p) => (p.currentStock || 0) <= (p.minimumStock || 0) && (p.currentStock || 0) > 0
  );
  const outOfStock = products.filter((p) => (p.currentStock || 0) <= 0);
  const next30Days = new Date();
  next30Days.setDate(next30Days.getDate() + 30);
  const expiringSoon = products.filter(
    (p) => p.trackExpiry && p.expiryDate && new Date(p.expiryDate) <= next30Days
  );

  const productVolume = {};
  for (const s of recentSales30d) {
    for (const item of s.items || []) {
      const pId = String(item.productId);
      if (!productVolume[pId]) {
        productVolume[pId] = {
          name: item.nameSnapshot || 'Product',
          quantity: 0,
          revenue: 0,
        };
      }
      productVolume[pId].quantity += item.quantity || 0;
      productVolume[pId].revenue += item.subtotal || 0;
    }
  }

  const topSellers = Object.values(productVolume)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const nonSellingProducts = products
    .filter((p) => !productVolume[String(p._id)])
    .map((p) => p.name);

  const supplierSpend = {};
  for (const po of purchaseOrders.filter((p) => p.status !== 'Cancelled')) {
    const name = po.supplierName || 'Unknown';
    if (!supplierSpend[name]) supplierSpend[name] = { supplier: name, orders: 0, totalSpent: 0 };
    supplierSpend[name].orders += 1;
    supplierSpend[name].totalSpent += po.totalAmount || 0;
  }

  return {
    businessName: business?.businessName || 'StockSaathi Store',
    totalProducts: products.length,
    totalStockUnits: roundQuantity(products.reduce((s, p) => s + (p.currentStock || 0), 0)),
    inventoryCostValue: roundQuantity(
      products.reduce((s, p) => s + (p.currentStock || 0) * (p.costPrice || 0), 0)
    ),
    inventorySellingValue: roundQuantity(
      products.reduce((s, p) => s + (p.currentStock || 0) * (p.sellingPrice || 0), 0)
    ),
    lowStock: lowStock.map((p) => ({
      name: p.name,
      currentStock: p.currentStock,
      minimumStock: p.minimumStock,
      unit: p.unit,
    })),
    outOfStock: outOfStock.map((p) => p.name),
    expiringOrExpired: expiringSoon.map((p) => ({
      name: p.name,
      expiryDate: new Date(p.expiryDate).toLocaleDateString('en-IN'),
      stock: p.currentStock,
      unit: p.unit,
      isExpired: new Date(p.expiryDate) < startOfToday,
    })),
    todaySalesCount: todaySales.length,
    todayRevenue: roundQuantity(todaySales.reduce((s, x) => s + x.totalAmount, 0)),
    todayProfit: roundQuantity(
      todaySales.reduce((s, x) => s + (x.estimatedProfit || 0), 0)
    ),
    monthSalesCount: monthSales.length,
    monthRevenue: roundQuantity(monthSales.reduce((s, x) => s + x.totalAmount, 0)),
    monthEstimatedProfit: roundQuantity(
      monthSales.reduce((s, x) => s + (x.estimatedProfit || 0), 0)
    ),
    topSellingProducts30d: topSellers,
    nonSellingProducts30d: nonSellingProducts.slice(0, 8),
    suppliersCount: suppliers.length,
    totalProcurementSpend: roundQuantity(
      Object.values(supplierSpend).reduce((s, x) => s + x.totalSpent, 0)
    ),
    supplierPurchaseSummary: Object.values(supplierSpend).sort(
      (a, b) => b.totalSpent - a.totalSpent
    ),
    pendingPOsCount: purchaseOrders.filter((p) =>
      ['Draft', 'Ordered', 'Partially Received'].includes(p.status)
    ).length,
    productsCatalog: products.map((p) => ({
      name: p.name,
      stock: p.currentStock,
      unit: p.unit,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
    })),
  };
}

function deterministicFallbackAnswer(query, snap) {
  const q = query.toLowerCase();
  if (q.includes('attention') || q.includes('low stock') || q.includes('alert') || q.includes('reorder')) {
    if (snap.lowStock.length === 0 && snap.expiringOrExpired.length === 0) {
      return 'Your inventory is healthy — no low-stock or expiry alerts right now.';
    }
    const parts = [];
    if (snap.lowStock.length > 0) {
      parts.push(
        `Low Stock (${snap.lowStock.length}):\n` +
          snap.lowStock
            .map((p) => `• ${p.name}: ${p.currentStock} ${p.unit} (Min: ${p.minimumStock})`)
            .join('\n')
      );
    }
    if (snap.expiringOrExpired.length > 0) {
      parts.push(
        `Expiry Alerts (${snap.expiringOrExpired.length}):\n` +
          snap.expiringOrExpired
            .map((p) => `• ${p.name}: ${p.isExpired ? 'Expired' : 'Expires'} ${p.expiryDate}`)
            .join('\n')
      );
    }
    return parts.join('\n\n');
  }

  if (q.includes('profit') || q.includes('margin') || q.includes('revenue') || q.includes('sales')) {
    return (
      `Today: ${snap.todaySalesCount} bills, ₹${snap.todayRevenue.toLocaleString('en-IN')} revenue, ₹${snap.todayProfit.toLocaleString('en-IN')} estimated profit.\n` +
      `This Month: ${snap.monthSalesCount} bills, ₹${snap.monthRevenue.toLocaleString('en-IN')} revenue, ₹${snap.monthEstimatedProfit.toLocaleString('en-IN')} estimated profit.`
    );
  }

  return (
    `Inventory: ${snap.totalProducts} active products (${snap.totalStockUnits} total units) worth ₹${snap.inventoryCostValue.toLocaleString('en-IN')} at cost.\n` +
    `Low stock items: ${snap.lowStock.length} · Pending POs: ${snap.pendingPOsCount}\n` +
    `Today's revenue: ₹${snap.todayRevenue.toLocaleString('en-IN')}`
  );
}

const chatWithCopilot = async (req, res) => {
  try {
    const businessId = req.businessId;
    const message = (req.body.message || req.body.query || '').trim();

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'A query or question is required.',
      });
    }

    const snapshot = await buildBusinessContextSnapshot(businessId);

    const prompt = `You are StockSaathi Business Detective and AI Retail Co-Pilot for ${snapshot.businessName}, an Indian Kirana store.
Respond to the shopkeeper's query concisely and directly, grounded ONLY in their actual MongoDB business data below.
Never invent imaginary sales, suppliers, or products. Quote exact numbers in INR (₹) and actual Kirana units.

CURRENT MONGODB STORE DATA:
- Active Products: ${snapshot.totalProducts} (${snapshot.totalStockUnits} total units in stock)
- Total Inventory Value (Cost): ₹${snapshot.inventoryCostValue}
- Potential Sales Value: ₹${snapshot.inventorySellingValue}
- Low Stock Items: ${JSON.stringify(snapshot.lowStock)}
- Out of Stock Items: ${JSON.stringify(snapshot.outOfStock)}
- Expiring/Expired: ${JSON.stringify(snapshot.expiringOrExpired)}
- Today: ${snapshot.todaySalesCount} sales, ₹${snapshot.todayRevenue} revenue, ₹${snapshot.todayProfit} profit
- This Month: ${snapshot.monthSalesCount} sales, ₹${snapshot.monthRevenue} revenue, ₹${snapshot.monthEstimatedProfit} profit
- Top Selling Items (30d): ${JSON.stringify(snapshot.topSellingProducts30d)}
- Slow / Non-Selling Items: ${JSON.stringify(snapshot.nonSellingProducts30d)}
- Active Suppliers: ${snapshot.suppliersCount} (${snapshot.pendingPOsCount} pending POs)
- Supplier Spend: ${JSON.stringify(snapshot.supplierPurchaseSummary)}

USER QUESTION: "${message}"

Give a clean, professional, concise answer. If suggesting reorders, mention exact quantities needed.`;

    const rawGroqKey = (process.env.GROQ_API_KEY || '').trim();
    if (!rawGroqKey || rawGroqKey.includes('your_') || rawGroqKey.length < 10) {
      return res.json({
        success: true,
        answer: deterministicFallbackAnswer(message, snapshot),
        source: 'deterministic_database_copilot',
        configured: false,
      });
    }

    try {
      const { completion, usedModel } = await createGroqCompletionWithFallback({
        messages: [
          {
            role: 'system',
            content: 'You are StockSaathi AI Retail Co-Pilot. Answer shopkeeper questions accurately using their live store metrics.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 450,
      });

      const answer = completion.choices?.[0]?.message?.content?.trim();
      if (!answer) {
        return res.json({
          success: true,
          answer: deterministicFallbackAnswer(message, snapshot),
        });
      }

      return res.json({
        success: true,
        answer,
        aiModel: usedModel,
      });
    } catch (groqErr) {
      console.error('Groq Co-Pilot fallback triggered:', groqErr.message);
      return res.json({
        success: true,
        answer: deterministicFallbackAnswer(message, snapshot),
        fallback: true,
      });
    }
  } catch (error) {
    console.error('Co-Pilot Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong while analyzing your business.',
    });
  }
};

module.exports = { chatWithCopilot, buildBusinessContextSnapshot };
