// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.MAP_LABELS = {
	volcano_archipelago: 'Sopka (ABCD)',
	waterfall_archipelago: 'Vodopád (X1X + A–F)'
};

PmCb.WATERFALL_RADIAL_PUSH = 0.77;
PmCb.WATERFALL_MODEL_SCALE = 120.0;

PmCb.SECTOR_DB = {
	volcano_archipelago: [
		{ id: 0, short: 'A1M', name: 'A1: Mati Tudokk', x: 1249, y: 816, connections: [1,3,4,5] },
		{ id: 1, short: 'B1O', name: 'B1: Ofrus Remyr', x: 1327, y: 996, connections: [0,2,6,7] },
		{ id: 2, short: 'C1N', name: 'C1: Niali Diath', x: 1064, y: 1011, connections: [1,3,8,9] },
		{ id: 3, short: 'D1B', name: 'D1: Brurat Andgiry', x: 1064, y: 838, connections: [0,2,10,11] },
		{ id: 4, short: 'A2S', name: 'A2: Sladisk Icro', x: 1269, y: 629, connections: [0,5,11,12,13] },
		{ id: 5, short: 'A2T', name: 'A2: Tevomospa', x: 1482, y: 752, connections: [0,4,6,14,15] },
		{ id: 6, short: 'B2S', name: 'B2: Subeblic', x: 1541, y: 984, connections: [1,5,7,16,17] },
		{ id: 7, short: 'B2T', name: 'B2: Taspac', x: 1375, y: 1197, connections: [1,6,8,18,19] },
		{ id: 8, short: 'C2S', name: 'C2: Shadsterning', x: 1052, y: 1217, connections: [2,7,9,20,21] },
		{ id: 9, short: 'C2T', name: 'C2: Tayencoria', x: 878, y: 1063, connections: [2,8,10,22,23] },
		{ id: 10, short: 'D2S', name: 'D2: Slandmonii', x: 791, y: 794, connections: [3,9,11,24,25] },
		{ id: 11, short: 'D2T', name: 'D2: Tachmazer', x: 974, y: 658, connections: [3,4,10,26,27] },
		{ id: 12, short: 'A3V', name: 'A3: Vobolize', x: 1218, y: 479, connections: [4,13,27,28,29] },
		{ id: 13, short: 'A3X', name: 'A3: Xemga', x: 1407, y: 523, connections: [4,12,14,30,31] },
		{ id: 14, short: 'A3Y', name: 'A3: Yelili', x: 1592, y: 574, connections: [5,13,15,32,33] },
		{ id: 15, short: 'A3Z', name: 'A3: Zamva', x: 1693, y: 710, connections: [5,14,16,34,35] },
		{ id: 16, short: 'B3V', name: 'B3: Vishrain', x: 1721, y: 889, connections: [6,15,17,36,37] },
		{ id: 17, short: 'B3X', name: 'B3: Xidorpupo', x: 1800, y: 1241, connections: [6,16,18,38,39] },
		{ id: 18, short: 'B3Y', name: 'B3: Yepadlic', x: 1710, y: 1364, connections: [7,17,19,40,41] },
		{ id: 19, short: 'B3Z', name: 'B3: Zilsier', x: 1528, y: 1401, connections: [7,18,20,42,43] },
		{ id: 20, short: 'C3V', name: 'C3: Vilipne', x: 1132, y: 1382, connections: [8,19,21,44,45] },
		{ id: 21, short: 'C3X', name: 'C3: Xistan', x: 851, y: 1343, connections: [8,20,22,46,47] },
		{ id: 22, short: 'C3Y', name: 'C3: Yeraim', x: 656, y: 1220, connections: [9,21,23,48,49] },
		{ id: 23, short: 'C3Z', name: 'C3: Zeaslo', x: 569, y: 1050, connections: [9,22,24,50,51] },
		{ id: 24, short: 'D3V', name: 'D3: Verdebu', x: 592, y: 824, connections: [10,23,25,52,53] },
		{ id: 25, short: 'D3X', name: 'D3: Xiwait', x: 628, y: 636, connections: [10,24,26,54,55] },
		{ id: 26, short: 'D3Y', name: 'D3: Yerat', x: 788, y: 520, connections: [11,25,27,56,57] },
		{ id: 27, short: 'D3Z', name: 'D3: Zilgypt', x: 1025, y: 484, connections: [11,12,26,58,59] },
		{ id: 28, short: 'A4A', name: 'A4: Aithmirash', x: 1176, y: 310, connections: [12,29,59] },
		{ id: 29, short: 'A4B', name: 'A4: Bangma Mynia', x: 1337, y: 316, connections: [12,28,30] },
		{ id: 30, short: 'A4C', name: 'A4: Cuatishca', x: 1473, y: 354, connections: [13,29,31] },
		{ id: 31, short: 'A4D', name: 'A4: Dilandmoor', x: 1591, y: 391, connections: [13,30,32] },
		{ id: 32, short: 'A4E', name: 'A4: Eda Monwe', x: 1723, y: 398, connections: [14,31,33] },
		{ id: 33, short: 'A4F', name: 'A4: Frimoandbada', x: 1839, y: 477, connections: [14,32,34] },
		{ id: 34, short: 'A4G', name: 'A4: Gosolastan', x: 1962, y: 590, connections: [15,33,35] },
		{ id: 35, short: 'A4H', name: 'A4: Hasaint', x: 2047, y: 688, connections: [15,34,36] },
		{ id: 36, short: 'B4A', name: 'B4: Aguime', x: 1970, y: 842, connections: [16,35,37] },
		{ id: 37, short: 'B4B', name: 'B4: Bliclatan', x: 1900, y: 1000, connections: [16,36,38] },
		{ id: 38, short: 'B4C', name: 'B4: Capepesk', x: 2088, y: 1176, connections: [17,37,39] },
		{ id: 39, short: 'B4D', name: 'B4: Dalomstates', x: 2138, y: 1361, connections: [17,38,40] },
		{ id: 40, short: 'B4E', name: 'B4: Engthio', x: 2113, y: 1504, connections: [18,39,41] },
		{ id: 41, short: 'B4F', name: 'B4: Fradistaro', x: 1951, y: 1590, connections: [18,40,42] },
		{ id: 42, short: 'B4G', name: 'B4: Goima', x: 1735, y: 1605, connections: [19,41,43] },
		{ id: 43, short: 'B4H', name: 'B4: Hranreka', x: 1416, y: 1454, connections: [19,42,44] },
		{ id: 44, short: 'C4A', name: 'C4: Andgalbou', x: 1240, y: 1521, connections: [20,43,45] },
		{ id: 45, short: 'C4B', name: 'C4: Bangne Casau', x: 1015, y: 1601, connections: [20,44,46] },
		{ id: 46, short: 'C4C', name: 'C4: Cagalpo', x: 808, y: 1586, connections: [21,45,47] },
		{ id: 47, short: 'C4D', name: 'C4: Denwana', x: 686, y: 1532, connections: [21,46,48] },
		{ id: 48, short: 'C4E', name: 'C4: Eastkiabumi', x: 455, y: 1410, connections: [22,47,49] },
		{ id: 49, short: 'C4F', name: 'C4: Francedian', x: 304, y: 1318, connections: [22,48,50] },
		{ id: 50, short: 'C4G', name: 'C4: Guayla', x: 257, y: 1182, connections: [23,49,51] },
		{ id: 51, short: 'C4H', name: 'C4: Hoguay', x: 267, y: 1011, connections: [23,50,52] },
		{ id: 52, short: 'D4A', name: 'D4: Arasruhana', x: 429, y: 851, connections: [24,51,53] },
		{ id: 53, short: 'D4B', name: 'D4: Basainti', x: 300, y: 718, connections: [24,52,54] },
		{ id: 54, short: 'D4C', name: 'D4: Camehermenle', x: 415, y: 600, connections: [25,53,55] },
		{ id: 55, short: 'D4D', name: 'D4: Dabiala', x: 398, y: 465, connections: [25,54,56] },
		{ id: 56, short: 'D4E', name: 'D4: Enggreboka', x: 507, y: 361, connections: [26,55,57] },
		{ id: 57, short: 'D4F', name: 'D4: Finnited', x: 723, y: 311, connections: [26,56,58] },
		{ id: 58, short: 'D4G', name: 'D4: Guayre Bhugera', x: 878, y: 252, connections: [27,57,59] },
		{ id: 59, short: 'D4H', name: 'D4: Honbo', x: 1042, y: 302, connections: [27,28,58] }
	],
	waterfall_archipelago: [
		{ id: 0, short: 'X1X', name: 'X1X: Elleorus', x: 9, y: 9, connections: [1,2,3,4,5,6] },
		{ id: 1, short: 'A2A', name: 'A2A: Flunnipia', x: 9, y: 7, connections: [0,2,6,7,8,18] },
		{ id: 2, short: 'B2A', name: 'B2A: Achinata', x: 11, y: 8, connections: [0,1,3,8,9,10] },
		{ id: 3, short: 'C2A', name: 'C2A: Enudran', x: 11, y: 10, connections: [0,2,4,10,11,12] },
		{ id: 4, short: 'D2A', name: 'D2A: Zebbeasos', x: 9, y: 11, connections: [0,3,5,12,13,14] },
		{ id: 5, short: 'E2A', name: 'E2A: Appatinaka', x: 7, y: 10, connections: [0,4,6,14,15,16] },
		{ id: 6, short: 'F2A', name: 'F2A: Kracciarhia', x: 7, y: 8, connections: [0,1,5,16,17,18] },
		{ id: 7, short: 'A3A', name: 'A3A: Micianary', x: 9, y: 5, connections: [1,8,18,19,20,36] },
		{ id: 8, short: 'A3B', name: 'A3B: Sheaggasia', x: 11, y: 6, connections: [1,2,7,9,20,21] },
		{ id: 9, short: 'B3A', name: 'B3A: Birrathan', x: 13, y: 7, connections: [2,8,10,21,22,23] },
		{ id: 10, short: 'B3B', name: 'B3B: Phiodeanet', x: 13, y: 9, connections: [2,3,9,11,23,24] },
		{ id: 11, short: 'C3A', name: 'C3A: Ioppiorion', x: 13, y: 11, connections: [3,10,12,24,25,26] },
		{ id: 12, short: 'C3B', name: 'C3B: Acyalyn', x: 11, y: 12, connections: [3,4,11,13,26,27] },
		{ id: 13, short: 'D3A', name: 'D3A: Giobbolas', x: 9, y: 13, connections: [4,12,14,27,28,29] },
		{ id: 14, short: 'D3B', name: 'D3B: Briocealyn', x: 7, y: 12, connections: [4,5,13,15,29,30] },
		{ id: 15, short: 'E3A', name: 'E3A: Joviolmond', x: 5, y: 11, connections: [5,14,16,30,31,32] },
		{ id: 16, short: 'E3B', name: 'E3B: Ciobiathis', x: 5, y: 9, connections: [5,6,15,17,32,33] },
		{ id: 17, short: 'F3A', name: 'F3A: Preammirune', x: 5, y: 7, connections: [6,16,18,33,34,35] },
		{ id: 18, short: 'F3B', name: 'F3B: Exoryme', x: 7, y: 6, connections: [1,6,7,17,35,36] },
		{ id: 19, short: 'A4A', name: 'A4A: Phiossiania', x: 9, y: 3, connections: [7,20,36,37,38,60] },
		{ id: 20, short: 'A4B', name: 'A4B: Klitimelan', x: 11, y: 4, connections: [7,8,19,21,38,39] },
		{ id: 21, short: 'A4C', name: 'A4C: Ioclequey', x: 13, y: 5, connections: [8,9,20,22,39,40] },
		{ id: 22, short: 'B4A', name: 'B4A: Lastaruz', x: 15, y: 6, connections: [9,21,23,40,41,42] },
		{ id: 23, short: 'B4B', name: 'B4B: Ecceacyre', x: 15, y: 8, connections: [9,10,22,24,42,43] },
		{ id: 24, short: 'B4C', name: 'B4C: Yastalyn', x: 15, y: 10, connections: [10,11,23,25,43,44] },
		{ id: 25, short: 'C4A', name: 'C4A: Chobbiabis', x: 15, y: 12, connections: [11,24,26,44,45,46] },
		{ id: 26, short: 'C4B', name: 'C4B: Mioccijan', x: 13, y: 13, connections: [11,12,25,27,46,47] },
		{ id: 27, short: 'C4C', name: 'C4C: Cheabenium', x: 11, y: 14, connections: [12,13,26,28,47,48] },
		{ id: 28, short: 'D4A', name: 'D4A: Diodiriel', x: 9, y: 15, connections: [13,27,29,48,49,50] },
		{ id: 29, short: 'D4B', name: 'D4B: Driqela', x: 7, y: 14, connections: [13,14,28,30,50,51] },
		{ id: 30, short: 'D4C', name: 'D4C: Gakiaran', x: 5, y: 13, connections: [14,15,29,31,51,52] },
		{ id: 31, short: 'E4A', name: 'E4A: Phulotora', x: 3, y: 12, connections: [15,30,32,52,53,54] },
		{ id: 32, short: 'E4B', name: 'E4B: Iccothaer', x: 3, y: 10, connections: [15,16,31,33,54,55] },
		{ id: 33, short: 'E4C', name: 'E4C: Ohephere', x: 3, y: 8, connections: [16,17,32,34,55,56] },
		{ id: 34, short: 'F4A', name: 'F4A: Xioceomos', x: 3, y: 6, connections: [17,33,35,56,57,58] },
		{ id: 35, short: 'F4B', name: 'F4B: Oglilyn', x: 5, y: 5, connections: [17,18,34,36,58,59] },
		{ id: 36, short: 'F4C', name: 'F4C: Omialanto', x: 7, y: 4, connections: [7,18,19,35,59,60] },
		{ id: 37, short: 'A5A', name: 'A5A: Appiatoph', x: 9, y: 1, connections: [19,38,60] },
		{ id: 38, short: 'A5B', name: 'A5B: Cuchrarahe', x: 11, y: 2, connections: [19,20,37,39] },
		{ id: 39, short: 'A5C', name: 'A5C: Eokkirune', x: 13, y: 3, connections: [20,21,38,40] },
		{ id: 40, short: 'A5D', name: 'A5D: Iyoriyaz', x: 15, y: 4, connections: [21,22,39,41] },
		{ id: 41, short: 'B5A', name: 'B5A: Strennearial', x: 17, y: 5, connections: [22,40,42] },
		{ id: 42, short: 'B5B', name: 'B5B: Atherathios', x: 17, y: 7, connections: [22,23,41,43] },
		{ id: 43, short: 'B5C', name: 'B5C: Xeaxudin', x: 17, y: 9, connections: [23,24,42,44] },
		{ id: 44, short: 'B5D', name: 'B5D: Stronolyn', x: 17, y: 11, connections: [24,25,43,45] },
		{ id: 45, short: 'C5A', name: 'C5A: Stuckodod', x: 17, y: 13, connections: [25,44,46] },
		{ id: 46, short: 'C5B', name: 'C5B: Kazazriel', x: 15, y: 14, connections: [25,26,45,47] },
		{ id: 47, short: 'C5C', name: 'C5C: Pilitallios', x: 13, y: 15, connections: [26,27,46,48] },
		{ id: 48, short: 'C5D', name: 'C5D: Xishotish', x: 11, y: 16, connections: [27,28,47,49] },
		{ id: 49, short: 'D5A', name: 'D5A: Gegleadore', x: 9, y: 17, connections: [28,48,50] },
		{ id: 50, short: 'D5B', name: 'D5B: Wrorrulan', x: 7, y: 16, connections: [28,29,49,51] },
		{ id: 51, short: 'D5C', name: 'D5C: Cleoseotophy', x: 5, y: 15, connections: [29,30,50,52] },
		{ id: 52, short: 'D5D', name: 'D5D: Equioque', x: 3, y: 14, connections: [30,31,51,53] },
		{ id: 53, short: 'E5A', name: 'E5A: Eatutiar', x: 1, y: 13, connections: [31,52,54] },
		{ id: 54, short: 'E5B', name: 'E5B: Kaweariael', x: 1, y: 11, connections: [31,32,53,55] },
		{ id: 55, short: 'E5C', name: 'E5C: Yossiryon', x: 1, y: 9, connections: [32,33,54,56] },
		{ id: 56, short: 'E5D', name: 'E5D: Ecladorth', x: 1, y: 7, connections: [33,34,55,57] },
		{ id: 57, short: 'F5A', name: 'F5A: Udriomond', x: 1, y: 5, connections: [34,56,58] },
		{ id: 58, short: 'F5B', name: 'F5B: Kreamenon', x: 3, y: 4, connections: [34,35,57,59] },
		{ id: 59, short: 'F5C', name: 'F5C: Jokuthriaz', x: 5, y: 3, connections: [35,36,58,60] },
		{ id: 60, short: 'F5D', name: 'F5D: Gleoleaterra', x: 7, y: 2, connections: [19,36,37,59] }
	]
};

PmCb.getMapMeta = function (mapId) {
	return PmCb.SECTOR_DB[mapId] || null;
};

PmCb.getSectorMeta = function (mapId, provId) {
	const list = PmCb.getMapMeta(mapId);
	if (!list) return null;
	const id = Number(provId) || 0;
	return list[id] || list.find((s) => s.id === id) || null;
};

PmCb.getModelCoords = function (mapId, provId) {
	const meta = PmCb.getSectorMeta(mapId, provId);
	if (!meta) return null;
	if (mapId === 'volcano_archipelago') {
		return { mx: meta.x, my: meta.y };
	}
	if (meta.id >= 37) {
		const ang = -Math.PI / 2.0 + (2.0 * Math.PI * (meta.id - 37)) / 24.0;
		const ca = Math.cos(ang);
		const sa = Math.sin(ang);
		const rxEff = 8.24 - 0.55 * Math.pow(ca, 4);
		const ux5 = rxEff * ca;
		const uy5 = 8.30 * sa;
		return {
			mx: 1000.0 + ux5 * PmCb.WATERFALL_MODEL_SCALE,
			my: 1000.0 + uy5 * PmCb.WATERFALL_MODEL_SCALE
		};
	}
	const dx0 = (meta.x - 9.0) * (Math.sqrt(3) / 2.0);
	const dy0 = (meta.y - 9.0);
	const r = Math.hypot(dx0, dy0);
	let ux = 0;
	let uy = 0;
	if (r > 0) {
		const factor = (r + PmCb.WATERFALL_RADIAL_PUSH) / r;
		ux = dx0 * factor;
		uy = dy0 * factor;
	}
	return {
		mx: 1000.0 + ux * PmCb.WATERFALL_MODEL_SCALE,
		my: 1000.0 + uy * PmCb.WATERFALL_MODEL_SCALE
	};
};

PmCb.getDefaultCalibSectors = function (mapId) {
	if (mapId === 'volcano_archipelago') {
		return { p1Id: 24, p2Id: 14, p3Id: 18 };
	}
	return { p1Id: 34, p2Id: 19, p3Id: 26 };
};

PmCb.getMapCalibration = function (mapId) {
	if (!mapId) return null;
	const c = PmCb.calibStore.maps[mapId];
	if (!c || !Number.isFinite(c.scaleX) || !Number.isFinite(c.scaleY)) return null;
	return c;
};

PmCb.computeCalibrationFrom3Points = function (mapId, p1Id, pt1, p2Id, pt2, p3Id, pt3) {
	const m1 = PmCb.getModelCoords(mapId, p1Id);
	const m2 = PmCb.getModelCoords(mapId, p2Id);
	const m3 = PmCb.getModelCoords(mapId, p3Id);
	if (!m1 || !m2 || !m3) {
		return { ok: false, error: 'Neplatné sektory pro výpočet kalibrace.' };
	}
	const dmx = m2.mx - m1.mx;
	const dmy = m2.my - m1.my;
	if (Math.abs(dmx) < 80 || Math.abs(dmy) < 80) {
		return { ok: false, error: 'Body 1 a 2 musí být od sebe dostatečně vzdálené vodorovně i svisle.' };
	}
	const scaleX = (pt2.x - pt1.x) / dmx;
	const scaleY = (pt2.y - pt1.y) / dmy;
	if (scaleX < 0.3 || scaleX > 2.6 || scaleY < 0.3 || scaleY > 2.6) {
		return { ok: false, error: `Podezřelé měřítko (${scaleX.toFixed(2)} / ${scaleY.toFixed(2)}) — zkontroluj vybrané sektory.` };
	}
	const offsetL = pt1.x - scaleX * m1.mx;
	const offsetT = pt1.y - scaleY * m1.my;
	const offsetR = pt3.x - scaleX * m3.mx;
	const offsetB = pt3.y - scaleY * m3.my;

	const calib = {
		scaleX: Number(scaleX.toFixed(5)),
		scaleY: Number(scaleY.toFixed(5)),
		offsetL: Number(offsetL.toFixed(1)),
		offsetR: Number(offsetR.toFixed(1)),
		offsetT: Number(offsetT.toFixed(1)),
		offsetB: Number(offsetB.toFixed(1)),
		updatedAt: Date.now()
	};
	PmCb.calibStore.maps[mapId] = calib;
	PmCb.saveCalibStore();
	return { ok: true, calib };
};

PmCb.getSectorOffset = function (mapId, provId) {
	const key = `${mapId}:${Number(provId) || 0}`;
	const off = PmCb.calibStore.sectorOffsets[key];
	if (!off) return { dx: 0, dy: 0 };
	return { dx: Number(off.dx) || 0, dy: Number(off.dy) || 0 };
};

PmCb.setSectorOffset = function (mapId, provId, dx, dy) {
	const key = `${mapId}:${Number(provId) || 0}`;
	const ndx = Math.round(Number(dx) || 0);
	const ndy = Math.round(Number(dy) || 0);
	if (ndx === 0 && ndy === 0) {
		delete PmCb.calibStore.sectorOffsets[key];
	} else {
		PmCb.calibStore.sectorOffsets[key] = { dx: ndx, dy: ndy };
	}
	PmCb.saveCalibStore();
};

PmCb.getViewportScreenOrigin = function () {
	const chromeTop = Math.max(0, (window.outerHeight || 1032) - (window.innerHeight || 945));
	const chromeLeft = Math.max(0, Math.round(((window.outerWidth || 1920) - (window.innerWidth || 1920)) / 2));
	return {
		originX: (window.screenX || 0) + chromeLeft,
		originY: (window.screenY || 0) + chromeTop,
		viewW: window.innerWidth || 1920,
		viewH: window.innerHeight || 945
	};
};

PmCb.isScreenPointSafe = function (screenX, screenY) {
	const vp = PmCb.getViewportScreenOrigin();
	const cx = screenX - vp.originX;
	const cy = screenY - vp.originY;

	if (cx < 105 || cx > vp.viewW - 105) return false;
	if (cy < 76 || cy > vp.viewH - 66) return false;
	if (cx >= vp.viewW / 2 - 125 && cx <= vp.viewW / 2 + 125 && cy < 130) return false;
	if (cx < 355 && cy > vp.viewH - 175) return false;

	const panel = document.getElementById('pm-cb-panel');
	if (panel && panel.offsetParent !== null) {
		const r = panel.getBoundingClientRect();
		const px1 = vp.originX + r.left - 14;
		const py1 = vp.originY + r.top - 14;
		const px2 = vp.originX + r.right + 14;
		const py2 = vp.originY + r.bottom + 14;
		if (screenX >= px1 && screenX <= px2 && screenY >= py1 && screenY <= py2) {
			return false;
		}
	}
	return true;
};

PmCb.resolveSectorScreenTarget = function (mapId, provId) {
	const calib = PmCb.getMapCalibration(mapId);
	if (!calib) return { ok: false, error: 'NO_CALIB' };
	const model = PmCb.getModelCoords(mapId, provId);
	if (!model) return { ok: false, error: 'NO_SECTOR' };

	const fine = PmCb.getSectorOffset(mapId, provId);
	const stops = [
		{ code: 'LT', ox: calib.offsetL, oy: calib.offsetT, isMid: false },
		{ code: 'RT', ox: calib.offsetR, oy: calib.offsetT, isMid: false },
		{ code: 'LB', ox: calib.offsetL, oy: calib.offsetB, isMid: false },
		{ code: 'RB', ox: calib.offsetR, oy: calib.offsetB, isMid: false }
	];

	const travelY = Math.round(calib.offsetT - calib.offsetB);
	if (travelY > 360) {
		const midShift = Math.min(560, Math.round(travelY / 2));
		const offsetM = calib.offsetT - midShift;
		stops.push({ code: `LM_${midShift}`, ox: calib.offsetL, oy: offsetM, isMid: true });
		stops.push({ code: `RM_${midShift}`, ox: calib.offsetR, oy: offsetM, isMid: true });
	}

	const vp = PmCb.getViewportScreenOrigin();
	const idealX = vp.originX + Math.round(vp.viewW * 0.5);
	const idealY = vp.originY + Math.round(vp.viewH * 0.49);

	const candidates = stops.map((st) => {
		const sx = Math.round(calib.scaleX * model.mx + st.ox + fine.dx);
		const sy = Math.round(calib.scaleY * model.my + st.oy + fine.dy);
		const safe = PmCb.isScreenPointSafe(sx, sy);
		const dist = Math.hypot(sx - idealX, sy - idealY)
			+ (st.isMid ? 55 : 0)
			- (PmCb.state.currentCameraStop === st.code ? 35 : 0);
		return { stopCode: st.code, screenX: sx, screenY: sy, safe, score: dist };
	});

	candidates.sort((a, b) => {
		if (a.safe !== b.safe) return a.safe ? -1 : 1;
		return a.score - b.score;
	});

	const best = candidates[0];
	return {
		ok: true,
		stopCode: best.stopCode,
		screenX: best.screenX,
		screenY: best.screenY,
		safe: best.safe,
		candidates
	};
};
