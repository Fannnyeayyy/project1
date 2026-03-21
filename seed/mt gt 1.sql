-- ============================================================
-- SEED STATUS — pakai actual DB IDs
-- GT Stores: 16=Toko Budi, 2=Kios Ceria, 17=Kios Cintya, 18=Kios Claudya,
--            19=Kios Cristan, 20=Kios Cristin, 7=Kios D Kanatang,
--            8=Kios Damai, 9=Kios Dealova, 10=Toko Anwar
-- GT CovProds: 5(prod11), 6(prod12), 7(prod10), 8(prod15), 9(prod18)
-- MT Stores: 11=Mirota Godean, 12=Mirota Malioboro, 13=Luwes 1, 14=Luwes 2, 15=Mirota Kasihan
-- MT CovProds: 1(prod11), 2(prod12), 3(prod14), 4(prod16), 11(prod17),
--              12(prod19), 13(prod21), 14(prod22), 15(prod23)
-- ============================================================

-- Hapus status lama biar ga duplikat
DELETE FROM store_product_statuses;

-- ── GT STATUS (10 toko × 5 covprod)
-- Toko Budi (16): [1,1,1,1,1]
INSERT INTO store_product_statuses (storeId, coverageProductId, fulfilled, createdAt, updatedAt) VALUES
(16,5,1,datetime('now'),datetime('now')),
(16,6,1,datetime('now'),datetime('now')),
(16,7,1,datetime('now'),datetime('now')),
(16,8,1,datetime('now'),datetime('now')),
(16,9,1,datetime('now'),datetime('now')),
-- Kios Ceria (2): [1,1,1,1,1]
(2,5,1,datetime('now'),datetime('now')),
(2,6,1,datetime('now'),datetime('now')),
(2,7,1,datetime('now'),datetime('now')),
(2,8,1,datetime('now'),datetime('now')),
(2,9,1,datetime('now'),datetime('now')),
-- Kios Cintya (17): [1,1,0,1,0]
(17,5,1,datetime('now'),datetime('now')),
(17,6,1,datetime('now'),datetime('now')),
(17,7,0,datetime('now'),datetime('now')),
(17,8,1,datetime('now'),datetime('now')),
(17,9,0,datetime('now'),datetime('now')),
-- Kios Claudya (18): [1,0,1,0,1]
(18,5,1,datetime('now'),datetime('now')),
(18,6,0,datetime('now'),datetime('now')),
(18,7,1,datetime('now'),datetime('now')),
(18,8,0,datetime('now'),datetime('now')),
(18,9,1,datetime('now'),datetime('now')),
-- Kios Cristan (19): [1,1,0,1,1]
(19,5,1,datetime('now'),datetime('now')),
(19,6,1,datetime('now'),datetime('now')),
(19,7,0,datetime('now'),datetime('now')),
(19,8,1,datetime('now'),datetime('now')),
(19,9,1,datetime('now'),datetime('now')),
-- Kios Cristin (20): [1,1,1,1,1]
(20,5,1,datetime('now'),datetime('now')),
(20,6,1,datetime('now'),datetime('now')),
(20,7,1,datetime('now'),datetime('now')),
(20,8,1,datetime('now'),datetime('now')),
(20,9,1,datetime('now'),datetime('now')),
-- Kios D Kanatang (7): [1,0,1,0,0]
(7,5,1,datetime('now'),datetime('now')),
(7,6,0,datetime('now'),datetime('now')),
(7,7,1,datetime('now'),datetime('now')),
(7,8,0,datetime('now'),datetime('now')),
(7,9,0,datetime('now'),datetime('now')),
-- Kios Damai (8): [1,1,0,1,1]
(8,5,1,datetime('now'),datetime('now')),
(8,6,1,datetime('now'),datetime('now')),
(8,7,0,datetime('now'),datetime('now')),
(8,8,1,datetime('now'),datetime('now')),
(8,9,1,datetime('now'),datetime('now')),
-- Kios Dealova (9): [1,1,1,1,1]
(9,5,1,datetime('now'),datetime('now')),
(9,6,1,datetime('now'),datetime('now')),
(9,7,1,datetime('now'),datetime('now')),
(9,8,1,datetime('now'),datetime('now')),
(9,9,1,datetime('now'),datetime('now')),
-- Toko Anwar (10): [1,1,1,1,1]
(10,5,1,datetime('now'),datetime('now')),
(10,6,1,datetime('now'),datetime('now')),
(10,7,1,datetime('now'),datetime('now')),
(10,8,1,datetime('now'),datetime('now')),
(10,9,1,datetime('now'),datetime('now'));

-- ── MT STATUS (5 toko × 9 covprod)
-- CovProd 1(prod11): Mirota Godean=1, Malioboro=1, Luwes1=1, Luwes2=1, Kasihan=1
INSERT INTO store_product_statuses (storeId, coverageProductId, fulfilled, createdAt, updatedAt) VALUES
(11,1,1,datetime('now'),datetime('now')),
(12,1,1,datetime('now'),datetime('now')),
(13,1,1,datetime('now'),datetime('now')),
(14,1,1,datetime('now'),datetime('now')),
(15,1,1,datetime('now'),datetime('now')),
-- CovProd 2(prod12): [1,1,1,1,1]
(11,2,1,datetime('now'),datetime('now')),
(12,2,1,datetime('now'),datetime('now')),
(13,2,1,datetime('now'),datetime('now')),
(14,2,1,datetime('now'),datetime('now')),
(15,2,1,datetime('now'),datetime('now')),
-- CovProd 3(prod14): [0,1,0,1,0]
(11,3,0,datetime('now'),datetime('now')),
(12,3,1,datetime('now'),datetime('now')),
(13,3,0,datetime('now'),datetime('now')),
(14,3,1,datetime('now'),datetime('now')),
(15,3,0,datetime('now'),datetime('now')),
-- CovProd 4(prod16): [1,0,1,0,1]
(11,4,1,datetime('now'),datetime('now')),
(12,4,0,datetime('now'),datetime('now')),
(13,4,1,datetime('now'),datetime('now')),
(14,4,0,datetime('now'),datetime('now')),
(15,4,1,datetime('now'),datetime('now')),
-- CovProd 11(prod17): [1,1,0,1,1]
(11,11,1,datetime('now'),datetime('now')),
(12,11,1,datetime('now'),datetime('now')),
(13,11,0,datetime('now'),datetime('now')),
(14,11,1,datetime('now'),datetime('now')),
(15,11,1,datetime('now'),datetime('now')),
-- CovProd 12(prod19): [1,0,1,1,0]
(11,12,1,datetime('now'),datetime('now')),
(12,12,0,datetime('now'),datetime('now')),
(13,12,1,datetime('now'),datetime('now')),
(14,12,1,datetime('now'),datetime('now')),
(15,12,0,datetime('now'),datetime('now')),
-- CovProd 13(prod21): [0,1,0,1,1]
(11,13,0,datetime('now'),datetime('now')),
(12,13,1,datetime('now'),datetime('now')),
(13,13,0,datetime('now'),datetime('now')),
(14,13,1,datetime('now'),datetime('now')),
(15,13,1,datetime('now'),datetime('now')),
-- CovProd 14(prod22): [1,1,1,0,0]
(11,14,1,datetime('now'),datetime('now')),
(12,14,1,datetime('now'),datetime('now')),
(13,14,1,datetime('now'),datetime('now')),
(14,14,0,datetime('now'),datetime('now')),
(15,14,0,datetime('now'),datetime('now')),
-- CovProd 15(prod23): [1,0,0,1,1]
(11,15,1,datetime('now'),datetime('now')),
(12,15,0,datetime('now'),datetime('now')),
(13,15,0,datetime('now'),datetime('now')),
(14,15,1,datetime('now'),datetime('now')),
(15,15,1,datetime('now'),datetime('now'));
