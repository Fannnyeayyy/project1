-- ============================================================
-- SEED DATA: COVERAGE (GT & MT)
-- Referensi dari Data_Channel.xlsx
-- ============================================================

-- ── GT STORES (10 toko)
INSERT OR IGNORE INTO stores (id, name, type, createdAt, updatedAt) VALUES
(1,  'Toko Budi',                    'GT', datetime('now'), datetime('now')),
(2,  'Kios Ceria Maumere',           'GT', datetime('now'), datetime('now')),
(3,  'Kios Cintya Cancar',           'GT', datetime('now'), datetime('now')),
(4,  'Kios Claudya Aimere',          'GT', datetime('now'), datetime('now')),
(5,  'Kios Cristan Karot',           'GT', datetime('now'), datetime('now')),
(6,  'Kios Cristin / Rowang Ruteng', 'GT', datetime('now'), datetime('now')),
(7,  'Kios D Kanatang Waingapu',     'GT', datetime('now'), datetime('now')),
(8,  'Kios Damai Lembor',            'GT', datetime('now'), datetime('now')),
(9,  'Kios Dealova',                 'GT', datetime('now'), datetime('now')),
(10, 'Toko Anwar',                   'GT', datetime('now'), datetime('now'));

-- ── MT STORES (5 toko)
INSERT OR IGNORE INTO stores (id, name, type, createdAt, updatedAt) VALUES
(11, 'Mirota Godean',     'MT', datetime('now'), datetime('now')),
(12, 'Mirota Malioboro',  'MT', datetime('now'), datetime('now')),
(13, 'Luwes 1',           'MT', datetime('now'), datetime('now')),
(14, 'Luwes 2',           'MT', datetime('now'), datetime('now')),
(15, 'Mirota Kasihan',    'MT', datetime('now'), datetime('now'));

-- ── GT COVERAGE PRODUCTS (5 produk — pemeratan distribusi 5 SKU)
-- Mapping: Produk 1-5 dari Excel → produk master table
-- Produk 1 = NBO Repair & Protect Lotion 400ml (id:11)
-- Produk 2 = NBO Instant Glow Lotion 200ml (id:12)
-- Produk 3 = NBO Firm & Smooth Lotion 200ml (id:14)
-- Produk 4 = NBO Whitening Cooling Hijab Serum 180ml (id:15)
-- Produk 5 = NDEO Roll On Black & White Female 25ml (id:16)
INSERT OR IGNORE INTO coverage_products (id, type, productId, createdAt, updatedAt) VALUES
(1, 'GT', 11, datetime('now'), datetime('now')),
(2, 'GT', 12, datetime('now'), datetime('now')),
(3, 'GT', 14, datetime('now'), datetime('now')),
(4, 'GT', 15, datetime('now'), datetime('now')),
(5, 'GT', 16, datetime('now'), datetime('now'));

-- ── MT COVERAGE PRODUCTS (10 produk — pemenuhan produk)
-- Mapping dari nama Excel ke master table products
-- NBODY_EXT_STM_SPR_VTM 180ML       → NBO Extra Bright C & E Vitamin Lotion 180ml (id:7)
-- NDEO_CRM SCH HJB_FRS_FML 9ML      → NDEO Lotion Brightening Hijab Fresh (id:28)
-- NDEO_CRM SCH XTR_BRG_FML 9ML      → NDEO Spray Black & White Female 150ml (id:24)
-- NDEO RLL_ON PRL&BTY FML 50ML      → NDEO Roll On Pearl & Beauty 50ml (id:20)
-- NDEO RLL_ON XTR_WHT FML 25ML      → NDEO Roll On Black & White Female 25ml (id:16)
-- + 5 produk tambahan untuk variasi
INSERT OR IGNORE INTO coverage_products (id, type, productId, createdAt, updatedAt) VALUES
(6,  'MT', 7,  datetime('now'), datetime('now')),
(7,  'MT', 28, datetime('now'), datetime('now')),
(8,  'MT', 24, datetime('now'), datetime('now')),
(9,  'MT', 20, datetime('now'), datetime('now')),
(10, 'MT', 16, datetime('now'), datetime('now')),
(11, 'MT', 17, datetime('now'), datetime('now')),
(12, 'MT', 19, datetime('now'), datetime('now')),
(13, 'MT', 21, datetime('now'), datetime('now')),
(14, 'MT', 22, datetime('now'), datetime('now')),
(15, 'MT', 23, datetime('now'), datetime('now'));

-- ── GT STATUS (10 toko × 5 produk = 50 records)
-- Data dari Excel: 1 = fulfilled (true), 0/kosong = not fulfilled (false)
-- Store 1 (Toko Budi): [1,1,1,1,1]
INSERT OR IGNORE INTO store_product_statuses (storeId, coverageProductId, fulfilled, createdAt, updatedAt) VALUES
(1,1,1,datetime('now'),datetime('now')),
(1,2,1,datetime('now'),datetime('now')),
(1,3,1,datetime('now'),datetime('now')),
(1,4,1,datetime('now'),datetime('now')),
(1,5,1,datetime('now'),datetime('now')),
-- Store 2 (Kios Ceria Maumere): [1,1,1,1,1]
(2,1,1,datetime('now'),datetime('now')),
(2,2,1,datetime('now'),datetime('now')),
(2,3,1,datetime('now'),datetime('now')),
(2,4,1,datetime('now'),datetime('now')),
(2,5,1,datetime('now'),datetime('now')),
-- Store 3 (Kios Cintya Cancar): [1,1,0,1,0]
(3,1,1,datetime('now'),datetime('now')),
(3,2,1,datetime('now'),datetime('now')),
(3,3,0,datetime('now'),datetime('now')),
(3,4,1,datetime('now'),datetime('now')),
(3,5,0,datetime('now'),datetime('now')),
-- Store 4 (Kios Claudya Aimere): [1,0,1,0,1]
(4,1,1,datetime('now'),datetime('now')),
(4,2,0,datetime('now'),datetime('now')),
(4,3,1,datetime('now'),datetime('now')),
(4,4,0,datetime('now'),datetime('now')),
(4,5,1,datetime('now'),datetime('now')),
-- Store 5 (Kios Cristan Karot): [1,1,0,1,1]
(5,1,1,datetime('now'),datetime('now')),
(5,2,1,datetime('now'),datetime('now')),
(5,3,0,datetime('now'),datetime('now')),
(5,4,1,datetime('now'),datetime('now')),
(5,5,1,datetime('now'),datetime('now')),
-- Store 6 (Kios Cristin / Rowang Ruteng): [1,1,1,1,1]
(6,1,1,datetime('now'),datetime('now')),
(6,2,1,datetime('now'),datetime('now')),
(6,3,1,datetime('now'),datetime('now')),
(6,4,1,datetime('now'),datetime('now')),
(6,5,1,datetime('now'),datetime('now')),
-- Store 7 (Kios D Kanatang Waingapu): [1,0,1,0,0]
(7,1,1,datetime('now'),datetime('now')),
(7,2,0,datetime('now'),datetime('now')),
(7,3,1,datetime('now'),datetime('now')),
(7,4,0,datetime('now'),datetime('now')),
(7,5,0,datetime('now'),datetime('now')),
-- Store 8 (Kios Damai Lembor): [1,1,0,1,1]
(8,1,1,datetime('now'),datetime('now')),
(8,2,1,datetime('now'),datetime('now')),
(8,3,0,datetime('now'),datetime('now')),
(8,4,1,datetime('now'),datetime('now')),
(8,5,1,datetime('now'),datetime('now')),
-- Store 9 (Kios Dealova): [1,1,1,1,1]
(9,1,1,datetime('now'),datetime('now')),
(9,2,1,datetime('now'),datetime('now')),
(9,3,1,datetime('now'),datetime('now')),
(9,4,1,datetime('now'),datetime('now')),
(9,5,1,datetime('now'),datetime('now')),
-- Store 10 (Toko Anwar): [1,1,1,1,1]
(10,1,1,datetime('now'),datetime('now')),
(10,2,1,datetime('now'),datetime('now')),
(10,3,1,datetime('now'),datetime('now')),
(10,4,1,datetime('now'),datetime('now')),
(10,5,1,datetime('now'),datetime('now'));

-- ── MT STATUS (5 toko × 10 produk = 50 records)
-- Toko: 11=Mirota Godean, 12=Mirota Malioboro, 13=Luwes 1, 14=Luwes 2, 15=Mirota Kasihan
-- CovProd: 6-15

-- CovProd 6 (NBO Extra Bright Vitamin 180ml) — Excel row 19: [1,1,1,1,1]
INSERT OR IGNORE INTO store_product_statuses (storeId, coverageProductId, fulfilled, createdAt, updatedAt) VALUES
(11,6,1,datetime('now'),datetime('now')),
(12,6,1,datetime('now'),datetime('now')),
(13,6,1,datetime('now'),datetime('now')),
(14,6,1,datetime('now'),datetime('now')),
(15,6,1,datetime('now'),datetime('now')),
-- CovProd 7 (NDEO Brightening Hijab) — Excel row 20: [1,1,1,1,1]
(11,7,1,datetime('now'),datetime('now')),
(12,7,1,datetime('now'),datetime('now')),
(13,7,1,datetime('now'),datetime('now')),
(14,7,1,datetime('now'),datetime('now')),
(15,7,1,datetime('now'),datetime('now')),
-- CovProd 8 (NDEO Spray B&W Female) — Excel row 21: [0,1,0,1,0]
(11,8,0,datetime('now'),datetime('now')),
(12,8,1,datetime('now'),datetime('now')),
(13,8,0,datetime('now'),datetime('now')),
(14,8,1,datetime('now'),datetime('now')),
(15,8,0,datetime('now'),datetime('now')),
-- CovProd 9 (NDEO Roll On Pearl&Beauty) — Excel row 22: [1,0,1,0,1]
(11,9,1,datetime('now'),datetime('now')),
(12,9,0,datetime('now'),datetime('now')),
(13,9,1,datetime('now'),datetime('now')),
(14,9,0,datetime('now'),datetime('now')),
(15,9,1,datetime('now'),datetime('now')),
-- CovProd 10 (NDEO Roll On B&W Female 25ml) — Excel row 23: [1,1,0,1,1]
(11,10,1,datetime('now'),datetime('now')),
(12,10,1,datetime('now'),datetime('now')),
(13,10,0,datetime('now'),datetime('now')),
(14,10,1,datetime('now'),datetime('now')),
(15,10,1,datetime('now'),datetime('now')),
-- CovProd 11 (NDEO Roll On B&W Female 50ml): [1,1,1,0,1]
(11,11,1,datetime('now'),datetime('now')),
(12,11,1,datetime('now'),datetime('now')),
(13,11,1,datetime('now'),datetime('now')),
(14,11,0,datetime('now'),datetime('now')),
(15,11,1,datetime('now'),datetime('now')),
-- CovProd 12 (NDEO Roll On Extra Whitening 50ml): [1,0,1,1,0]
(11,12,1,datetime('now'),datetime('now')),
(12,12,0,datetime('now'),datetime('now')),
(13,12,1,datetime('now'),datetime('now')),
(14,12,1,datetime('now'),datetime('now')),
(15,12,0,datetime('now'),datetime('now')),
-- CovProd 13 (NDEO Roll On Dry Comfort 50ml): [0,1,0,1,1]
(11,13,0,datetime('now'),datetime('now')),
(12,13,1,datetime('now'),datetime('now')),
(13,13,0,datetime('now'),datetime('now')),
(14,13,1,datetime('now'),datetime('now')),
(15,13,1,datetime('now'),datetime('now')),
-- CovProd 14 (NDEO Roll On Deep 50ml): [1,1,1,1,0]
(11,14,1,datetime('now'),datetime('now')),
(12,14,1,datetime('now'),datetime('now')),
(13,14,1,datetime('now'),datetime('now')),
(14,14,1,datetime('now'),datetime('now')),
(15,14,0,datetime('now'),datetime('now')),
-- CovProd 15 (NDEO Roll On Cool Kick 50ml): [1,0,0,1,1]
(11,15,1,datetime('now'),datetime('now')),
(12,15,0,datetime('now'),datetime('now')),
(13,15,0,datetime('now'),datetime('now')),
(14,15,1,datetime('now'),datetime('now')),
(15,15,1,datetime('now'),datetime('now'));
