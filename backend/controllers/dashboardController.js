const mongoose = require('mongoose');
const Business = require('../models/Business');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const PurchaseOrder = require('../models/PurchaseOrder');
const InventoryTransaction = require('../models/InventoryTransaction');
const { roundQuantity } = require('../utils/unitUtils');

function computeSaleProfit(sale, productCostMap) {
  if (
    sale.estimatedProfit !== null &&
    sale.estimatedProfit !== undefined &&
    Number.isFinite(Number(sale.estimatedProfit))
  ) {
    return { profit: Number(sale.estimatedProfit), hasCostData: true };
  }

  let hasCost = true;
  let totalCost = 0;

  for (const item of sale.items || []) {
    const itemCost =
      item.costPrice !== null && item.costPrice !== undefined
        ? Number(item.costPrice)
        : productCostMap.get(String(item.productId));

    if (itemCost === undefined || itemCost === null || !Number.isFinite(itemCost)) {
      hasCost = false;
      break;
    }
    totalCost += itemCost * Number(item.quantity || 0);
  }

  if (!hasCost) {
    return { profit: null, hasCostData: false };
  }

  return {
    profit: roundQuantity((sale.totalAmount || 0) - totalCost),
    hasCostData: true,
  };
}

function buildRevenueSeries(completedSales, period) {
  const now = new Date();

  if (period === 'Today' || period === 'today') {
    // Generate 2-hour interval time buckets for today (8 AM to 10 PM)
    const hours = [8, 10, 12, 14, 16, 18, 20, 22];
    const buckets = hours.map((h) => {
      const label = h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`;
      return { hour: h, label, sales: 0 };
    });

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const todaySales = completedSales.filter((s) => {
      const d = new Date(s.saleDate);
      return d >= startOfToday && d <= endOfToday;
    });

    for (const s of todaySales) {
      const d = new Date(s.saleDate);
      const h = d.getHours();
      // Find closest or containing bucket
      const bucket = buckets.reduce((prev, curr) =>
        Math.abs(curr.hour - h) < Math.abs(prev.hour - h) ? curr : prev
      );
      if (bucket) {
        bucket.sales = roundQuantity(bucket.sales + (s.totalAmount || 0));
      }
    }

    return buckets.map((b) => ({
      day: b.label,
      label: b.label,
      date: b.label,
      sales: b.sales,
      revenue: b.sales,
    }));
  }

  if (period === 'This year' || period === 'year') {
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        sales: 0,
      });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    for (const s of completedSales) {
      const d = new Date(s.saleDate);
      const bucket = map.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (bucket) bucket.sales = roundQuantity(bucket.sales + (s.totalAmount || 0));
    }
    return months.map((m) => ({
      day: m.label,
      label: m.label,
      date: m.key,
      sales: m.sales,
      revenue: m.sales,
    }));
  }

  const daysCount = period === 'This month' || period === 'month' ? 30 : 7;
  const days = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const key = d.toISOString().slice(0, 10);
    const label =
      daysCount === 7
        ? d.toLocaleDateString('en-IN', { weekday: 'short' })
        : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    days.push({ key, label, sales: 0 });
  }

  const map = new Map(days.map((d) => [d.key, d]));
  for (const s of completedSales) {
    const d = new Date(s.saleDate);
    d.setHours(0, 0, 0, 0);
    const bucket = map.get(d.toISOString().slice(0, 10));
    if (bucket) bucket.sales = roundQuantity(bucket.sales + (s.totalAmount || 0));
  }

  return days.map((d) => ({
    day: d.label,
    label: d.label,
    date: d.key,
    sales: d.sales,
    revenue: d.sales,
  }));
}

exports.getDashboardAnalytics = async (req, res) => {
  try {
    const businessId =
      req.query.businessId ||
      req.user?.businessId ||
      req.headers['x-business-id'];

    const period = req.query.period || 'This week';

    if (!businessId || !mongoose.Types.ObjectId.isValid(businessId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid Business ID is required',
      });
    }

    const business = await Business.findById(businessId);
    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found',
      });
    }

    const alertDays = business.expiryAlertDays || 30;
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const expiryCutoff = new Date(startOfToday);
    expiryCutoff.setDate(expiryCutoff.getDate() + alertDays);

    const [products, completedSales, pendingPOs, recentTransactions] =
      await Promise.all([
        Product.find({ businessId, isActive: { $ne: false } })
          .populate('supplierId', 'name')
          .sort({ updatedAt: -1 }),
        Sale.find({ businessId, status: 'completed' }).sort({ saleDate: -1 }),
        PurchaseOrder.find({
          businessId,
          status: { $in: ['Draft', 'Ordered', 'Partially Received'] },
        }).sort({ createdAt: -1 }),
        InventoryTransaction.find({ businessId })
          .sort({ createdAt: -1 })
          .limit(10),
      ]);

    const productCostMap = new Map(
      products.map((p) => [
        String(p._id),
        p.costPrice !== null && p.costPrice !== undefined ? Number(p.costPrice) : null,
      ])
    );

    const totalProducts = products.length;
    const totalStockQuantity = roundQuantity(
      products.reduce((sum, p) => sum + Number(p.currentStock || 0), 0)
    );
    const totalInventoryCostValue = roundQuantity(
      products.reduce(
        (sum, p) => sum + Number(p.currentStock || 0) * Number(p.costPrice || 0),
        0
      )
    );
    const totalInventorySalesValue = roundQuantity(
      products.reduce(
        (sum, p) => sum + Number(p.currentStock || 0) * Number(p.sellingPrice || 0),
        0
      )
    );

    const outOfStockProducts = products.filter((p) => Number(p.currentStock || 0) <= 0);
    const lowStockProducts = products.filter(
      (p) =>
        Number(p.currentStock || 0) > 0 &&
        Number(p.currentStock || 0) <= Number(p.minimumStock || 0)
    );
    const healthyStockCount = Math.max(
      0,
      totalProducts - outOfStockProducts.length - lowStockProducts.length
    );

    const expiredProducts = [];
    const expiringProducts = [];
    for (const p of products) {
      if (!p.trackExpiry || !p.expiryDate) continue;
      const exp = new Date(p.expiryDate);
      if (exp < startOfToday) {
        expiredProducts.push(p);
      } else if (exp <= expiryCutoff) {
        expiringProducts.push(p);
      }
    }

    // Time windows
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const startOfYear = new Date(now.getFullYear(), 0, 1);

    // Filter sales according to requested period
    let periodSales = completedSales;
    if (period === 'Today' || period === 'today') {
      periodSales = completedSales.filter((s) => {
        const d = new Date(s.saleDate);
        return d >= startOfToday && d <= endOfToday;
      });
    } else if (period === 'This week' || period === 'week') {
      periodSales = completedSales.filter((s) => new Date(s.saleDate) >= sevenDaysAgo);
    } else if (period === 'This month' || period === 'month') {
      periodSales = completedSales.filter((s) => new Date(s.saleDate) >= startOfMonth);
    } else if (period === 'This year' || period === 'year') {
      periodSales = completedSales.filter((s) => new Date(s.saleDate) >= startOfYear);
    }

    const periodRevenue = roundQuantity(
      periodSales.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );
    const periodTransactions = periodSales.length;

    let periodProfitSum = 0;
    let periodProfitHasCost = periodSales.length > 0;
    for (const s of periodSales) {
      const { profit, hasCostData } = computeSaleProfit(s, productCostMap);
      if (!hasCostData) {
        periodProfitHasCost = false;
      } else {
        periodProfitSum += profit;
      }
    }
    const periodProfit = periodProfitHasCost ? roundQuantity(periodProfitSum) : 0;

    // Period payment collections
    const periodCashCollections = roundQuantity(
      periodSales
        .filter((s) => (s.paymentMethod || 'Cash').toLowerCase() === 'cash')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );
    const periodUpiCollections = roundQuantity(
      periodSales
        .filter((s) => (s.paymentMethod || '').toLowerCase() === 'upi')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );
    const periodCreditSalesTotal = roundQuantity(
      periodSales
        .filter((s) => (s.paymentMethod || '').toLowerCase() === 'credit')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );

    // All-time payment collections & total outstanding Khata udhaar
    const allTimeCashCollections = roundQuantity(
      completedSales
        .filter((s) => (s.paymentMethod || 'Cash').toLowerCase() === 'cash')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );
    const allTimeUpiCollections = roundQuantity(
      completedSales
        .filter((s) => (s.paymentMethod || '').toLowerCase() === 'upi')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );
    const allTimeCreditSalesTotal = roundQuantity(
      completedSales
        .filter((s) => (s.paymentMethod || '').toLowerCase() === 'credit')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );

    // Today's sales & profit
    const todaySales = completedSales.filter((s) => {
      const d = new Date(s.saleDate);
      return d >= startOfToday && d <= endOfToday;
    });
    const todayRevenue = roundQuantity(
      todaySales.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );

    let todayProfitSum = 0;
    let todayProfitHasCost = todaySales.length > 0;
    for (const s of todaySales) {
      const { profit, hasCostData } = computeSaleProfit(s, productCostMap);
      if (!hasCostData) {
        todayProfitHasCost = false;
      } else {
        todayProfitSum += profit;
      }
    }
    const todayProfit = todayProfitHasCost ? roundQuantity(todayProfitSum) : null;

    // Month & total sales & profit
    const monthSales = completedSales.filter(
      (s) => new Date(s.saleDate) >= startOfMonth
    );
    const monthRevenue = roundQuantity(
      monthSales.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
    );

    let totalRevenue = 0;
    let totalProfitSum = 0;
    let totalProfitHasCost = completedSales.length > 0;
    for (const s of completedSales) {
      totalRevenue += Number(s.totalAmount || 0);
      const { profit, hasCostData } = computeSaleProfit(s, productCostMap);
      if (!hasCostData) {
        totalProfitHasCost = false;
      } else {
        totalProfitSum += profit;
      }
    }
    totalRevenue = roundQuantity(totalRevenue);
    const totalProfit = totalProfitHasCost ? roundQuantity(totalProfitSum) : null;
    const totalTransactions = completedSales.length;
    const averageOrderValue =
      periodTransactions > 0
        ? roundQuantity(periodRevenue / periodTransactions)
        : totalTransactions > 0
        ? roundQuantity(totalRevenue / totalTransactions)
        : 0;

    const revenueSeries = buildRevenueSeries(completedSales, period);
    const periodRevenueTotal = roundQuantity(
      revenueSeries.reduce((sum, point) => sum + point.sales, 0)
    );

    // Top Detective insight from real DB records
    let topInsight = null;
    if (outOfStockProducts.length > 0) {
      topInsight = {
        tag: 'STOCKOUT ALERT',
        priority: 'Critical',
        title: `${outOfStockProducts.length} product${outOfStockProducts.length > 1 ? 's' : ''} out of stock`,
        description: `${outOfStockProducts
          .slice(0, 3)
          .map((p) => p.name)
          .join(', ')} currently have zero stock available.`,
        impactLabel: 'Lost sales risk',
        impactValue: `${outOfStockProducts.length} SKUs`,
        targetPage: 'Inventory Intelligence',
      };
    } else if (expiredProducts.length > 0 || expiringProducts.length > 0) {
      const count = expiredProducts.length + expiringProducts.length;
      const valueAtRisk = roundQuantity(
        [...expiredProducts, ...expiringProducts].reduce(
          (s, p) => s + Number(p.currentStock || 0) * Number(p.costPrice || 0),
          0
        )
      );
      topInsight = {
        tag: 'EXPIRY ALERT',
        priority: expiredProducts.length > 0 ? 'High priority' : 'Attention',
        title: `${count} product${count > 1 ? 's' : ''} expired or expiring soon`,
        description: `${expiredProducts.length} already expired, ${expiringProducts.length} expiring within ${alertDays} days.`,
        impactLabel: 'Inventory cost at risk',
        impactValue: `₹${valueAtRisk.toLocaleString('en-IN')}`,
        targetPage: 'Demand Radar',
      };
    } else if (lowStockProducts.length > 0) {
      const estCost = roundQuantity(
        lowStockProducts.reduce((sum, p) => {
          const target = p.targetStock > 0 ? p.targetStock : p.minimumStock * 2;
          const need = Math.max(0, target - p.currentStock);
          return sum + need * (p.costPrice || 0);
        }, 0)
      );
      topInsight = {
        tag: 'REORDER ALERT',
        priority: 'High priority',
        title: `${lowStockProducts.length} low-stock item${lowStockProducts.length > 1 ? 's' : ''} need restocking`,
        description: `${lowStockProducts
          .slice(0, 3)
          .map((p) => `${p.name} (${p.currentStock} ${p.unit})`)
          .join(', ')} are below minimum stock.`,
        impactLabel: 'Est. reorder budget',
        impactValue: `₹${estCost.toLocaleString('en-IN')}`,
        targetPage: 'Suppliers & Procurement',
      };
    } else {
      topInsight = {
        tag: 'INVENTORY HEALTHY',
        priority: 'Normal',
        title: 'All stocked products are above minimum thresholds',
        description: `Monitoring ${totalProducts} active products worth ₹${totalInventoryCostValue.toLocaleString('en-IN')} at cost.`,
        impactLabel: 'Retail value',
        impactValue: `₹${totalInventorySalesValue.toLocaleString('en-IN')}`,
        targetPage: 'Business Detective',
      };
    }

    const totalAlertsCount =
      outOfStockProducts.length +
      lowStockProducts.length +
      expiredProducts.length +
      expiringProducts.length;

    return res.status(200).json({
      success: true,
      business: {
        _id: business._id,
        businessName: business.businessName,
        ownerName: business.ownerName,
        preferredLanguage: business.preferredLanguage,
        currency: business.currency,
      },
      analytics: {
        totalProducts,
        totalStockQuantity,
        inventoryValue: totalInventoryCostValue,
        totalInventoryCostValue,
        totalInventorySalesValue,
        healthyStockCount,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        expiredCount: expiredProducts.length,
        expiringCount: expiringProducts.length,
        totalAlertsCount,

        // Period-specific Metrics (synced to UI Period: Today / This week / This month)
        period,
        totalSalesRevenue: periodRevenue,
        totalRevenue: periodRevenue,
        periodRevenueTotal: periodRevenue,
        totalTransactionsCount: periodTransactions,
        totalTransactions: periodTransactions,
        totalProfitEstimate: periodProfit,
        totalProfit: periodProfit,
        periodProfit,
        periodProfitHasCostData: periodProfitHasCost,
        averageOrderValue,

        // Payment Collections Breakdown for the Period & Store
        cashCollections: periodCashCollections > 0 || periodSales.length > 0 ? periodCashCollections : allTimeCashCollections,
        upiCollections: periodUpiCollections > 0 || periodSales.length > 0 ? periodUpiCollections : allTimeUpiCollections,
        creditSalesTotal: allTimeCreditSalesTotal, // Cumulative customer udhaar pending collection
        periodCreditSalesTotal,
        allTimeCashCollections,
        allTimeUpiCollections,
        allTimeCreditSalesTotal,

        // All-Time Summary Totals
        allTimeRevenue: totalRevenue,
        allTimeTransactions: completedSales.length,
        allTimeProfit: totalProfit,

        // Today & Month breakdown
        todaySalesCount: todaySales.length,
        todayRevenue,
        todayProfit,
        todayProfitHasCostData: todayProfitHasCost,
        monthRevenue,
        monthSalesCount: monthSales.length,
        pendingPurchaseOrdersCount: pendingPOs.length,
      },
      revenueSeries,
      topInsight,
      lowStockProducts: [...outOfStockProducts, ...lowStockProducts].slice(0, 8),
      expiringProducts: [...expiredProducts, ...expiringProducts].slice(0, 8),
      pendingPurchaseOrders: pendingPOs.slice(0, 5),
      recentSales: completedSales.slice(0, 5),
      recentTransactions: completedSales.slice(0, 5),
      recentInventoryChanges: recentTransactions,
    });
  } catch (error) {
    console.error('Dashboard analytics error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard analytics',
    });
  }
};
