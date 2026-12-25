import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import supabase from '../../../SupabaseClient';
import { Eye, BookOpen, List, ArrowDown, ArrowUp, ArrowLeftRight, ArrowLeft, Download, Upload, Trash2, Plus, X, Pencil } from 'lucide-react';

const SEED = [
  { date: "2026-02-09", no: "1190", buyer: "Four Corne", seller: "Rungta Kom", item: "Dri Pellets", rate: 23300.0, qty: 300.0, disp: 288.85, rem: "jbe @ 1204 to ishwar @ 1205 (23300+100 LOADING)" },
  { date: "2026-02-11", no: "1204", buyer: "JBE", seller: "Four Corne", item: "Sponge Pellet", rate: 23500.0, qty: 300.0, disp: 288.85, rem: "purchase -arc(1190) sale- ishwar ispat @ 1205 (ex-for)" },
  { date: "2026-02-28", no: "1252", buyer: "JBE", seller: "Rungta Kom", item: "Dri Pellets", rate: 22000.0, qty: 500.0, disp: 442.75, rem: "maurvi @ 1274 (ex-for)(+100 LOADING ) dadu supp@ 79 ( ex -ex)" },
  { date: "2026-03-02", no: "1274", buyer: "Maurvi Isp", seller: "JBE", item: "Dri Pellets", rate: 24600.0, qty: 500.0, disp: 510.0, rem: "rungta kamanda @ 1252 (ex-for) dadu supp@ 78 ( f-f)" },
  { date: "2026-03-08", no: "1297", buyer: "JBE", seller: "Shree Radh", item: "Sponge Lumps", rate: 25300.0, qty: 100.0, disp: 83.58, rem: "mighty steel @ 1298 ( f-f)" },
  { date: "2026-03-08", no: "1298", buyer: "MightysSte", seller: "JBE", item: "Sponge Lumps", rate: 25400.0, qty: 100.0, disp: 83.58, rem: "shree radhe shakti @ 1299 ( f-f)" },
  { date: "2026-03-09", no: "1301", buyer: "JBE", seller: "Ar Corpora", item: "Sponge Pellet", rate: 24500.0, qty: 300.0, disp: 312.64, rem: "mighty @ 1314 (ex-for)" },
  { date: "2026-03-10", no: "1308", buyer: "Dadu Suppl", seller: "JBE", item: "M.S.Billet", rate: 42400.0, qty: 300.0, disp: 299.03, rem: "maurvi @ 1304" },
  { date: "2026-03-10", no: "1312", buyer: "JBE", seller: "Karnikripa", item: "Ms Billet 110*110", rate: 42500.0, qty: 300.0, disp: 300.31, rem: "maurvi @ 1313 (ex-for) anjani wire @1380 ( ex - for ) 100 mt" },
  { date: "2026-03-10", no: "1314", buyer: "MightysSte", seller: "JBE", item: "Dri Pellets", rate: 27100.0, qty: 300.0, disp: 299.39, rem: "ar corporation (rungta kamando) @ 1301 (ex-for) dadu supp@ 78" },
  { date: "2026-03-25", no: "1349", buyer: "Jai Bhole", seller: "Shree Radh", item: "Ms Billet 125*125", rate: 40300.0, qty: 60.0, disp: 50.3, rem: "anjani wire @ 1350 ( f-f)" },
  { date: "2026-03-25", no: "1350", buyer: "Anjani Wir", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 41300.0, qty: 60.0, disp: 56.3, rem: "shree radhe shakti @1349 ( f-f)" },
  { date: "2026-03-28", no: "1365", buyer: "Jai Bhole", seller: "Real Ispat", item: "Sponge Pellet", rate: 25811.0, qty: 200.0, disp: 199.91, rem: "navin kumar @ 1366 (ex-ex)" },
  { date: "2026-03-28", no: "1366", buyer: "Shri Ram N", seller: "Jai Bhole", item: "Sponge Pellet", rate: 26011.0, qty: 200.0, disp: 199.91, rem: "real ispat @ 1365 (ex-ex)" },
  { date: "2026-03-29", no: "1367", buyer: "Jai Bhole", seller: "PH Enterpr", item: "Ms Billet 160*160", rate: 41000.0, qty: 300.0, disp: 286.7, rem: "hindustan structure @ 1368 (f-f)" },
  { date: "2026-03-30", no: "1368", buyer: "HS Hindust", seller: "Jai Bhole", item: "Ms Billet 160*160", rate: 42300.0, qty: 300.0, disp: 286.7, rem: "ph enterprises @ 1367 (f-f)" },
  { date: "2026-03-31", no: "1378", buyer: "Jai Bhole", seller: "Gr Sponge", item: "Iron Ore Sponge", rate: 29300.0, qty: 300.0, disp: 299.96, rem: "maurvi @1379 ( ex - ex)" },
  { date: "2026-03-31", no: "1379", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Iron", rate: 29600.0, qty: 300.0, disp: 299.96, rem: "gr sponge @1378 ( ex ex)" },
  { date: "2026-04-24", no: "68", buyer: "Jai Bhole", seller: "Prakash In", item: "Ms Billet 110*110", rate: 42500.0, qty: 1000.0, disp: 1000.79, rem: "hindustan dhatu @ 69( jbe - 12 mt @ 80 ) Aarti @86" },
  { date: "2026-04-25", no: "69", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 43000.0, qty: 1000.0, disp: 993.88, rem: "prakash @ 68 BR steel @87(45 mt) shree radhe shakti @ 111 (155 mt)" },
  { date: "2026-05-20", no: "108", buyer: "Jai Bhole", seller: "Shree Radh", item: "Ms Billet 125*125", rate: 39200.0, qty: 100.0, disp: 98.9, rem: "anjani wire @ 109 ( f-f )" },
  { date: "2026-05-20", no: "109", buyer: "Anjani Wir", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 39500.0, qty: 100.0, disp: 91.91, rem: "shree radhe shakti @ 108 ( f-f)" },
  { date: "2026-06-22", no: "173", buyer: "Jai Bhole", seller: "Jayaswal N", item: "Iron Ore Pellet", rate: 8700.0, qty: 3000.0, disp: 2999.36, rem: "nandan@ 177 ( ex-ex )" },
  { date: "2026-06-22", no: "174", buyer: "Jai Bhole", seller: "Shree Radh", item: "Iron Ore Pellet", rate: 8800.0, qty: 1000.0, disp: 0, rem: "nandan @ 178 ( ex -ex)" },
  { date: "2026-06-22", no: "177", buyer: "Nandan", seller: "Jai Bhole", item: "Iron Ore Pellet", rate: 8850.0, qty: 3000.0, disp: 2863.3, rem: "jayaswal neco @173 ( ex-ex)" },
  { date: "2026-06-22", no: "178", buyer: "Nandan", seller: "Jai Bhole", item: "Iron Ore Pellet", rate: 8950.0, qty: 1000.0, disp: 0, rem: "radhe shakti @ 174 ( ex -ex ) rate not confirmed" },
  { date: "2026-07-02", no: "185", buyer: "Jai Bhole", seller: "Jayaswal N", item: "Iron Ore Pellet", rate: 8900.0, qty: 3000.0, disp: 1986.28, rem: "nandan @232( ex -ex )" },
  { date: "2026-07-14", no: "221", buyer: "Jai Bhole", seller: "Vaswani In", item: "Ms Billet 160*200", rate: 40411.0, qty: 500.0, disp: 480.49, rem: "hindustan dhatu @223 ( ex - ex )" },
  { date: "2026-07-14", no: "223", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 160*200", rate: 40811.0, qty: 500.0, disp: 480.49, rem: "vaswani @ 221 ( ex -ex )" },
  { date: "2026-07-17", no: "232", buyer: "Nandan", seller: "Jai Bhole", item: "Iron Ore Pellet", rate: 8950.0, qty: 3000.0, disp: 1986.28, rem: "jayswal neco @ 185 ( ex -ex )" },
  { date: "2026-07-18", no: "236", buyer: "Jai Bhole", seller: "Vipul Trad", item: "Sponge Lumps", rate: 23600.0, qty: 500.0, disp: 244.26, rem: "yashoda @237 (f-f)" },
  { date: "2026-07-18", no: "237", buyer: "Yashoda Na", seller: "Jai Bhole", item: "Sponge Lumps", rate: 23800.0, qty: 500.0, disp: 489.44, rem: "vipul traders @236 ( f-f)(24-08-2026  yashoda bill nahi karna hai after balnce qty)" },
  { date: "2026-07-20", no: "241", buyer: "Jai Bhole", seller: "Shree Radh", item: "Iron Ore Pellet", rate: 8800.0, qty: 3000.0, disp: 2857.92, rem: "gravity iron @ 242 (ex-ex)" },
  { date: "2026-07-23", no: "242", buyer: "Gravity Ir", seller: "Jai Bhole", item: "Iron Ore Pellet", rate: 9600.0, qty: 3000.0, disp: 2993.98, rem: "shree radhe shakti @ 241 (ex-ex)" },
  { date: "2026-07-23", no: "247", buyer: "Jai Bhole", seller: "Shree Radh", item: "Sponge Pellet", rate: 23600.0, qty: 300.0, disp: 299.39, rem: "om swaroop @ 252 (rungta mines material) FOR-FOR" },
  { date: "2026-07-23", no: "249", buyer: "Jai Bhole", seller: "Shree Radh", item: "Sponge Pellet", rate: 23900.0, qty: 300.0, disp: 300.18, rem: "maurvi @ 255 (rashmi kharagpur material) (for-for)" },
  { date: "2026-07-28", no: "255", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Pellet", rate: 24500.0, qty: 300.0, disp: 284.55, rem: "shree radhe shakti (rashmi) @ 249 (for-for)" },
  { date: "2026-08-04", no: "273", buyer: "Jai Bhole", seller: "Dadu Suppl", item: "Dri Pellets", rate: 22400.0, qty: 250.0, disp: 223.85, rem: "yashoda nandan @ 274 (e-f) rashmi kharagpur material" },
  { date: "2026-08-04", no: "274", buyer: "Yashoda Na", seller: "Jai Bhole", item: "Dri Pellets", rate: 24900.0, qty: 250.0, disp: 249.52, rem: "dadu @ 273 (e-f) ( buyer -  rb ispat , consin - yashoda )" },
  { date: "2026-08-12", no: "280", buyer: "Jai Bhole", seller: "Vaswani In", item: "Ms Billet 160*200", rate: 40711.0, qty: 500.0, disp: 333.8, rem: "hindustan dhatu @ 281" },
  { date: "2026-08-12", no: "281", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 160*200", rate: 41011.0, qty: 500.0, disp: 333.8, rem: "vaswani @ 280" },
  { date: "2026-08-12", no: "284", buyer: "Jai Bhole", seller: "Vaswani In", item: "Ms Billet 160*200", rate: 40411.0, qty: 86.0, disp: 0, rem: "hindustan dhatu @ 285 ( ex -ex )" },
  { date: "2026-08-12", no: "285", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 160*200", rate: 40711.0, qty: 86.0, disp: 0, rem: "vaswani @ 284 ( ex -ex )" },
  { date: "2026-08-13", no: "287", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Pellet (0-20)", rate: 23200.0, qty: 121.0, disp: 113.86, rem: "mighty @ 286 (ex-for)" },
  { date: "2026-08-15", no: "292", buyer: "Jai Bhole", seller: "Prakash In", item: "Ms Billet 125*125", rate: 39000.0, qty: 250.0, disp: 239.06, rem: "hindustan dhatu @ 293 ( f-f)" },
  { date: "2026-08-15", no: "293", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 39500.0, qty: 250.0, disp: 239.06, rem: "prakash @ 292 ( f-f)" },
  { date: "2026-08-19", no: "297", buyer: "Jai Bhole", seller: "Maa Kudarg", item: "Ms Billet 110*110", rate: 38800.0, qty: 300.0, disp: 267.2, rem: "maurvi @ 298 (ex-ex)" },
  { date: "2026-08-19", no: "298", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Ms Billet 110*110", rate: 39500.0, qty: 300.0, disp: 267.2, rem: "maa khudergarhi @ 297 (ex-ex)" },
  { date: "2026-08-20", no: "312", buyer: "Jai Bhole", seller: "Harnox", item: "Sponge Pellet", rate: 26011.0, qty: 300.0, disp: 296.51, rem: "mighty @ 319 (ex-for)" },
  { date: "2026-08-21", no: "317", buyer: "Jai Bhole", seller: "Shree Radh", item: "Sponge Pellet", rate: 26900.0, qty: 350.0, disp: 349.06, rem: "mighty @ 318 (f-f) rungta material" },
  { date: "2026-08-21", no: "318", buyer: "MightysSte", seller: "Jai Bhole", item: "Sponge Pellet", rate: 27350.0, qty: 350.0, disp: 323.13, rem: "shree radhe shakti @ 317 (f-f) rungta material" },
  { date: "2026-08-22", no: "322", buyer: "Jai Bhole", seller: "Sourabh Ro", item: "Ms Billet 125*125", rate: 40800.0, qty: 200.0, disp: 144.72, rem: "hindustan dhatu @ 323" },
  { date: "2026-08-22", no: "323", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 41200.0, qty: 200.0, disp: 144.72, rem: "sourabh rolling mill@ 322" },
  { date: "2026-08-26", no: "334", buyer: "Jai Bhole", seller: "Ocl Iron a", item: "Sponge 70:30", rate: 28500.0, qty: 500.0, disp: 499.3, rem: "navin kumar @ 369" },
  { date: "2026-08-26", no: "344", buyer: "Jai Bhole", seller: "Viswageeta", item: "Ms Billet 125*125", rate: 40800.0, qty: 200.0, disp: 200.78, rem: "hindustan dhatu @ 345 (f-f)" },
  { date: "2026-08-26", no: "345", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 41500.0, qty: 200.0, disp: 186.76, rem: "viswa geeta @ 344 (f-f)" },
  { date: "2026-08-26", no: "356", buyer: "Jai Bhole", seller: "Maa Kudarg", item: "Ms Billet 110*110", rate: 40600.0, qty: 500.0, disp: 466.12, rem: "maurvi ispat @ 361 (ex-ex)" },
  { date: "2026-08-27", no: "359", buyer: "Jai Bhole", seller: "Rungta Min", item: "Dri Pellets", rate: 25600.0, qty: 300.0, disp: 299.98, rem: "maurvi ispat @ 370 (ex-for)(+200 PMT LODING CHARGES)" },
  { date: "2026-08-27", no: "361", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Ms Billet 110*110", rate: 41650.0, qty: 500.0, disp: 466.12, rem: "maa khudergarhi @ 356 (ex-ex)" },
  { date: "2026-08-29", no: "369", buyer: "Shri Ram N", seller: "Jai Bhole", item: "Sponge 70:30", rate: 31400.0, qty: 500.0, disp: 482.93, rem: "ocl @ 334 ( ex -for ) ( buyer - grasim, consin- naveen kumar)" },
  { date: "2026-09-01", no: "370", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Pellet", rate: 27800.0, qty: 300.0, disp: 69.6, rem: "rungta mines @ 359 (ex-for)" },
  { date: "2026-09-04", no: "385", buyer: "Jai Bhole", seller: "Dadu Suppl", item: "M.S.Billet", rate: 41800.0, qty: 200.0, disp: 142.83, rem: "Maurvi Ispat@386 (For-For)" },
  { date: "2026-09-04", no: "386", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "M.S.Billet", rate: 42250.0, qty: 200.0, disp: 142.83, rem: "Dadu Supp@385 (For-For)" },
  { date: "2026-09-08", no: "395", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Pellet (0-20)", rate: 28551.0, qty: 300.0, disp: 273.05, rem: "Harnox@394 (Ex-For)" },
  { date: "2026-09-08", no: "396", buyer: "Jai Bhole", seller: "Dadu Suppl", item: "Sponge Pellet", rate: 27000.0, qty: 150.0, disp: 0, rem: "Yashoda Nandan@397 (Dispatch from Rourkela)" },
  { date: "2026-09-08", no: "397", buyer: "Yashoda Na", seller: "Jai Bhole", item: "Sponge Pellet", rate: 28500.0, qty: 150.0, disp: 0, rem: "Dadu@396 (Ex-For)" },
  { date: "2026-09-16", no: "415", buyer: "Jai Bhole", seller: "Harnox", item: "Sponge Pellet", rate: 27500.0, qty: 200.0, disp: 181.13, rem: "yashoda @ 416 (ex-for)" },
  { date: "2026-09-16", no: "416", buyer: "Yashoda Na", seller: "Jai Bhole", item: "Sponge Pellet", rate: 29200.0, qty: 200.0, disp: 201.42, rem: "hornox @ 415 (ex-for)" },
  { date: "2026-09-18", no: "426", buyer: "MightysSte", seller: "Jai Bhole", item: "Sponge Pellet", rate: 29000.0, qty: 300.0, disp: 308.9, rem: "harnox @404 (ex-for)" },
  { date: "2026-09-19", no: "433", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45600.0, qty: 100.0, disp: 89.38, rem: "maurvi @ 412 ( ex-for )" },
  { date: "2026-09-23", no: "438", buyer: "Dadu Suppl", seller: "Shyam Meta", item: "Sponge Pellet", rate: 26521.0, qty: 300.0, disp: 0, rem: "Direct Sauda (Consignee - Mighty Steel)" },
  { date: "2026-09-24", no: "439", buyer: "Jai Bhole", seller: "Shri Bajra", item: "Sponge Iron", rate: 27509.0, qty: 300.0, disp: 299.65, rem: "Maurvi Ispat@442" },
  { date: "2026-09-25", no: "440", buyer: "Dadu Suppl", seller: "Shyam Meta", item: "Sponge Pellet", rate: 26221.0, qty: 150.0, disp: 0, rem: "Direct Sauda (Consignee - Mighty Steel)" },
  { date: "2026-09-25", no: "441", buyer: "Dadu Suppl", seller: "Shyam Meta", item: "Sponge Pellet", rate: 26221.0, qty: 150.0, disp: 0, rem: "Direct Sauda (Consignee - Ishwar Ispat)" },
  { date: "2026-09-25", no: "442", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Sponge Pellet", rate: 27809.0, qty: 300.0, disp: 299.65, rem: "Shri Bajrang Power @439" },
  { date: "2026-09-26", no: "445", buyer: "Jai Bhole", seller: "Nr Ispat", item: "Ms Billet 125*125", rate: 43800.0, qty: 300.0, disp: 299.64, rem: "HINDUSTAN DHAATU @478 (EX-Plant)" },
  { date: "2026-09-26", no: "446", buyer: "Jai Bhole", seller: "Sks Ispat", item: "Ms Billet 125*125", rate: 44511.0, qty: 200.0, disp: 200.22, rem: "Devi Iron @498" },
  { date: "2026-09-26", no: "448", buyer: "Jai Bhole", seller: "Prakash In", item: "Ms Billet 125*125", rate: 44900.0, qty: 100.0, disp: 100.81, rem: "maurvi @ 487" },
  { date: "2026-09-26", no: "449", buyer: "Jai Bhole", seller: "Shaurya Is", item: "Ms Billet 125*125", rate: 44500.0, qty: 200.0, disp: 199.54, rem: "hiindustan dhatu @471 ( ex -for )" },
  { date: "2026-09-26", no: "451", buyer: "Jai Bhole", seller: "Om Shree R", item: "Ms Billet 125*125", rate: 43500.0, qty: 120.0, disp: 120.9, rem: "hindustan dhatu @474 ( ex -for )" },
  { date: "2026-09-26", no: "453", buyer: "Jai Bhole", seller: "Yk Tradeli", item: "Ms Billet 125*125", rate: 43800.0, qty: 100.0, disp: 100.43, rem: "sarthak @483" },
  { date: "2026-09-26", no: "454", buyer: "Jai Bhole", seller: "Radha Govi", item: "Ms Billet 125*125", rate: 43800.0, qty: 150.0, disp: 149.95, rem: "hindustan @ 484 (ex-for)" },
  { date: "2026-09-27", no: "456", buyer: "Jai Bhole", seller: "Madhav Iro", item: "Ms Billet 125*125", rate: 45300.0, qty: 200.0, disp: 114.5, rem: "Devi Iron@497" },
  { date: "2026-09-27", no: "458", buyer: "Jai Bhole", seller: "Rungta Min", item: "Sponge Pellet", rate: 25500.0, qty: 400.0, disp: 378.06, rem: "fourcorner@ 479 ( ex-for ) Sale- narayani ispat @ 464 ( f-f) (LOADING 200+)" },
  { date: "2026-09-27", no: "459", buyer: "Jai Bhole", seller: "Rungta Son", item: "M.S.Billet", rate: 44200.0, qty: 300.0, disp: 290.38, rem: "maurvi ispat @ 463 (ex-for)" },
  { date: "2026-09-28", no: "460", buyer: "Jai Bhole", seller: "Global Log", item: "Sponge Pellet", rate: 28200.0, qty: 400.0, disp: 401.82, rem: "rb ispat @ 461 ( f-f)" },
  { date: "2026-09-28", no: "461", buyer: "R.B Ispat", seller: "Jai Bhole", item: "Sponge Pellet", rate: 29400.0, qty: 400.0, disp: 401.82, rem: "globel @ 460 ( f-f)" },
  { date: "2026-09-29", no: "463", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "M.S.Billet", rate: 45500.0, qty: 300.0, disp: 290.38, rem: "rungta sons @ 459 (ex-for)" },
  { date: "2026-09-29", no: "464", buyer: "Narayani I", seller: "Four Corne", item: "Sponge Pellet", rate: 28000.0, qty: 400.0, disp: 378.06, rem: "jbt@ 479 ( f-f) purchase - rungta @ 458" },
  { date: "2026-09-30", no: "468", buyer: "Jai Bhole", seller: "Maurvi Isp", item: "Ms Billet 110*110", rate: 45725.0, qty: 300.0, disp: 293.81, rem: "rama power @ 469 (f-f)" },
  { date: "2026-09-30", no: "469", buyer: "Rama Power", seller: "Jai Bhole", item: "Ms Billet 110*110", rate: 46100.0, qty: 300.0, disp: 293.81, rem: "maurvi @ 468 (f-f)" },
  { date: "2026-09-30", no: "470", buyer: "Bajrang", seller: "Jai Bhole", item: "Ms Billet 110*110", rate: 45800.0, qty: 400.0, disp: 365.58, rem: "maurvi @ 450" },
  { date: "2026-10-02", no: "472", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46500.0, qty: 200.0, disp: 202.81, rem: "prakash @ 473" },
  { date: "2026-10-02", no: "473", buyer: "Jai Bhole", seller: "Prakash In", item: "Ms Billet 125*125", rate: 44900.0, qty: 200.0, disp: 194.81, rem: "hindustan dhatu @ 472" },
  { date: "2026-10-02", no: "474", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46500.0, qty: 120.0, disp: 120.9, rem: "zeon @451 ( ex -for )" },
  { date: "2026-10-03", no: "478", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46400.0, qty: 300.0, disp: 299.64, rem: "nr ispat @445 (For)" },
  { date: "2026-10-06", no: "479", buyer: "Four Corne", seller: "Jai Bhole", item: "Sponge Pellet", rate: 27900.0, qty: 400.0, disp: 378.06, rem: "rungta mines @ 458 ( ex -for ) sale - narayani ispat @ 464 ( f-f)" },
  { date: "2026-10-06", no: "481", buyer: "Jai Bhole", seller: "Kalindi Is", item: "Ms Billet 125*125", rate: 46000.0, qty: 210.0, disp: 210.31, rem: "maurvi @ 488 (ex-for)" },
  { date: "2026-10-07", no: "482", buyer: "Sarthak", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46100.0, qty: 200.0, disp: 199.27, rem: "radhe govind @ 452" },
  { date: "2026-10-07", no: "483", buyer: "Sarthak", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46100.0, qty: 100.0, disp: 100.43, rem: "yk tradelink @ 453 (ex-for)" },
  { date: "2026-10-08", no: "487", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45950.0, qty: 100.0, disp: 100.81, rem: "prakash @ 448" },
  { date: "2026-10-08", no: "488", buyer: "Maurvi Isp", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 46450.0, qty: 210.0, disp: 211.33, rem: "kalindi @481 (ex-for)" },
  { date: "2026-10-14", no: "489", buyer: "Jai Bhole", seller: "Dadu Suppl", item: "Ms Billet 125*125", rate: 44500.0, qty: 200.0, disp: 130.0, rem: "Devi Iron@498" },
  { date: "2026-10-14", no: "490", buyer: "Jai Bhole", seller: "Shree Radh", item: "Ms Billet 125*125", rate: 44500.0, qty: 300.0, disp: 318.39, rem: "Devi Iron@498 maurvi @ 480(200 mt)" },
  { date: "2026-10-14", no: "491", buyer: "Jai Bhole", seller: "HS Hindust", item: "Ms Billet 125*125", rate: 44500.0, qty: 300.0, disp: 279.6, rem: "fourcorner @ 499 ( f-f ) sale - Hindustan Dhaatu@485" },
  { date: "2026-10-14", no: "492", buyer: "Jai Bhole", seller: "Vaswani In", item: "Ms Billet 125*125", rate: 44211.0, qty: 300.0, disp: 249.38, rem: "Devi Iron@497" },
  { date: "2026-10-14", no: "493", buyer: "Jai Bhole", seller: "Maurvi Isp", item: "Ms Billet 110*110", rate: 44300.0, qty: 300.0, disp: 299.95, rem: "fourcorner @ 503 ( f-f)" },
  { date: "2026-10-14", no: "494", buyer: "Jai Bhole", seller: "Sks Ispat", item: "Ms Billet 125*125", rate: 44511.0, qty: 100.0, disp: 99.74, rem: "fourcorner @ 500  ( ex -for ) sale - Hindustan Dhaatu @ 495" },
  { date: "2026-10-14", no: "495", buyer: "HD Hindust", seller: "Four Corne", item: "Ms Billet 125*125", rate: 45611.0, qty: 100.0, disp: 99.74, rem: "jbt @ 500 ( f-f) purchase - Sks Ispat@494" },
  { date: "2026-10-14", no: "497", buyer: "Devi Iron", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 44950.0, qty: 500.0, disp: 363.88, rem: "Vashwani Ind@492 (300 mt) & Madhav Iron@456 (200 mt)" },
  { date: "2026-10-14", no: "498", buyer: "Devi Iron", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45000.0, qty: 500.0, disp: 441.84, rem: "Dadu Sup@489 (200 mt) & Shree Radhe Shakti@490 (100 mt), SKS (200 Mt)" },
  { date: "2026-10-14", no: "500", buyer: "Four Corne", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45511.0, qty: 100.0, disp: 99.74, rem: "sks ispat @ ( ex -for ) 494 sale - hindustan dhatu @ 495 ( f-f)" },
  { date: "2026-10-15", no: "502", buyer: "HD Hindust", seller: "Four Corne", item: "Ms Billet 125*125", rate: 45000.0, qty: 100.0, disp: 78.47, rem: "jbt@ 504 ( f-f) purchase - maurvi @ 496" },
  { date: "2026-10-19", no: "504", buyer: "Four Corne", seller: "Jai Bhole", item: "Ms Billet 110*110", rate: 44900.0, qty: 100.0, disp: 78.47, rem: "maurvi @ 502 ( f-f)  sale - hindsutan dhatu @ 502" },
  { date: "2026-10-21", no: "505", buyer: "Jai Bhole", seller: "Viswageeta", item: "Ms Billet 125*125", rate: 44500.0, qty: 600.0, disp: 117.6, rem: "hindustan dhatu @ 506" },
  { date: "2026-10-21", no: "506", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45000.0, qty: 600.0, disp: 117.6, rem: "viswageeta @ 505" },
  { date: "2026-10-21", no: "507", buyer: "Jai Bhole", seller: "Maurvi Isp", item: "Ms Billet 125*125", rate: 44200.0, qty: 144.0, disp: 110.7, rem: "hindustan dhatu @ 508" },
  { date: "2026-10-21", no: "508", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45000.0, qty: 144.0, disp: 154.07, rem: "maurvi @ 507" },
  { date: "2026-10-23", no: "509", buyer: "New Tech", seller: "Jai Bhole", item: "M.S.Billet", rate: 44000.0, qty: 200.0, disp: 199.14, rem: "maurvi @ 510 (f-f)" },
  { date: "2026-10-23", no: "510", buyer: "Jai Bhole", seller: "Maurvi Isp", item: "M.S.Billet", rate: 43575.0, qty: 200.0, disp: 199.14, rem: "new tech @ 509 ( f-f)" },
  { date: "2026-10-24", no: "511", buyer: "Jai Bhole", seller: "Dadu Suppl", item: "Ms Billet 125*125", rate: 44400.0, qty: 200.0, disp: 24.96, rem: "hindustan dhatu  @ 512 ( f-f)" },
  { date: "2026-10-24", no: "512", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 45000.0, qty: 200.0, disp: 24.96, rem: "dadu @ 511 ( f-f)" },
  { date: "2026-10-24", no: "513", buyer: "Jai Bhole", seller: "Ars Tredin", item: "Ms Billet 125*125", rate: 44100.0, qty: 300.0, disp: 0, rem: "devi iron @ 514" },
  { date: "2026-10-24", no: "514", buyer: "Devi Iron", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 44700.0, qty: 300.0, disp: 0, rem: "ars @ 513" },
  { date: "2026-10-24", no: "515", buyer: "Jai Bhole", seller: "Ars Tredin", item: "Ms Billet 125*125", rate: 44100.0, qty: 400.0, disp: 0, rem: "hindustan dhatu @ 516" },
  { date: "2026-10-24", no: "516", buyer: "HD Hindust", seller: "Jai Bhole", item: "Ms Billet 125*125", rate: 44700.0, qty: 400.0, disp: 0, rem: "ars @ 515" }
];

const KEY = 'jbOrders';
const isJB = (s) => /^(jbe|jaibhol)/i.test(String(s).replace(/\s/g, ''));
const side = (o) => (isJB(o.buyer) && !isJB(o.seller) ? 'buy' : isJB(o.seller) && !isJB(o.buyer) ? 'sell' : 'other');
const bal = (o) => Math.round((o.qty - o.disp) * 100) / 100;
const num = (n) => (+n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const mapDbRow = (r) => ({
  id: r.id,
  date: r.order_date || '',
  no: r.order_no || '',
  buyer: r.buyer || '',
  seller: r.seller || '',
  item: r.item || '',
  rate: Number(r.rate) || 0,
  qty: Number(r.qty) || 0,
  disp: Number(r.disp) || 0,
  rem: r.remarks || '',
});

const toDbRow = (f) => ({
  order_date: f.date || null,
  order_no: String(f.no || ''),
  buyer: String(f.buyer || ''),
  seller: String(f.seller || ''),
  item: String(f.item || ''),
  rate: Number(f.rate) || 0,
  qty: Number(f.qty) || 0,
  disp: Number(f.disp) || 0,
  remarks: String(f.rem || ''),
});

export default function OrderDelivery() {
  const [data, setData] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: rows, error } = await supabase
        .from('order_book')
        .select('id, order_date, order_no, buyer, seller, item, rate, qty, disp, remarks')
        .order('order_date', { ascending: false });
      if (!active) return;
      if (!error && Array.isArray(rows)) {
        setData(rows.map(mapDbRow));
      }
    })();
    return () => { active = false; };
  }, []);

  const [tab, setTab] = useState('all'); // all | buy | sell | other | ledger
  const [visibleCount, setVisibleCount] = useState(50);
  const [sort, setSort] = useState('date');
  const [dir, setDir] = useState(-1);
  const [q, setQ] = useState('');
  const [partyFlt, setPartyFlt] = useState('');
  const [itemFlt, setItemFlt] = useState('');
  const [stFlt, setStFlt] = useState('');
  const [fromDt, setFromDt] = useState('');
  const [toDt, setToDt] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(new Set());
  const [lsub, setLsub] = useState('all');
  const [basis, setBasis] = useState('disp');
  const [viewIdx, setViewIdx] = useState(null);
  const [editModal, setEditModal] = useState({ open: false, idx: null, form: {} });
  const [uploadPreview, setUploadPreview] = useState({ open: false, rows: [] });
  const [deletePreview, setDeletePreview] = useState({ open: false, indices: [] });
  const [msg, setMsg] = useState('');

  const inTab = (o) =>
    tab === 'all' ||
    (tab === 'ledger' ? side(o) !== 'other' && (lsub === 'all' || side(o) === lsub) : side(o) === tab);

  const getParty = (o) =>
    tab === 'ledger'
      ? side(o) === 'buy'
        ? o.seller
        : o.buyer
      : tab === 'buy'
      ? o.seller
      : tab === 'sell'
      ? o.buyer
      : `${o.buyer} → ${o.seller}`;

  const partyOptions = useMemo(() => [...new Set(data.filter(inTab).map(getParty))].sort(), [data, tab, lsub]);
  const itemOptions = useMemo(() => [...new Set(data.filter(inTab).map((o) => o.item))].sort(), [data, tab, lsub]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return data
      .map((o, idx) => ({ o, idx }))
      .filter(({ o }) => {
        if (!inTab(o)) return false;
        if (partyFlt && getParty(o) !== partyFlt) return false;
        if (itemFlt && o.item !== itemFlt) return false;
        if (stFlt && (bal(o) > 0.001 ? 'Pending' : 'Complete') !== stFlt) return false;
        if (fromDt && o.date < fromDt) return false;
        if (toDt && o.date > toDt) return false;
        if (query) {
          const hay = [...Object.values(o), o.date ? o.date.split('-').reverse().join('-') : '', bal(o), side(o)]
            .filter((v) => v !== null && v !== undefined)
            .join(' ')
            .toLowerCase();
          if (!query.split(/\s+/).every((w) => hay.includes(w))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const val = (x) => (sort === 'bal' ? bal(x.o) : sort === 'type' ? side(x.o) : sort === 'party' ? getParty(x.o) : x.o[sort]);
        return String(val(a)).localeCompare(String(val(b)), undefined, { numeric: true }) * dir;
      });
  }, [data, tab, lsub, q, partyFlt, itemFlt, stFlt, fromDt, toDt, sort, dir]);

  const kpis = useMemo(() => {
    const calc = (arr) => {
      const sum = (f) => arr.reduce((t, x) => t + f(x.o), 0);
      const qty = sum((o) => o.qty);
      const val = sum((o) => o.rate * o.qty);
      return [arr.length, num(qty), num(sum((o) => o.disp)), num(sum((o) => bal(o))), num(qty ? val / qty : 0), num(Math.round(val))];
    };
    const all = calc(filtered);
    const parts = [
      ['Buy', 'buy', 'text-blue-600'],
      ['Sell', 'sell', 'text-emerald-600'],
      ['Direct', 'other', 'text-slate-500'],
    ]
      .map(([n, k, c]) => [n, c, filtered.filter((x) => side(x.o) === k)])
      .filter(([n, , arr]) => n !== 'Direct' || arr.length > 0)
      .map(([n, c, arr]) => [n, c, calc(arr)]);

    const buyPend = filtered.filter((x) => /purcha?se\s*pending/i.test(String(x.o.rem || '')));
    const sellPend = filtered.filter((x) => /sales?\s*pending/i.test(String(x.o.rem || '')));
    const buyPendMt = buyPend.reduce((t, x) => t + (Number(x.o.qty) || 0), 0);
    const sellPendMt = sellPend.reduce((t, x) => t + (Number(x.o.qty) || 0), 0);

    return [
      ...['Orders', 'Quantity (MT)', 'Dispatch (MT)', 'Balance (MT)'].map((label, i) => ({
        label,
        value: all[i],
        parts: parts.map(([n, c, v]) => ({ name: n, cls: c, val: v[i] })),
      })),
      {
        label: 'Buy Purchase',
        value: `${buyPend.length} Orders`,
        parts: [{ name: 'Pending Qty', cls: 'text-blue-600', val: `${num(buyPendMt)} MT` }],
      },
      {
        label: 'Sales Purchase',
        value: `${sellPend.length} Orders`,
        parts: [{ name: 'Pending Qty', cls: 'text-emerald-600', val: `${num(sellPendMt)} MT` }],
      },
    ];
  }, [filtered]);

  const handleExcelDownload = () => {
    const rows = filtered.map(({ o }) => ({
      Date: o.date.split('-').reverse().join('-'),
      Type: side(o) === 'other' ? 'DIRECT' : side(o).toUpperCase(),
      'Order No': o.no,
      Buyer: o.buyer,
      Seller: o.seller,
      Item: o.item,
      Rate: o.rate,
      Qty: o.qty,
      Disp: o.disp,
      Balance: bal(o),
      Remarks: o.rem,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    XLSX.writeFile(wb, 'Jai_Bhole_Order_Book.xlsx');
  };

  const handleUploadExcel = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const headerIdx = matrix.findIndex((row) => {
          const joined = row.map((c) => String(c).toLowerCase()).join('|');
          return joined.includes('order no') && joined.includes('buyer') && joined.includes('seller');
        });
        if (headerIdx === -1) {
          setMsg('Header row (Order No, Buyer, Seller) not found');
          return;
        }
        const headers = matrix[headerIdx].map((h) => String(h).trim().toLowerCase());
        const colIdx = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));
        const iDate = colIdx(['date', 'educational']) !== -1 ? colIdx(['date', 'educational']) : 0;
        const iNo = colIdx(['order no']);
        const iBuyer = colIdx(['buyer']);
        const iSeller = colIdx(['seller']);
        const iItem = colIdx(['item']);
        const iRate = colIdx(['rate']);
        const iQty = colIdx(['quantity', 'qty']);
        const iDisp = colIdx(['disp']);
        const iRem = colIdx(['remark']);

        const fmtDt = (v) => {
          if (v instanceof Date && !isNaN(v.getTime())) return v.toLocaleDateString('en-CA');
          const s = String(v || '').trim();
          const d = new Date(s);
          if (!isNaN(d.getTime())) return d.toLocaleDateString('en-CA');
          return new Date().toLocaleDateString('en-CA');
        };

        const parsed = matrix
          .slice(headerIdx + 1)
          .filter((r) => String(r[iNo] || '').trim() && String(r[iBuyer] || '').trim())
          .map((r) => ({
            date: fmtDt(r[iDate]),
            no: String(r[iNo] || '').trim(),
            buyer: String(r[iBuyer] || '').trim(),
            seller: String(r[iSeller] || '').trim(),
            item: String(r[iItem] || '').trim(),
            rate: parseFloat(String(r[iRate] || '0').replace(/,/g, '')) || 0,
            qty: parseFloat(String(r[iQty] || '0').replace(/,/g, '')) || 0,
            disp: parseFloat(String(r[iDisp] || '0').replace(/,/g, '')) || 0,
            rem: String(r[iRem] || '').trim(),
          }));

        if (parsed.length) {
          setUploadPreview({ open: true, rows: parsed });
        } else {
          setMsg('No valid rows found in Excel');
        }
      } catch (err) {
        setMsg('Invalid Excel file');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const openAddEdit = (idx = null) => {
    const base =
      idx === null
        ? { date: new Date().toLocaleDateString('en-CA'), no: '', buyer: tab === 'sell' ? '' : 'Jai Bhole', seller: tab === 'sell' ? 'Jai Bhole' : '', item: '', rate: 0, qty: 0, disp: 0, rem: '' }
        : { ...data[idx] };
    setEditModal({ open: true, idx, form: base });
  };

  const saveForm = async (e) => {
    e.preventDefault();
    const f = { ...editModal.form, rate: +editModal.form.rate || 0, qty: +editModal.form.qty || 0, disp: +editModal.form.disp || 0 };
    if (editModal.idx === null) {
      const { data: inserted, error } = await supabase
        .from('order_book')
        .insert([toDbRow(f)])
        .select('id, order_date, order_no, buyer, seller, item, rate, qty, disp, remarks')
        .single();
      if (error) {
        setMsg(`Save failed: ${error.message}`);
        return;
      }
      if (inserted) {
        setData((prev) => [mapDbRow(inserted), ...prev]);
      }
    } else {
      const target = data[editModal.idx];
      if (target?.id) {
        const { data: updated, error } = await supabase
          .from('order_book')
          .update({ ...toDbRow(f), updated_at: new Date().toISOString() })
          .eq('id', target.id)
          .select('id, order_date, order_no, buyer, seller, item, rate, qty, disp, remarks')
          .single();
        if (error) {
          setMsg(`Update failed: ${error.message}`);
          return;
        }
        if (updated) {
          setData((prev) => prev.map((item, i) => (i === editModal.idx ? mapDbRow(updated) : item)));
        }
      }
    }
    setEditModal({ open: false, idx: null, form: {} });
  };

  return (
    <div className="p-3 sm:p-5 space-y-4 w-full">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900">Jai Bhole Agency – Order Book</h1>
          <p className="text-xs text-slate-500 font-medium">Order Book, Dispatch Tracking &amp; Party Ledger</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'other' && tab !== 'ledger' && (
            <button type="button" onClick={() => openAddEdit(null)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e7000b] hover:bg-[#c50009] text-white text-xs font-bold cursor-pointer">
              <Plus size={14} /> {tab === 'sell' ? 'Add Sell' : tab === 'buy' ? 'Add Buy' : 'Add Order'}
            </button>
          )}
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer">
            <Upload size={14} /> Upload Excel
            <input type="file" accept=".xls,.xlsx" onChange={handleUploadExcel} className="hidden" />
          </label>
          <button type="button" onClick={handleExcelDownload} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer">
            <Download size={14} /> Excel
          </button>
          {selectedIdx.size > 0 && (
            <button
              type="button"
              onClick={() => setDeletePreview({ open: true, indices: [...selectedIdx] })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
            >
              <Trash2 size={14} /> Delete ({selectedIdx.size})
            </button>
          )}
          {msg && <span className="text-xs font-bold text-emerald-600">{msg}</span>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['all', 'All', List],
          ['buy', 'BUY', ArrowDown],
          ['sell', 'SELL', ArrowUp],
          ['other', 'Direct / Other', ArrowLeftRight],
          ['ledger', 'Ledger', BookOpen],
        ].map(([k, label, Icon]) => {
          const count = k === 'ledger' ? '' : ` (${data.filter((o) => k === 'all' || side(o) === k).length})`;
          return (
            <button
              key={k}
              type="button"
              onClick={() => { setTab(k); setPartyFlt(''); setItemFlt(''); }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                tab === k ? 'bg-[#e7000b] text-white border-[#e7000b]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon size={14} /> {label}{count}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anything (date, type, order no, party, item, rate, qty, remarks)..." className="lg:col-span-2 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg" />
        <select value={partyFlt} onChange={(e) => setPartyFlt(e.target.value)} className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All Parties</option>
          {partyOptions.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={itemFlt} onChange={(e) => setItemFlt(e.target.value)} className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All Items</option>
          {itemOptions.map((it) => <option key={it} value={it}>{it}</option>)}
        </select>
        <select value={stFlt} onChange={(e) => setStFlt(e.target.value)} className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All Status</option>
          <option value="Pending">Pending</option>
          <option value="Complete">Complete</option>
        </select>
        <input type="date" value={fromDt} onChange={(e) => setFromDt(e.target.value)} className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg" />
        <div className="flex gap-1.5">
          <input type="date" value={toDt} onChange={(e) => setToDt(e.target.value)} className="flex-1 min-w-0 px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg" />
          <button type="button" onClick={() => { setQ(''); setPartyFlt(''); setItemFlt(''); setStFlt(''); setFromDt(''); setToDt(''); }} className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
            Clear
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl p-3.5 border border-slate-200/80 border-t-4 border-t-[#e7000b] shadow-2xs">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">{k.label}</span>
            <div className="text-lg font-black text-slate-900 mt-1 pb-1.5 border-b border-slate-100">{k.value}</div>
            <div className="mt-1.5 space-y-0.5">
              {k.parts.map((p) => (
                <div key={p.name} className={`flex justify-between text-[11px] font-bold ${p.cls}`}>
                  <span>{p.name}</span>
                  <span>{p.val}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Table or Ledger */}
      {tab === 'ledger' ? (
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
              {[['all', 'Combined'], ['buy', 'Buy Ledger'], ['sell', 'Sell Ledger']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setLsub(k)} className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${lsub === k ? 'bg-[#e7000b] text-white' : 'text-slate-600'}`}>{l}</button>
              ))}
            </div>
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
              {[['disp', 'Dispatch Qty'], ['qty', 'Order Qty']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setBasis(k)} className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${basis === k ? 'bg-[#e7000b] text-white' : 'text-slate-600'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black uppercase">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Order No</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Party</th>
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3 text-right">Qty (MT)</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">Value ₹</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ o, idx }) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">{o.date.split('-').reverse().join('-')}</td>
                    <td className="py-2.5 px-3 font-bold">{o.no}</td>
                    <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${side(o) === 'buy' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>{side(o).toUpperCase()}</span></td>
                    <td className="py-2.5 px-3 font-semibold">{getParty(o)}</td>
                    <td className="py-2.5 px-3">{o.item}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{num(o[basis])}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{num(o.rate)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">₹{num(Math.round(o.rate * o[basis]))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > 0 && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} orders</span>
              {visibleCount < filtered.length && (
                <span className="text-[#e7000b] font-bold">Scroll down to load next 50...</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div
            className="overflow-x-auto max-h-[65vh]"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120 && visibleCount < filtered.length) {
                setVisibleCount((prev) => Math.min(prev + 50, filtered.length));
              }
            }}
          >
            <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-black uppercase">
                <tr>
                  <th className="py-3 px-3"><input type="checkbox" checked={filtered.length > 0 && selectedIdx.size === filtered.length} onChange={(e) => setSelectedIdx(e.target.checked ? new Set(filtered.map((x) => x.idx)) : new Set())} /></th>
                  {[['date', 'Date'], ['type', 'Type'], ['no', 'Order No'], ['party', tab === 'buy' ? 'Buyer' : tab === 'sell' ? 'Seller' : 'Buyer → Seller'], ['item', 'Item'], ['rate', 'Rate'], ['qty', 'Qty'], ['disp', 'Disp'], ['bal', 'Balance']].map(([k, l]) => (
                    <th key={k} onClick={() => { setDir(sort === k ? -dir : 1); setSort(k); }} className="py-3 px-3 cursor-pointer hover:text-red-600">
                      {l} {sort === k ? (dir > 0 ? '▲' : '▼') : ''}
                    </th>
                  ))}
                  <th className="py-3 px-3">Remarks</th>
                  <th className="py-3 px-3 text-center">View</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr><td colSpan={13} className="py-8 text-center text-slate-400">No records found</td></tr>
                ) : (
                  filtered.slice(0, visibleCount).map(({ o, idx }) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3"><input type="checkbox" checked={selectedIdx.has(idx)} onChange={(e) => { const n = new Set(selectedIdx); e.target.checked ? n.add(idx) : n.delete(idx); setSelectedIdx(n); }} /></td>
                      <td className="py-2.5 px-3">{o.date.split('-').reverse().join('-')}</td>
                      <td className="py-2.5 px-3 font-black">
                        <span className={side(o) === 'buy' ? 'text-blue-600' : side(o) === 'sell' ? 'text-emerald-600' : 'text-slate-500'}>
                          {side(o) === 'other' ? 'DIRECT' : side(o).toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold">{o.no}</td>
                      <td className="py-2.5 px-3 font-semibold">{getParty(o)}</td>
                      <td className="py-2.5 px-3">{o.item}</td>
                      <td className="py-2.5 px-3 font-mono">{num(o.rate)}</td>
                      <td className="py-2.5 px-3 font-mono">{num(o.qty)}</td>
                      <td className="py-2.5 px-3 font-mono">{num(o.disp)}</td>
                      <td className={`py-2.5 px-3 font-mono font-bold ${bal(o) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{num(bal(o))}</td>
                      <td className="py-2.5 px-3 whitespace-normal min-w-[200px] text-slate-500">{o.rem}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button type="button" onClick={() => setViewIdx(idx)} className="w-7 h-7 rounded-full bg-red-50 text-[#e7000b] hover:bg-red-100 inline-flex items-center justify-center cursor-pointer"><Eye size={14} /></button>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        <button type="button" onClick={() => openAddEdit(idx)} className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"><Pencil size={12} /></button>
                        <button type="button" onClick={() => setDeletePreview({ open: true, indices: [idx] })} className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold cursor-pointer"><Trash2 size={12} /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filtered.length > 0 && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} orders</span>
              {visibleCount < filtered.length && (
                <span className="text-[#e7000b] font-bold">Scroll down to load next 50...</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* View Modal */}
      {viewIdx !== null && data[viewIdx] && (() => {
        const vo = data[viewIdx];
        const vSide = side(vo);
        const vBal = bal(vo);
        const vVal = Math.round(vo.rate * vo.qty);
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setViewIdx(null)}>
            <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden border border-slate-200" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="bg-gradient-to-r from-[#c80009] to-[#e7000b] px-5 py-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center font-black text-sm">
                    #{vo.no}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base tracking-tight">Order #{vo.no}</h3>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        vSide === 'buy' ? 'bg-blue-500/90 text-white' : vSide === 'sell' ? 'bg-emerald-500/90 text-white' : 'bg-white/20 text-white'
                      }`}>
                        {vSide}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/80 font-medium">
                      Order Date: {vo.date ? vo.date.split('-').reverse().join('-') : '—'}
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => setViewIdx(null)} className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* Party Flow */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Buyer</span>
                    <span className="text-sm font-black text-slate-800">{vo.buyer || '—'}</span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Seller</span>
                    <span className="text-sm font-black text-slate-800">{vo.seller || '—'}</span>
                  </div>
                </div>

                {/* Item & Rate */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Item</span>
                    <span className="text-sm font-bold text-slate-800">{vo.item || '—'}</span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Rate (₹ / MT)</span>
                    <span className="text-sm font-black text-slate-800">₹{num(vo.rate)}</span>
                  </div>
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200/70">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block mb-0.5">Quantity</span>
                    <span className="text-sm font-black text-slate-900">{num(vo.qty)} MT</span>
                  </div>
                  <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200/70">
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block mb-0.5">Dispatch</span>
                    <span className="text-sm font-black text-slate-900">{num(vo.disp)} MT</span>
                  </div>
                  <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200/70">
                    <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block mb-0.5">Balance</span>
                    <span className="text-sm font-black text-amber-700">{num(vBal)} MT</span>
                  </div>
                  <div className="bg-indigo-50/70 p-3 rounded-xl border border-indigo-200/70">
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block mb-0.5">Order Value</span>
                    <span className="text-sm font-black text-indigo-700">₹{num(vVal)}</span>
                  </div>
                </div>

                {/* Remarks */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Remarks</span>
                  <span className="text-xs font-semibold text-slate-700">{vo.rem || '—'}</span>
                </div>

                {/* Footer */}
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setViewIdx(null)}
                    className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Preview Modal */}
      {deletePreview.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setDeletePreview({ open: false, indices: [] })}>
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-rose-600 px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="font-black text-sm">Delete Preview ({deletePreview.indices.length} Orders)</h3>
              <button type="button" onClick={() => setDeletePreview({ open: false, indices: [] })} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="px-5 pt-3 text-xs font-semibold text-rose-600">
              {deletePreview.indices.length} order(s) will be deleted. This cannot be undone.
            </div>
            <div className="p-4 max-h-[55vh] overflow-auto">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black uppercase">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Order No</th>
                    <th className="py-2 px-3">Buyer</th>
                    <th className="py-2 px-3">Seller</th>
                    <th className="py-2 px-3">Item</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Disp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deletePreview.indices.map((i, idxNum) => {
                    const r = data[i];
                    if (!r) return null;
                    return (
                      <tr key={i} className="hover:bg-rose-50/40">
                        <td className="py-2 px-3 text-slate-400">{idxNum + 1}</td>
                        <td className="py-2 px-3">{r.date.split('-').reverse().join('-')}</td>
                        <td className="py-2 px-3 font-black">
                          <span className={side(r) === 'buy' ? 'text-blue-600' : side(r) === 'sell' ? 'text-emerald-600' : 'text-slate-500'}>
                            {side(r) === 'other' ? 'DIRECT' : side(r).toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-bold">{r.no}</td>
                        <td className="py-2 px-3">{r.buyer}</td>
                        <td className="py-2 px-3">{r.seller}</td>
                        <td className="py-2 px-3">{r.item}</td>
                        <td className="py-2 px-3 text-right font-mono">{num(r.rate)}</td>
                        <td className="py-2 px-3 text-right font-mono">{num(r.qty)}</td>
                        <td className="py-2 px-3 text-right font-mono">{num(r.disp)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setDeletePreview({ open: false, indices: [] })} className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const delSet = new Set(deletePreview.indices);
                  const ids = deletePreview.indices.map((i) => data[i]?.id).filter(Boolean);
                  if (ids.length > 0) {
                    await supabase.from('order_book').delete().in('id', ids);
                  }
                  setData((prev) => prev.filter((_, i) => !delSet.has(i)));
                  setSelectedIdx(new Set());
                  setMsg(`${deletePreview.indices.length} order(s) deleted`);
                  setDeletePreview({ open: false, indices: [] });
                }}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete {deletePreview.indices.length}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Upload Preview Modal */}
      {uploadPreview.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setUploadPreview({ open: false, rows: [] })}>
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#e7000b] px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="font-black text-sm">Excel Upload Preview ({uploadPreview.rows.length} Orders)</h3>
              <button type="button" onClick={() => setUploadPreview({ open: false, rows: [] })} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-auto">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black uppercase">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Order No</th>
                    <th className="py-2 px-3">Buyer</th>
                    <th className="py-2 px-3">Seller</th>
                    <th className="py-2 px-3">Item</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Disp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uploadPreview.rows.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-400">{i + 1}</td>
                      <td className="py-2 px-3">{r.date.split('-').reverse().join('-')}</td>
                      <td className="py-2 px-3 font-black">
                        <span className={side(r) === 'buy' ? 'text-blue-600' : side(r) === 'sell' ? 'text-emerald-600' : 'text-slate-500'}>
                          {side(r) === 'other' ? 'DIRECT' : side(r).toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-bold">{r.no}</td>
                      <td className="py-2 px-3">{r.buyer}</td>
                      <td className="py-2 px-3">{r.seller}</td>
                      <td className="py-2 px-3">{r.item}</td>
                      <td className="py-2 px-3 text-right font-mono">{num(r.rate)}</td>
                      <td className="py-2 px-3 text-right font-mono">{num(r.qty)}</td>
                      <td className="py-2 px-3 text-right font-mono">{num(r.disp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setUploadPreview({ open: false, rows: [] })} className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const payload = uploadPreview.rows.map(toDbRow);
                  const { data: inserted, error } = await supabase
                    .from('order_book')
                    .insert(payload)
                    .select('id, order_date, order_no, buyer, seller, item, rate, qty, disp, remarks');
                  if (error) {
                    setMsg(`Import failed: ${error.message}`);
                  } else if (Array.isArray(inserted)) {
                    setData((prev) => [...inserted.map(mapDbRow), ...prev]);
                    setMsg(`${inserted.length} order(s) imported`);
                  }
                  setUploadPreview({ open: false, rows: [] });
                }}
                className="px-4 py-1.5 rounded-lg bg-[#e7000b] text-white text-xs font-bold cursor-pointer"
              >
                Confirm &amp; Save ({uploadPreview.rows.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {editModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setEditModal({ open: false, idx: null, form: {} })}>
          <form onSubmit={saveForm} className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#e7000b] px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="font-black text-sm">{editModal.idx === null ? 'New Order' : 'Edit Order'}</h3>
              <button type="button" onClick={() => setEditModal({ open: false, idx: null, form: {} })} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 text-xs">
              {[['date', 'Date', 'date'], ['no', 'Order No', 'text'], ['buyer', 'Buyer', 'text'], ['seller', 'Seller', 'text'], ['item', 'Item', 'text'], ['rate', 'Rate', 'number'], ['qty', 'Quantity', 'number'], ['disp', 'Disp Qty', 'number'], ['rem', 'Remarks', 'text']].map(([k, l, t]) => (
                <label key={k} className={k === 'rem' ? 'col-span-2' : ''}>
                  <span className="font-bold text-slate-600 block mb-1">{l}</span>
                  <input type={t} step="any" required={k !== 'rem' && k !== 'disp'} value={editModal.form[k] ?? ''} onChange={(e) => setEditModal((prev) => ({ ...prev, form: { ...prev.form, [k]: e.target.value } }))} className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg" />
                </label>
              ))}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setEditModal({ open: false, idx: null, form: {} })} className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#e7000b] text-white text-xs font-bold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
