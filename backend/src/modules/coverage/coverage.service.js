/**
 * coverage.service.js
 * Business logic untuk coverage/distribution tracking.
 */
const repo = require('./coverage.repository');

const ok  = (data, message) => ({ success: true, data, message });
const err = (e) => ({ success: false, message: e?.message || 'Terjadi kesalahan' });

// ── STORE
exports.getStores            = async (type) => { try { return ok(await repo.findAllStores(type)); } catch(e) { return err(e); } };
exports.addStore             = async (data) => { try { return ok(await repo.createStore(data), 'Toko berhasil ditambahkan'); } catch(e) { return err(e); } };
exports.editStore            = async (id, data) => { try { const d = await repo.updateStore(id, data); return d ? ok(d, 'Toko berhasil diupdate') : { success: false, message: 'Toko tidak ditemukan' }; } catch(e) { return err(e); } };
exports.hapusStore           = async (id) => { try { const d = await repo.deleteStore(id); return d ? ok(null, 'Toko berhasil dihapus') : { success: false, message: 'Toko tidak ditemukan' }; } catch(e) { return err(e); } };

// ── COVERAGE PRODUCT
exports.getCoverageProducts  = async (type) => { try { return ok(await repo.findAllCoverageProducts(type)); } catch(e) { return err(e); } };
exports.addCoverageProduct   = async (data) => { try { return ok(await repo.createCoverageProduct(data), 'Produk berhasil ditambahkan'); } catch(e) { return err(e); } };
exports.hapusCoverageProduct = async (id) => { try { const d = await repo.deleteCoverageProduct(id); return d ? ok(null, 'Produk berhasil dihapus') : { success: false, message: 'Data tidak ditemukan' }; } catch(e) { return err(e); } };

// ── STATUS
exports.getStatus            = async (type) => { try { return ok(await repo.findAllStatus(type)); } catch(e) { return err(e); } };
exports.updateStatus         = async (data) => { try { return ok(await repo.upsertStatus(data.storeId, data.coverageProductId, data.fulfilled), 'Status berhasil diupdate'); } catch(e) { return err(e); } };
exports.bulkUpdateStatus     = async (updates) => { try { return ok(await repo.bulkUpsertStatus(updates), 'Status berhasil diupdate'); } catch(e) { return err(e); } };
