/**
 * activityLog.routes.js
 * GET /api/activity-log — daftar riwayat aktivitas (khusus admin).
 * Query opsional: username, module, action, from (YYYY-MM-DD), to (YYYY-MM-DD)
 */
const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();
const auth = require('../../middlewares/auth.middleware');
const admin = require('../../middlewares/admin.middleware');
const ActivityLog = require('../../models/activityLog.model');

router.get('/', auth, admin, async (req, res) => {
  try {
    const { username, module, action, from, to } = req.query;
    const where = {};
    if (username) where.username = username;
    if (module) where.module = module;
    if (action) where.action = action;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt[Op.gte] = new Date(`${from}T00:00:00`);
      if (to) where.createdAt[Op.lte] = new Date(`${to}T23:59:59.999`);
    }
    const data = await ActivityLog.findAll({ where, order: [['createdAt', 'DESC']], limit: 2000 });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;
