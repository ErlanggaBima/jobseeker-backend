const express = require('express');
const ApplicationController = require('../controllers/ApplicationController');
const jwtAuth = require('../middlewares/jwtAuth');
const authorizeRoles = require('../middlewares/rbac');

const router = express.Router();

router.post(
  '/vacancies/:id/applications',
  jwtAuth,
  authorizeRoles('JOB_SEEKER'),
  ApplicationController.apply
);
router.get('/applications/me', jwtAuth, authorizeRoles('JOB_SEEKER'), ApplicationController.listMine);

router.get(
  '/merchant/vacancies/:id/applications',
  jwtAuth,
  authorizeRoles('MERCHANT'),
  ApplicationController.listByVacancyForMerchant
);
router.patch(
  '/merchant/applications/:id/status',
  jwtAuth,
  authorizeRoles('MERCHANT'),
  ApplicationController.updateStatus
);

module.exports = router;
