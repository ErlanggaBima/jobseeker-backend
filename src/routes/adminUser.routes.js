const express = require('express');
const UserMgmtController = require('../controllers/UserMgmtController');
const jwtAuth = require('../middlewares/jwtAuth');
const authorizeRoles = require('../middlewares/rbac');

const router = express.Router();

router.get('/admin/users', jwtAuth, authorizeRoles('SUPER_ADMIN'), UserMgmtController.listUsers);
router.post('/admin/users', jwtAuth, authorizeRoles('SUPER_ADMIN'), UserMgmtController.createUser);
router.patch('/admin/users/:id', jwtAuth, authorizeRoles('SUPER_ADMIN'), UserMgmtController.updateUser);
router.delete('/admin/users/:id', jwtAuth, authorizeRoles('SUPER_ADMIN'), UserMgmtController.softDeleteUser);
router.patch('/admin/merchants/:id/validation', jwtAuth, authorizeRoles('SUPER_ADMIN'), UserMgmtController.validateMerchant);

module.exports = router;
