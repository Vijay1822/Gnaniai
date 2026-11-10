

const Sale = require("../models/Sale");
const Product = require("../models/Product");

exports.getDashboardAnalytics = async (req, res) => {
  try {
    const businessId =
      req.user?.businessId || req.headers["x-business-id"];

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: "Business ID is required",
      });
    }

    const today = new Date();

    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    const sales = await Sale.find({
      businessId,
      saleDate: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    const totalRevenue = sales.reduce(
      (sum, sale) => sum + (sale.totalAmount || 0),
      0
    );

    const totalTransactions = sales.length;

    const averageOrderValue =
      totalTransactions > 0
        ? totalRevenue / totalTransactions
        : 0;

    const products = await Product.find({
      businessId,
      isActive: true,
    });

    const inventoryValue = products.reduce(
      (sum, product) =>
        sum +
        (product.currentStock || 0) *
          (product.sellingPrice || 0),
      0
    );

    res.status(200).json({
      success: true,
      analytics: {
        totalRevenue,
        totalTransactions,
        averageOrderValue,
        inventoryValue,
      },
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard analytics",
    });
  }
};
