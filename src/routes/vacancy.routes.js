const express = require('express');
const VacancyController = require('../controllers/VacancyController');
const jwtAuth = require('../middlewares/jwtAuth');
const { optionalJwtAuth } = require('../middlewares/jwtAuth');
const authorizeRoles = require('../middlewares/rbac');
const merchantVerifiedGuard = require('../middlewares/merchantVerifiedGuard');

const router = express.Router();

// Public & Seeker routes (register /vacancies/saved before /vacancies/:id)
router.get('/vacancies', optionalJwtAuth, VacancyController.listPublic);
router.get('/vacancies/saved', jwtAuth, authorizeRoles('JOB_SEEKER'), VacancyController.listSaved);
router.post('/vacancies/:id/bookmark', jwtAuth, authorizeRoles('JOB_SEEKER'), VacancyController.bookmark);
router.delete('/vacancies/:id/bookmark', jwtAuth, authorizeRoles('JOB_SEEKER'), VacancyController.unbookmark);
router.get('/vacancies/:id', optionalJwtAuth, VacancyController.getDetail);

// Merchant routes
router.get('/merchant/vacancies', jwtAuth, authorizeRoles('MERCHANT'), VacancyController.listMerchant);
router.post(
  '/merchant/vacancies',
  jwtAuth,
  authorizeRoles('MERCHANT'),
  merchantVerifiedGuard,
  VacancyController.createMerchant
);
router.put('/merchant/vacancies/:id', jwtAuth, authorizeRoles('MERCHANT'), VacancyController.updateMerchant);
router.delete('/merchant/vacancies/:id', jwtAuth, authorizeRoles('MERCHANT'), VacancyController.deleteMerchant);

// Super Admin moderation routes
router.get('/admin/vacancies', jwtAuth, authorizeRoles('SUPER_ADMIN'), VacancyController.listAdmin);
router.patch('/admin/vacancies/:id/review', jwtAuth, authorizeRoles('SUPER_ADMIN'), VacancyController.reviewAdmin);

module.exports = router;
