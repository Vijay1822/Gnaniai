
const express = require('express');
const router = express.Router();

const {
  registerBusiness,
  getBusinesses,
} = require('../controllers/businessController');

router.post('/', registerBusiness);
router.get('/', getBusinesses);

module.exports = router;
