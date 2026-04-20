-- ============================================================
-- SEED 6 BULAN (Jun-Nov 2025) — FIXED
-- Dengan account='indomaret', TANPA Stock Distributor
-- ============================================================


-- ═══ 2025-06 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,153,127,26,82.82,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,146,121,25,82.8,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,137,116,21,84.82,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,200,168,32,83.98,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,113,91,22,80.87,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,126,111,15,88.1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,219,180,39,82.41,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,105,99,6,94.31,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,175,164,11,93.82,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,189,150,39,79.26,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,170,155,15,91.18,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,96,91,5,94.3,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,200,180,20,90.01,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,223,206,17,92.22,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,111,92,19,83.25,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,202,178,24,88.32,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,116,100,16,86.45,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,222,204,18,91.84,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,176,154,22,87.39,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,200,163,37,81.72,'2025-06-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,47478402.97,49583579.22,50935711.08,66202306.74,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,96182893.65,85531823.55,0.0,112285282.8,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,0.0,0.0,328790608.96,257109391.04,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,110053016.68,61905538.55,28865814.3,187675630.46,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,91664953.98,150776646.22,74230805.53,10927594.27,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,24045208.54,0.0,153357620.67,85097170.78,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,61034986.27,34864329.68,1605067.83,775616.21,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,13641399.56,9619122.06,16688348.68,54551129.7,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,9006968.31,49543879.03,85089152.66,0.0,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,33976420.31,32656200.22,73227379.47,0.0,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,12878052.12,61141393.27,144413673.21,38606881.39,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,0.0,0.0,155721803.38,52178196.62,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,48967137.53,138311571.64,0.0,219071290.83,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,0.0,304997925.56,0.0,139152074.44,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,40340858.95,105047451.84,3752243.88,69259445.33,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,13373905.63,32392304.84,133918664.81,82122124.73,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,0.0,138574956.16,0.0,22537043.84,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,53891989.21,87994389.01,23620375.18,156717246.59,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,85798686.21,92319050.62,56837263.16,0.0,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,0.0,0.0,138630764.63,96209235.37,'2025-06-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,33,41580000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,66,138600000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,57,215460000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,78,163800000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,71,178920000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,57,119700000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,63,31752000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,52,39312000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,39,29484000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,61,46116000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,38,57456000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,42,79380000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,43,81270000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,45,85050000,1,'2025-06-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,32,53760000,1,'2025-06-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,30,'2025-06-15','2025-06-28','Pending',NULL,'indomaret',datetime('now'),datetime('now')),
(1,1,5,16,'2025-06-01','2025-06-17','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(1,2,17,17,'2025-06-15','2025-06-28','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,3,29,26,'2025-06-05','2025-06-16','Delivered','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,5,43,35,'2025-06-04','2025-06-22','Pending','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,8,53,24,'2025-06-08','2025-06-21','Delayed',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,56,42,'2025-06-07','2025-06-25','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(2,9,65,46,'2025-06-14','2025-06-24','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(2,10,70,21,'2025-06-03','2025-06-14','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,11,74,37,'2025-06-09','2025-06-28','Pending',NULL,'indomaret',datetime('now'),datetime('now'));


-- ═══ 2025-07 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,172,143,29,83.2,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,133,113,20,85.03,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,138,110,28,79.9,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,171,152,19,88.67,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,130,119,11,91.25,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,147,120,27,81.71,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,199,162,37,81.24,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,113,106,7,93.77,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,178,166,12,93.32,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,165,134,31,80.93,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,155,130,25,83.96,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,96,77,19,80.64,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,224,192,32,85.74,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,227,204,23,89.9,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,113,89,24,79.01,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,182,157,25,86.3,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,105,84,21,80.42,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,222,188,34,84.46,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,168,156,12,92.7,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,185,170,15,92.13,'2025-07-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,109716336.0,47825560.57,56658103.43,0.0,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,244890609.04,0.0,0.0,49109390.96,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,506024778.96,0.0,79875221.04,0.0,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,79311156.29,111402509.85,82395257.71,115391076.16,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,725087.97,0.0,200219882.88,126655029.15,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,138118817.14,100693445.07,0.0,23687737.79,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,47056716.15,12419652.55,17134697.86,21668933.44,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,27763792.0,22457043.26,20723436.61,23555728.13,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,130484303.7,0.0,13155696.3,0.0,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,26736301.34,67721144.84,18663184.24,26739369.58,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,0.0,0.0,122959953.22,134080046.78,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,103680649.25,55431494.53,22073092.84,26714763.39,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,0.0,211192649.3,0.0,195157350.7,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,82715653.75,137454.35,0.0,361296891.9,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,53038565.41,67494080.16,97867354.43,0.0,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,155635749.09,0.0,33376914.92,72794335.99,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,0.0,58419538.88,0.0,102692461.12,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,142690212.07,73855064.38,42292370.08,63386353.48,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,74047640.83,0.0,99777001.89,61130357.27,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,0.0,0.0,68900376.23,165939623.77,'2025-07-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,39,49140000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,81,170100000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,71,268380000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,40,84000000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,73,183960000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,73,153300000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,55,27720000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,77,58212000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,81,61236000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,41,30996000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,79,119448000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,65,122850000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,45,85050000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,62,117180000,1,'2025-07-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,71,119280000,1,'2025-07-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,26,'2025-07-13','2025-08-02','Cancelled','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,1,5,45,'2025-07-03','2025-07-17','Delivered','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,2,17,47,'2025-07-11','2025-07-28','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(1,3,29,45,'2025-07-07','2025-07-22','Pending','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,5,43,41,'2025-07-12','2025-07-23','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,53,15,'2025-07-02','2025-07-12','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,56,30,'2025-07-12','2025-08-02','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,9,65,52,'2025-07-12','2025-07-27','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(2,10,70,23,'2025-07-11','2025-07-28','In Transit','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,11,74,45,'2025-07-07','2025-07-27','Pending',NULL,'indomaret',datetime('now'),datetime('now'));


-- ═══ 2025-08 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,191,181,10,94.72,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,137,130,7,95.18,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,157,138,19,87.8,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,208,165,43,79.29,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,123,114,9,92.31,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,112,99,13,88.05,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,208,163,45,78.18,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,136,119,17,87.28,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,195,177,18,90.68,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,169,156,13,92.37,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,161,136,25,84.28,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,111,101,10,90.56,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,226,181,45,80.11,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,219,185,34,84.46,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,134,107,27,79.85,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,191,152,39,79.61,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,107,91,16,84.63,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,232,184,48,79.48,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,159,136,23,85.6,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,211,189,22,89.78,'2025-08-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,79331559.65,24908219.94,0.0,109960220.41,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,8860294.51,109464244.75,60933666.52,114741794.22,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,131619530.78,0.0,334743685.68,119536783.54,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,118655756.43,166846639.54,0.0,102997604.02,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,0.0,110050242.96,0.0,217549757.04,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,186406153.25,0.0,76093846.75,0.0,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,0.0,23698498.18,49422927.93,25158573.89,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,29705041.16,31080692.76,33714266.08,0.0,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,32132176.12,12429502.8,59767631.37,39310689.71,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,62854291.66,28881425.45,12111240.33,36013042.56,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,31675669.0,80623731.45,59714370.28,85026229.27,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,39465616.95,102401139.78,0.0,66033243.27,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,0.0,98964788.96,0.0,307385211.04,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,0.0,22109896.3,136067630.39,285972473.32,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,11499555.28,33489498.32,125603253.48,47807692.92,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,65664154.18,167881230.39,28261615.43,0.0,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,0.0,65272223.39,95839776.61,0.0,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,0.0,0.0,305023209.18,17200790.82,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,0.0,25796952.15,117178895.55,91979152.3,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,0.0,113854182.54,0.0,120985817.46,'2025-08-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,41,51660000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,71,149100000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,47,177660000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,80,168000000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,55,138600000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,65,136500000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,60,30240000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,33,24948000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,54,40824000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,66,49896000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,56,84672000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,46,86940000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,80,151200000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,74,139860000,1,'2025-08-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,72,120960000,1,'2025-08-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,35,'2025-08-13','2025-08-25','Pending',NULL,'indomaret',datetime('now'),datetime('now')),
(1,1,5,43,'2025-08-11','2025-08-25','Pending','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,2,17,25,'2025-08-07','2025-08-21','Delayed',NULL,'indomaret',datetime('now'),datetime('now')),
(1,3,29,45,'2025-08-10','2025-08-20','Pending',NULL,'indomaret',datetime('now'),datetime('now')),
(1,5,43,44,'2025-08-13','2025-09-01','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,53,46,'2025-08-01','2025-08-20','Cancelled','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,8,56,38,'2025-08-14','2025-08-26','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(2,9,65,19,'2025-08-02','2025-08-20','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,10,70,49,'2025-08-11','2025-08-28','Delivered','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,11,74,27,'2025-08-06','2025-08-22','In Transit',NULL,'indomaret',datetime('now'),datetime('now'));


-- ═══ 2025-09 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,163,151,12,92.88,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,122,110,12,89.95,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,168,158,10,93.87,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,205,192,13,93.56,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,127,119,8,93.49,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,123,99,24,80.47,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,200,168,32,83.77,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,120,97,23,80.75,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,193,173,20,89.41,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,188,150,38,79.91,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,178,166,12,93.38,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,135,124,11,91.52,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,218,194,24,89.05,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,251,198,53,78.75,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,149,127,22,85.03,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,196,176,20,89.8,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,110,98,12,89.44,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,239,214,25,89.55,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,170,146,24,85.97,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,210,176,34,83.58,'2025-09-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,34598807.62,45760372.81,85839844.95,48000974.62,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,104377530.38,0.0,34626986.27,154995483.36,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,0.0,284935543.45,300964456.55,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,202575794.25,0.0,185924205.75,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,67722703.18,24221727.16,132559308.89,103096260.77,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,162988575.12,0.0,99511424.88,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,21238207.32,3381125.22,31366740.81,42293926.65,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,30930550.31,45433520.44,18135929.24,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,75015589.53,0.0,0.0,68624410.47,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,43587492.06,40113058.55,1034110.28,55125339.1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,20697008.13,236342991.87,0.0,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,0.0,88094224.68,0.0,119805775.32,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,30775834.52,375574165.48,0.0,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,88440679.35,127892101.04,91953654.22,135863565.39,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,61542106.95,43014207.53,81118110.21,32725575.32,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,0.0,187643586.8,0.0,74163413.2,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,72892638.03,13734171.39,22246803.62,52238386.96,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,317106868.67,5117131.33,0.0,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,4062895.05,212618823.25,0.0,18273281.7,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,28644343.51,106792028.13,99403628.36,0.0,'2025-09-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,50,63000000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,41,86100000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,48,181440000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,35,73500000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,55,138600000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,52,109200000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,82,41328000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,45,34020000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,56,42336000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,76,57456000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,82,123984000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,58,109620000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,78,147420000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,40,75600000,1,'2025-09-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,30,50400000,1,'2025-09-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,33,'2025-09-09','2025-09-28','Pending','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,1,5,29,'2025-09-08','2025-09-24','In Transit','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,2,17,34,'2025-09-05','2025-09-15','In Transit','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,3,29,43,'2025-09-04','2025-09-14','Pending',NULL,'indomaret',datetime('now'),datetime('now')),
(1,5,43,24,'2025-09-15','2025-10-03','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,53,44,'2025-09-14','2025-09-26','Pending','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,8,56,24,'2025-09-02','2025-09-14','In Transit','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,9,65,50,'2025-09-14','2025-10-04','Cancelled','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,10,70,15,'2025-09-01','2025-09-12','In Transit',NULL,'indomaret',datetime('now'),datetime('now')),
(2,11,74,45,'2025-09-11','2025-10-01','Cancelled',NULL,'indomaret',datetime('now'),datetime('now'));


-- ═══ 2025-10 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,194,166,28,85.59,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,151,120,31,79.69,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,179,171,8,95.6,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,203,168,35,82.64,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,150,127,23,84.91,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,145,122,23,84.18,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,207,183,24,88.37,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,139,113,26,81.27,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,182,172,10,94.26,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,176,153,23,86.99,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,175,163,12,93.27,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,110,98,12,88.98,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,229,198,31,86.28,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,233,217,16,93.07,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,117,107,10,91.85,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,212,183,29,86.49,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,120,113,7,93.84,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,233,197,36,84.68,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,156,127,29,81.66,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,201,191,10,95.21,'2025-10-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,104703859.41,14751153.98,67575579.81,27169406.81,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,53942769.43,0.0,48586910.82,191470319.75,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,175032316.49,76015698.25,155279772.45,179572212.81,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,0.0,0.0,109286804.36,279213195.64,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,0.0,0.0,94210462.05,233389537.95,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,76753720.16,30871030.9,78619769.2,76255479.74,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,63807181.43,34472818.57,0.0,0.0,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,35670414.58,3630800.59,21839363.15,33359421.69,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,0.0,23118806.79,78264196.8,42256996.41,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,105138752.98,11010127.39,23711119.63,0.0,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,0.0,0.0,63522325.95,193517674.05,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,130641551.1,77258448.9,0.0,0.0,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,111787226.96,55717624.18,180765684.76,58079464.1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,146215991.78,297934008.22,0.0,0.0,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,49397471.01,109622789.14,59379739.84,0.0,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,171470565.23,0.0,53735721.22,36600713.55,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,40799385.38,61897489.44,55429297.24,2985827.94,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,98009564.72,75875489.02,98749071.39,49589874.87,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,68585775.89,0.0,121372939.84,44996284.28,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,75395871.83,6897335.09,92748576.97,59798216.11,'2025-10-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,58,73080000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,63,132300000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,48,181440000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,49,102900000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,78,196560000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,79,165900000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,53,26712000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,82,61992000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,62,46872000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,60,45360000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,44,66528000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,66,124740000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,60,113400000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,51,96390000,1,'2025-10-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,72,120960000,1,'2025-10-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,39,'2025-10-02','2025-10-16','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(1,1,5,19,'2025-10-15','2025-10-28','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(1,2,17,42,'2025-10-12','2025-10-22','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,3,29,43,'2025-10-15','2025-11-02','Pending',NULL,'indomaret',datetime('now'),datetime('now')),
(1,5,43,17,'2025-10-05','2025-10-16','Delayed',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,53,35,'2025-10-03','2025-10-17','In Transit','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,8,56,21,'2025-10-12','2025-10-24','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,9,65,36,'2025-10-09','2025-10-22','Cancelled','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,10,70,46,'2025-10-05','2025-10-18','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,11,74,31,'2025-10-03','2025-10-19','Delivered',NULL,'indomaret',datetime('now'),datetime('now'));


-- ═══ 2025-11 ═══

INSERT OR IGNORE INTO service_level_performances (brandId,subBrandId,productId,totalSales,actualSales,loseSales,performance,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,193,152,41,78.88,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,127,104,23,82.02,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,164,152,12,92.55,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,168,156,12,92.7,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,124,100,24,80.31,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,146,138,8,94.75,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,214,169,45,79.17,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,125,107,18,85.7,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,188,148,40,78.97,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,208,183,25,87.85,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,161,136,25,84.17,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,125,104,21,82.89,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,218,184,34,84.41,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,236,202,34,85.58,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,139,115,24,82.81,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,179,140,39,78.32,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,127,106,21,83.34,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,232,209,23,90.04,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,171,146,25,85.58,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,191,161,30,84.17,'2025-11-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO forecasts (brandId,subBrandId,productId,week1,week2,week3,week4,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,71511029.61,142688970.39,0.0,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,0.0,111844493.86,73787415.46,108368090.67,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,8491133.48,372842331.07,25264716.14,179301819.31,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,62957480.48,0.0,208625675.05,116916844.48,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,156641409.86,166252081.14,4706509.0,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,45237432.07,139185479.43,40282110.14,37794978.36,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,42317606.65,55962393.35,0.0,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,56352802.49,0.0,38147197.51,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,132074763.78,2653758.46,8911477.76,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,46853417.25,40655514.09,0.0,52351068.66,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,81909800.79,0.0,75686037.91,99444161.3,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,76524466.13,55508203.85,0.0,75867330.01,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,100111844.94,153341006.06,152897148.99,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,0.0,105656093.58,181037069.73,157456836.69,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,0.0,83940599.9,83183325.48,51276074.62,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,8,53,84873572.43,71830275.02,86771921.45,18331231.1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,8,56,81389330.97,0.0,79722669.03,0.0,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,9,65,14081760.33,84230482.83,105601321.99,118310434.85,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,9,66,124190199.92,10524701.73,42338479.4,57901618.95,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(2,10,70,72067620.36,105251662.62,0.0,57520717.02,'2025-11-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO stock_indomarets (brandId,subBrandId,productId,avgL3m,totalValue,isActive,periodDate,account,createdAt,updatedAt) VALUES
(1,1,1,30,37800000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,2,47,98700000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,3,84,317520000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,5,85,178500000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,7,37,93240000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,1,10,42,88200000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,16,50,25200000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,17,34,25704000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,19,48,36288000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,20,61,46116000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,2,24,83,125496000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,29,35,66150000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,31,36,68040000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,3,34,43,81270000,1,'2025-11-01','indomaret',datetime('now'),datetime('now')),
(1,5,43,72,120960000,1,'2025-11-01','indomaret',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO leadtime_deliveries (brandId,subBrandId,productId,qtyOrder,tanggalKeluarPabrik,eta,status,notes,account,createdAt,updatedAt) VALUES
(1,1,2,53,'2025-11-06','2025-11-22','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(1,1,5,27,'2025-11-13','2025-11-24','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(1,2,17,30,'2025-11-10','2025-11-23','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(1,3,29,55,'2025-11-14','2025-11-24','Delayed',NULL,'indomaret',datetime('now'),datetime('now')),
(1,5,43,42,'2025-11-14','2025-11-26','Delayed',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,53,40,'2025-11-10','2025-11-25','Cancelled',NULL,'indomaret',datetime('now'),datetime('now')),
(2,8,56,46,'2025-11-03','2025-11-20','Delivered',NULL,'indomaret',datetime('now'),datetime('now')),
(2,9,65,35,'2025-11-06','2025-11-16','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,10,70,52,'2025-11-05','2025-11-19','Delayed','Priority shipment','indomaret',datetime('now'),datetime('now')),
(2,11,74,47,'2025-11-15','2025-11-27','In Transit',NULL,'indomaret',datetime('now'),datetime('now'));

