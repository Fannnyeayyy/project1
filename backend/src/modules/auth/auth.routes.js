const express = require('express');
const router = express.Router();
const controller = require('./auth.controller');
const authMiddleware = require('../../middlewares/auth.middleware');
const adminMiddleware = require('../../middlewares/admin.middleware');
const { validate, rules } = require('../../middlewares/validators');
const { loginLimiter } = require('../../middlewares/rateLimit.middleware');

// Guest Route
router.post('/login', loginLimiter, validate(rules.login), controller.login);

// Register — hanya admin yang boleh menambah user baru
router.post('/register', authMiddleware, adminMiddleware, validate(rules.register), controller.register);

// Auth Route
router.get('/', authMiddleware, adminMiddleware, controller.getAllUsers);
router.get('/:id', authMiddleware, adminMiddleware, controller.getUserById);

// DELETE, UPDATE — hanya admin
router.delete('/:id', authMiddleware, adminMiddleware, controller.deleteUser);
router.put('/:id', authMiddleware, adminMiddleware, validate(rules.updateUser), controller.updateUser);

module.exports = router;