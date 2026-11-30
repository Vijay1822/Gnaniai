const express = require('express');
const router = express.Router();

const Product = require('../models/Product');
const Sale = require('../models/Sale');
const PurchaseOrder = require('../models/PurchaseOrder');
const { roundQuantity } = require('../utils/unitUtils');

// BUSINESS DETECTIVE ANALYSIS
router.get('/', async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({
        message: 'Business ID is required',
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in30Days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [products, sales, pendingPOs] = await Promise.all([
      Product.find({ businessId, isActive: { $ne: false } }),
      Sale.find({ businessId, status: 'completed' }).sort({ saleDate: -1 }),
      PurchaseOrder.find({
        businessId,
        status: { $in: ['Draft', 'Ordered', 'Partially Received'] },
      }),
    ]);

    const totalProducts = products.length;

    const lowStockProducts = products.filter(
      (product) => product.currentStock <= product.minimumStock
    );
    const outOfStockProducts = products.filter(
      (product) => product.currentStock <= 0
    );
    const expiredOrExpiring = products.filter(
      (p) => p.trackExpiry && p.expiryDate && new Date(p.expiryDate) <= in30Days
    );

    const inventoryCostValue = roundQuantity(
      products.reduce(
        (total, product) =>
          total + Number(product.currentStock || 0) * Number(product.costPrice || 0),
        0
      )
    );

    const potentialSalesValue = roundQuantity(
      products.reduce(
        (total, product) =>
          total + Number(product.currentStock || 0) * Number(product.sellingPrice || 0),
        0
      )
    );

    const totalRevenue = roundQuantity(
      sales.reduce((total, sale) => total + Number(sale.totalAmount || 0), 0)
    );

    const totalEstimatedProfit = roundQuantity(
      sales.reduce((total, sale) => total + Number(sale.estimatedProfit || 0), 0)
    );

    const totalTransactions = sales.length;
    const averageBillValue =
      totalTransactions > 0 ? roundQuantity(totalRevenue / totalTransactions) : 0;

    // Best-selling product calculation
    const productSales = {};
    sales.forEach((sale) => {
      sale.items.forEach((item) => {
        const productId = item.productId.toString();
        if (!productSales[productId]) {
          productSales[productId] = {
            productId,
            productName: item.productName,
            unitsSold: 0,
            revenue: 0,
          };
        }
        productSales[productId].unitsSold = roundQuantity(
          productSales[productId].unitsSold + item.quantity
        );
        productSales[productId].revenue = roundQuantity(
          productSales[productId].revenue + item.subtotal
        );
      });
    });

    const bestSellingProducts = Object.values(productSales)
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 5);

    const soldIds = new Set(Object.keys(productSales));
    const slowMovingProducts = products
      .filter((p) => !soldIds.has(String(p._id)) && p.currentStock > 0)
      .slice(0, 5)
      .map((p) => ({
        _id: p._id,
        name: p.name,
        currentStock: p.currentStock,
        unit: p.unit,
        tiedCapital: roundQuantity(p.currentStock * (p.costPrice || 0)),
      }));

    // Create data-driven recommendations
    const recommendations = [];

    if (outOfStockProducts.length > 0) {
      recommendations.push({
        type: 'warning',
        title: `${outOfStockProducts.length} out-of-stock item(s)`,
        description: `${outOfStockProducts.map((p) => p.name).join(', ')} cannot be billed until restocked.`,
        action: 'Create a purchase order immediately in Suppliers & Procurement.',
        targetPage: 'Suppliers & Procurement',
      });
    }

    if (lowStockProducts.length > 0) {
      recommendations.push({
        type: 'warning',
        title: 'Inventory needs replenishment',
        description: `${lowStockProducts.length} products are at or below their minimum stock level.`,
        action: 'Review your restock recommendations or raise a PO.',
        targetPage: 'Demand Radar',
      });
    }

    if (expiredOrExpiring.length > 0) {
      recommendations.push({
        type: 'warning',
        title: `${expiredOrExpiring.length} product(s) near expiry or expired`,
        description: `${expiredOrExpiring.map((p) => p.name).join(', ')} require immediate clearance or removal.`,
        action: 'Inspect expiry dates in Demand Radar.',
        targetPage: 'Demand Radar',
      });
    }

    if (totalTransactions === 0) {
      recommendations.push({
        type: 'info',
        title: 'Start tracking sales',
        description: 'No completed sales have been recorded yet.',
        action: 'Use Sales & POS or Voice AI to create your first bill.',
        targetPage: 'Sales & POS',
      });
    } else {
      recommendations.push({
        type: 'success',
        title: 'Sales performance recorded',
        description: `${totalTransactions} completed bills generated ₹${totalRevenue.toLocaleString('en-IN')} revenue (est. profit ₹${totalEstimatedProfit.toLocaleString('en-IN')}).`,
        action: 'Review sales history & margins.',
        targetPage: 'Sales & POS',
      });
    }

    if (bestSellingProducts.length > 0) {
      const topProduct = bestSellingProducts[0];
      recommendations.push({
        type: 'success',
        title: 'Leading product by volume',
        description: `${topProduct.productName} leads with ${topProduct.unitsSold} units sold (₹${topProduct.revenue.toLocaleString('en-IN')}).`,
        action: 'Ensure target stock stays replenished.',
        targetPage: 'Inventory Intelligence',
      });
    }

    if (pendingPOs.length > 0) {
      recommendations.push({
        type: 'info',
        title: `${pendingPOs.length} pending purchase order(s)`,
        description: 'Open supplier orders are awaiting delivery.',
        action: 'Receive delivered goods in Suppliers & Procurement.',
        targetPage: 'Suppliers & Procurement',
      });
    }

    return res.status(200).json({
      summary: {
        totalProducts,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        expiringCount: expiredOrExpiring.length,
        inventoryCostValue,
        potentialSalesValue,
        totalRevenue,
        totalEstimatedProfit,
        totalTransactions,
        averageBillValue,
        pendingPOCount: pendingPOs.length,
      },
      lowStockProducts: lowStockProducts.map((product) => ({
        _id: product._id,
        name: product.name,
        currentStock: product.currentStock,
        minimumStock: product.minimumStock,
        unit: product.unit,
      })),
      bestSellingProducts,
      slowMovingProducts,
      recommendations,
      generatedAt: new Date(),
    });
  } catch (error) {
    console.error('Business Detective Error:', error);
    return res.status(500).json({
      message: 'Failed to analyze business',
      error: error.message,
    });
  }
});

module.exports = router;
