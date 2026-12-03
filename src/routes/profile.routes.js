const express = require('express');
const ProfileController = require('../controllers/ProfileController');
const jwtAuth = require('../middlewares/jwtAuth');
const authorizeRoles = require('../middlewares/rbac');
const { uploadSingleCv, uploadSingleLogo } = require('../middlewares/uploadMiddleware');

const router = express.Router();

router.get('/profiles/job-seeker', jwtAuth, authorizeRoles('JOB_SEEKER'), ProfileController.getSeekerProfile);
router.put('/profiles/job-seeker', jwtAuth, authorizeRoles('JOB_SEEKER'), ProfileController.updateSeekerProfile);
router.post(
  '/profiles/job-seeker/cv',
  jwtAuth,
  authorizeRoles('JOB_SEEKER'),
  uploadSingleCv,
  ProfileController.uploadSeekerCv
);

router.get(
  '/files/cv/:seekerId',
  jwtAuth,
  authorizeRoles('JOB_SEEKER', 'MERCHANT', 'SUPER_ADMIN'),
  ProfileController.downloadCv
);

router.get('/profiles/company', jwtAuth, authorizeRoles('MERCHANT'), ProfileController.getCompanyProfile);
router.put('/profiles/company', jwtAuth, authorizeRoles('MERCHANT'), ProfileController.updateCompanyProfile);
router.post(
  '/profiles/company/logo',
  jwtAuth,
  authorizeRoles('MERCHANT'),
  uploadSingleLogo,
  ProfileController.uploadCompanyLogo
);

router.get('/companies/:id', ProfileController.getPublicCompany);

module.exports = router;
