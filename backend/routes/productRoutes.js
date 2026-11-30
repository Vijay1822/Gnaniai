const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/auth');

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

router.post('/', optionalAuth, addProduct);
router.post('/import', optionalAuth, importProducts);
router.get('/', optionalAuth, getProducts);
router.get('/low-stock', optionalAuth, getLowStockProducts);
router.get('/alerts', optionalAuth, getInventoryAlerts);
router.get('/transactions', optionalAuth, getInventoryTransactions);
router.post('/transactions/undo', optionalAuth, undoTransactionEndpoint);
router.post('/:id/stock', optionalAuth, performStockOperation);
router.put('/:id', optionalAuth, updateProduct);
router.delete('/:id', optionalAuth, deleteProduct);

module.exports = router;
