
const express = require("express");
const router = express.Router();

const Sale = require("../models/Sale");
const Product = require("../models/Product");

// CREATE A SALE
router.post("/", async (req, res) => {
  try {
    const {
      businessId,
      items,
      paymentMethod,
      customerName,
    } = req.body;

    if (!businessId || !items || items.length === 0) {
      return res.status(400).json({
        message: "Business ID and sale items are required",
      });
    }

    // Validate products and stock availability first
    const validatedItems = [];

    for (const item of items) {
      const product = await Product.findOne({
        _id: item.productId,
        businessId,
      });

      if (!product) {
        return res.status(404).json({
          message: `Product not found: ${item.productId}`,
        });
      }

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return res.status(400).json({
          message: "Quantity must be a positive integer",
        });
      }

      if (product.currentStock < item.quantity) {
        return res.status(400).json({
          message: `Insufficient stock for ${product.name}`,
        });
      }

      validatedItems.push({
        product,
        quantity: item.quantity,
      });
    }

    // Calculate bill using database selling prices
    const saleItems = validatedItems.map(({ product, quantity }) => ({
      productId: product._id,
      productName: product.name,
      quantity,
      price: product.sellingPrice,
      subtotal: quantity * product.sellingPrice,
    }));

    const totalAmount = saleItems.reduce(
      (total, item) => total + item.subtotal,
      0
    );

    // Deduct stock
    for (const { product, quantity } of validatedItems) {
      product.currentStock -= quantity;
      await product.save();
    }

    // Save sale
    const sale = await Sale.create({
      businessId,
      items: saleItems,
      totalAmount,
      paymentMethod: paymentMethod || "Cash",
      customerName: customerName || "Walk-in Customer",
    });

    res.status(201).json({
      message: "Sale completed successfully",
      sale,
    });
  } catch (error) {
    console.error("Sales Error:", error);

    res.status(500).json({
      message: "Failed to process sale",
      error: error.message,
    });
  }
});

/* GET SALES HISTORY */
router.get("/", async (req, res) => {
  try {
    const { businessId, paymentMethod, startDate, endDate } = req.query;

    if (!businessId) {
      return res.status(400).json({
        message: "Business ID is required",
      });
    }

    const filter = { businessId };

    if (paymentMethod && paymentMethod !== "All") {
      filter.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      filter.saleDate = {};

      if (startDate) {
        filter.saleDate.$gte = new Date(startDate);
      }

      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.saleDate.$lte = end;
      }
    }

    const sales = await Sale.find(filter).sort({ saleDate: -1 });

    res.status(200).json(sales);
  } catch (error) {
    console.error("Sales History Error:", error);

    res.status(500).json({
      message: "Failed to fetch sales history",
      error: error.message,
    });
  }
});

module.exports = router;
    