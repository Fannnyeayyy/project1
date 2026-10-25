const express = require('express');
const router  = express.Router();
const ctrl    = require('./coverage.controller');
const auth    = require('../../middlewares/auth.middleware');
const admin   = require('../../middlewares/admin.middleware');
const { validate, rules } = require('../../middlewares/validators');

// STORE
router.get   ('/store',      auth,        ctrl.getStores);
router.post  ('/store',      auth, admin, validate(rules.store), ctrl.addStore);
router.put   ('/store/:id',  auth, admin, validate(rules.store), ctrl.editStore);
router.delete('/store/:id',  auth, admin, ctrl.hapusStore);

// COVERAGE PRODUCT
router.get   ('/product',     auth,        ctrl.getCoverageProducts);
router.post  ('/product',     auth, admin, validate(rules.coverageProduct), ctrl.addCoverageProduct);
router.delete('/product/:id', auth, admin, ctrl.hapusCoverageProduct);

// STATUS
router.get  ('/status/:type', auth,        ctrl.getStatus);
router.put  ('/status',       auth, admin, validate(rules.coverageStatus),     ctrl.updateStatus);
router.put  ('/status/bulk',  auth, admin, validate(rules.coverageStatusBulk), ctrl.bulkUpdateStatus);

module.exports = router;