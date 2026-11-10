
const Product = require('../models/Product');

// Add a new product
const addProduct = async (req, res) => {
  try {
    const {
      businessId,
      name,
      sku,
      category,
      unit,
      costPrice,
      sellingPrice,
      currentStock,
      minimumStock,
      expiryDate,
      trackExpiry,
    } = req.body;

    if (!businessId || !name || !sku || costPrice == null || sellingPrice == null) {
      return res.status(400).json({
        success: false,
        message: 'Business ID, name, SKU, cost price, and selling price are required',
      });
    }

    const product = await Product.create({
      businessId,
      name,
      sku,
      category,
      unit,
      costPrice,
      sellingPrice,
      currentStock,
      minimumStock,
      expiryDate,
      trackExpiry,
    });

    res.status(201).json({
      success: true,
      message: 'Product added successfully',
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This SKU already exists for this business',
      });
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all products for a business
const getProducts = async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: 'Business ID is required',
      });
    }

    const products = await Product.find({ businessId }).sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update a product
const updateProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete a product
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get low-stock products
const getLowStockProducts = async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: 'Business ID is required',
      });
    }

    const products = await Product.find({
      businessId,
      $expr: {
        $lte: ['$currentStock', '$minimumStock'],
      },
    }).sort({ currentStock: 1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  addProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  getLowStockProducts,
};
