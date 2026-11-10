
const Product = require("../models/Product");
const Sale = require("../models/Sale");

const chatWithCopilot = async (req, res) => {
  try {
    const businessId =
      req.user?.businessId || req.headers["x-business-id"];

    const { message } = req.body;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: "Business ID is required",
      });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a message",
      });
    }

    const query = message.toLowerCase();

    const products = await Product.find({
      businessId,
      isActive: true,
    });

    // LOW STOCK / ATTENTION
    if (
      query.includes("attention") ||
      query.includes("low stock") ||
      query.includes("stock alert")
    ) {
      const lowStockProducts = products.filter(
        (product) =>
          product.currentStock <= product.minimumStock
      );

      const expiringProducts = products.filter(
        (product) =>
          product.trackExpiry &&
          product.expiryDate &&
          new Date(product.expiryDate) <=
            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      );

      if (
        lowStockProducts.length === 0 &&
        expiringProducts.length === 0
      ) {
        return res.json({
          success: true,
          answer:
            "Your inventory looks healthy! No low-stock or expiry alerts were found.",
        });
      }

      let answer = "Here is what needs attention:\n\n";

      if (lowStockProducts.length > 0) {
        answer += "LOW STOCK PRODUCTS:\n";

        lowStockProducts.forEach((product) => {
          answer +=
            `• ${product.name}: ${product.currentStock} ${product.unit} remaining ` +
            `(Minimum: ${product.minimumStock})\n`;
        });
      }

      if (expiringProducts.length > 0) {
        answer += "\nEXPIRY ALERTS:\n";

        expiringProducts.forEach((product) => {
          answer +=
            `• ${product.name}: Expires on ` +
            `${new Date(product.expiryDate).toLocaleDateString()}\n`;
        });
      }

      return res.json({
        success: true,
        answer,
      });
    }

    // STOCKOUT PREDICTION
    if (
      query.includes("stockout") ||
      query.includes("stock out") ||
      query.includes("predict stock")
    ) {
      const riskProducts = products
        .filter(
          (product) =>
            product.currentStock <= product.minimumStock
        )
        .sort(
          (a, b) => a.currentStock - b.currentStock
        );

      if (riskProducts.length === 0) {
        return res.json({
          success: true,
          answer:
            "No products are currently below their minimum stock levels. Continue monitoring your inventory.",
        });
      }

      let answer =
        "STOCKOUT RISK ANALYSIS:\n\n";

      riskProducts.forEach((product) => {
        const risk =
          product.currentStock === 0
            ? "OUT OF STOCK"
            : product.currentStock <=
              product.minimumStock / 2
            ? "HIGH RISK"
            : "MODERATE RISK";

        answer +=
          `• ${product.name}: ${product.currentStock} ${product.unit} — ${risk}\n` +
          `  Suggested restock: ${Math.max(
            0,
            product.minimumStock * 2 -
              product.currentStock
          )} ${product.unit}\n\n`;
      });

      answer +=
        "Note: This is a threshold-based risk estimate. " +
        "A true stockout prediction requires historical sales velocity.";

      return res.json({
        success: true,
        answer,
      });
    }

    // PROFIT ANALYSIS
    if (
      query.includes("profit") ||
      query.includes("margin")
    ) {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const sales = await Sale.find({
        businessId,
        saleDate: { $gte: thirtyDaysAgo },
      });

      const productMap = new Map(
        products.map((product) => [
          product._id.toString(),
          product,
        ])
      );

      let revenue = 0;
      let estimatedCost = 0;

      sales.forEach((sale) => {
        sale.items.forEach((item) => {
          const product = productMap.get(
            item.productId.toString()
          );

          revenue += item.subtotal;

          if (product) {
            estimatedCost +=
              product.costPrice * item.quantity;
          }
        });
      });

      const estimatedProfit = revenue - estimatedCost;

      const profitMargin =
        revenue > 0
          ? (estimatedProfit / revenue) * 100
          : 0;

      return res.json({
        success: true,
        answer:
          `PROFIT ANALYSIS — LAST 30 DAYS\n\n` +
          `Revenue: ₹${revenue.toFixed(2)}\n` +
          `Estimated Cost: ₹${estimatedCost.toFixed(2)}\n` +
          `Estimated Profit: ₹${estimatedProfit.toFixed(2)}\n` +
          `Profit Margin: ${profitMargin.toFixed(2)}%\n\n` +
          "Note: This estimate uses current product cost prices.",
      });
    }

    // INVENTORY SUMMARY
    if (
      query.includes("inventory") ||
      query.includes("stock") ||
      query.includes("products")
    ) {
      const totalProducts = products.length;

      const inventoryCostValue = products.reduce(
        (total, product) =>
          total +
          product.currentStock * product.costPrice,
        0
      );

      const inventorySellingValue = products.reduce(
        (total, product) =>
          total +
          product.currentStock * product.sellingPrice,
        0
      );

      const lowStockCount = products.filter(
        (product) =>
          product.currentStock <= product.minimumStock
      ).length;

      return res.json({
        success: true,
        answer:
          `INVENTORY SUMMARY\n\n` +
          `Active Products: ${totalProducts}\n` +
          `Low Stock Products: ${lowStockCount}\n` +
          `Inventory Cost Value: ₹${inventoryCostValue.toFixed(2)}\n` +
          `Potential Selling Value: ₹${inventorySellingValue.toFixed(2)}`,
      });
    }

    // FALLBACK
    return res.json({
      success: true,
      answer:
        "I can help you with:\n\n" +
        "• What needs attention?\n" +
        "• Predict stockouts\n" +
        "• Analyze my profit\n" +
        "• Show inventory summary\n\n" +
        "Please try one of these queries.",
    });
  } catch (error) {
    console.error("Co-Pilot Error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while analyzing your business.",
    });
  }
};

module.exports = { chatWithCopilot };
