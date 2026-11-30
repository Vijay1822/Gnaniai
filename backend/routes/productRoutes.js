const express = require('express');
const router = express.Router();

const {
  addProduct,
  importProducts,
  getProducts,
  updateProduct,
  deleteProduct,
  performStockOperation,
  getInventoryTransactions,
  undoTransactionEndpoint,
  getInventoryAlerts,
  getLowStockProducts,
} = require('../controllers/productController');

router.post('/', addProduct);
router.post('/import', importProducts);
router.get('/', getProducts);
router.get('/low-stock', getLowStockProducts);
router.get('/alerts', getInventoryAlerts);
router.get('/transactions', getInventoryTransactions);
router.post('/transactions/undo', undoTransactionEndpoint);
router.post('/:id/stock', performStockOperation);
router.put('/:id', updateProduct);
router.delete('/:id', deleteProduct);

module.exports = router;
