
const express = require("express");
const router = express.Router();

const Product = require("../models/Product");
const Sale = require("../models/Sale");

// BUSINESS DETECTIVE ANALYSIS
router.get("/", async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({
        message: "Business ID is required",
      });
    }

    // Fetch inventory and sales for this business
    const products = await Product.find({ businessId });
    const sales = await Sale.find({ businessId }).sort({
      saleDate: -1,
    });

    // Inventory analytics
    const totalProducts = products.length;

    const lowStockProducts = products.filter(
      (product) => product.currentStock <= product.minimumStock
    );

    const inventoryCostValue = products.reduce(
      (total, product) =>
        total + product.currentStock * product.costPrice,
      0
    );

    const potentialSalesValue = products.reduce(
      (total, product) =>
        total + product.currentStock * product.sellingPrice,
      0
    );

    // Sales analytics
    const totalRevenue = sales.reduce(
      (total, sale) => total + sale.totalAmount,
      0
    );

    const totalTransactions = sales.length;

    const averageBillValue =
      totalTransactions > 0
        ? totalRevenue / totalTransactions
        : 0;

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

        productSales[productId].unitsSold += item.quantity;
        productSales[productId].revenue += item.subtotal;
      });
    });

    const bestSellingProducts = Object.values(productSales)
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 5);

    // Create data-driven recommendations
    const recommendations = [];

    if (lowStockProducts.length > 0) {
      recommendations.push({
        type: "warning",
        title: "Inventory needs attention",
        description: `${lowStockProducts.length} products are at or below their minimum stock level.`,
        action: "Review your restock recommendations.",
      });
    }

    if (totalTransactions === 0) {
      recommendations.push({
        type: "info",
        title: "Start tracking sales",
        description:
          "No completed sales have been recorded yet.",
        action:
          "Use the Sales & Billing module to record transactions.",
      });
    } else {
      recommendations.push({
        type: "success",
        title: "Sales activity recorded",
        description: `${totalTransactions} transactions generated ₹${totalRevenue.toLocaleString("en-IN")} in revenue.`,
        action:
          "Review your sales history to understand payment and revenue patterns.",
      });
    }

    if (bestSellingProducts.length > 0) {
      const topProduct = bestSellingProducts[0];

      recommendations.push({
        type: "success",
        title: "Your leading product",
        description: `${topProduct.productName} has sold ${topProduct.unitsSold} units.`,
        action:
          "Monitor its stock level to avoid missing future sales.",
      });
    }

    if (inventoryCostValue > 0 && totalRevenue === 0) {
      recommendations.push({
        type: "info",
        title: "Inventory capital is invested",
        description: `₹${inventoryCostValue.toLocaleString("en-IN")} is currently tied up in inventory at cost.`,
        action:
          "Begin recording sales to measure inventory movement.",
      });
    }

    res.status(200).json({
      summary: {
        totalProducts,
        lowStockCount: lowStockProducts.length,
        inventoryCostValue,
        potentialSalesValue,
        totalRevenue,
        totalTransactions,
        averageBillValue,
      },

      lowStockProducts: lowStockProducts.map((product) => ({
        _id: product._id,
        name: product.name,
        currentStock: product.currentStock,
        minimumStock: product.minimumStock,
        unit: product.unit,
      })),

      bestSellingProducts,

      recommendations,

      generatedAt: new Date(),
    });
  } catch (error) {
    console.error("Business Detective Error:", error);

    res.status(500).json({
      message: "Failed to analyze business",
      error: error.message,
    });
  }
});

module.exports = router;
