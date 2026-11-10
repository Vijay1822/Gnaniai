
const express = require('express');
const router = express.Router();

const {
  addProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  getLowStockProducts,
} = require('../controllers/productController');

router.post('/', addProduct);
router.get('/', getProducts);
router.get('/low-stock', getLowStockProducts);
router.put('/:id', updateProduct);
router.delete('/:id', deleteProduct);

module.exports = router;
