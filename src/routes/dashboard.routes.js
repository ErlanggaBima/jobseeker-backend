const express = require('express');
const DashboardController = require('../controllers/DashboardController');
const jwtAuth = require('../middlewares/jwtAuth');
const authorizeRoles = require('../middlewares/rbac');

const router = express.Router();

router.get('/dashboard/admin', jwtAuth, authorizeRoles('SUPER_ADMIN'), DashboardController.getAdmin);
router.get('/dashboard/merchant', jwtAuth, authorizeRoles('MERCHANT'), DashboardController.getMerchant);

module.exports = router;
