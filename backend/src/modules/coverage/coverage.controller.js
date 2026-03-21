/**
 * coverage.controller.js
 * HTTP handler untuk coverage/distribution tracking.
 */
const svc = require('./coverage.service');

const respond = (res, result) => result.success ? res.json(result) : res.status(400).json(result);

// ── STORE
exports.getStores           = async (req, res) => respond(res, await svc.getStores(req.query.type));
exports.addStore            = async (req, res) => respond(res, await svc.addStore(req.body));
exports.editStore           = async (req, res) => respond(res, await svc.editStore(req.params.id, req.body));
exports.hapusStore          = async (req, res) => respond(res, await svc.hapusStore(req.params.id));

// ── COVERAGE PRODUCT
exports.getCoverageProducts   = async (req, res) => respond(res, await svc.getCoverageProducts(req.query.type));
exports.addCoverageProduct    = async (req, res) => respond(res, await svc.addCoverageProduct(req.body));
exports.hapusCoverageProduct  = async (req, res) => respond(res, await svc.hapusCoverageProduct(req.params.id));

// ── STATUS
exports.getStatus        = async (req, res) => respond(res, await svc.getStatus(req.params.type));
exports.updateStatus     = async (req, res) => respond(res, await svc.updateStatus(req.body));
exports.bulkUpdateStatus = async (req, res) => respond(res, await svc.bulkUpdateStatus(req.body.updates));
