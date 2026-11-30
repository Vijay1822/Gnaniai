const express = require('express');
const router = express.Router();

const {
  initDemoBusiness,
  registerBusiness,
  getBusinesses,
  getBusinessById,
  updateBusiness,
  resetDemoBusinessData,
} = require('../controllers/businessController');

router.get('/demo', initDemoBusiness);
router.post('/demo/init', initDemoBusiness);
router.get('/init', initDemoBusiness);
router.post('/init', initDemoBusiness);
router.post('/', registerBusiness);
router.get('/', getBusinesses);
router.get('/:id', getBusinessById);
router.put('/:id', updateBusiness);
router.post('/:id/reset-demo', resetDemoBusinessData);

module.exports = router;
