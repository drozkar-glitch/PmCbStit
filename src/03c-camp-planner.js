// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.CAMP_MIN_TREASURY_DEFAULT = 80000;
PmCb.CAMP_BUILD_MODES = ['classic', 'vp', 'goods'];

PmCb.normalizeCampBuildMode = function (raw) {
	const s = String(raw || '').trim().toLowerCase();
	if (s === 'vp' || s === 'points' || s === 'body') return 'vp';
	if (s === 'goods' || s === 'surky' || s === 'treasury') return 'goods';
	return 'classic';
};

PmCb.getCampBuildModeLabel = function (mode) {
	const m = PmCb.normalizeCampBuildMode(mode ?? PmCb.settings?.campBuildMode);
	if (m === 'vp') return '🏆 Max. body/h (až 3 pole)';
	if (m === 'goods') return '📦 Šetřit surky (max 2 pole)';
	return '🏰 Klasika (2× Polní tábor)';
};

PmCb.getMaxCampSlots = function (mode) {
	const m = PmCb.normalizeCampBuildMode(mode ?? PmCb.settings?.campBuildMode);
	return m === 'vp' ? 3 : 2;
};

PmCb.getMinTreasuryThreshold = function () {
	const raw = Number(PmCb.settings?.campMinTreasury);
	return (Number.isFinite(raw) && raw >= 0) ? Math.round(raw) : PmCb.CAMP_MIN_TREASURY_DEFAULT;
};

PmCb.STATIC_GBG_BUILDINGS = {
	basic_field_outpost: { isCamp: true, uiOrder: 1, family: 'outpost', tier: 1, block: 20, flatVp: 0, pctVp: 0.15, czName: 'Základní polní tábor' },
	regular_field_outpost: { isCamp: true, uiOrder: 2, family: 'outpost', tier: 2, isClassicDefault: true, block: 40, flatVp: 0, pctVp: 0.30, czName: 'Polní tábor' },
	advanced_field_outpost: { isCamp: true, uiOrder: 3, family: 'outpost', tier: 3, block: 60, flatVp: 0, pctVp: 1.00, czName: 'Rozvinutý polní tábor' },
	guild_fieldcamp_small: { isCamp: true, uiOrder: 1, family: 'outpost', tier: 1, block: 26, flatVp: 0, pctVp: 0.15, czName: 'Základní polní tábor' },
	guild_fieldcamp: { isCamp: true, uiOrder: 2, family: 'outpost', tier: 2, isClassicDefault: true, block: 52, flatVp: 0, pctVp: 0.30, czName: 'Polní tábor' },
	guild_fieldcamp_fortified: { isCamp: true, uiOrder: 3, family: 'outpost', tier: 3, block: 80, flatVp: 0, pctVp: 1.00, czName: 'Rozvinutý polní tábor' },
	barracks_improvised: { isCamp: true, uiOrder: 4, family: 'barracks', tier: 1, block: 20, flatVp: 0, pctVp: 0, czName: 'Základní cechovní kasárna' },
	barracks: { isCamp: true, uiOrder: 5, family: 'barracks', tier: 2, block: 40, flatVp: 0, pctVp: 0, czName: 'Cechovní kasárna' },
	barracks_reinforced: { isCamp: true, uiOrder: 6, family: 'barracks', tier: 3, block: 60, flatVp: 0, pctVp: 0, czName: 'Pokročilá cechovní kasárna' },
	watchtower: { isCamp: false, uiOrder: 7, family: 'defense', block: 8, flatVp: 0, pctVp: 0, czName: 'Strážní věž' },
	decoys: { isCamp: false, uiOrder: 8, family: 'defense', block: 0, flatVp: 0, pctVp: 0, czName: 'Návnady' },
	decoy: { isCamp: false, uiOrder: 8, family: 'defense', block: 0, flatVp: 0, pctVp: 0, czName: 'Návnady' },
	traps: { isCamp: false, uiOrder: 9, family: 'defense', block: 0, flatVp: 0, pctVp: 0, czName: 'Pasti' },
	trap: { isCamp: false, uiOrder: 9, family: 'defense', block: 0, flatVp: 0, pctVp: 0, czName: 'Pasti' },
	guild_command_post_improvised: { isCamp: true, uiOrder: 10, family: 'command_post', tier: 1, block: 20, flatVp: 25, pctVp: 0, czName: 'Základní polní základna' },
	guild_command_post_forward: { isCamp: true, uiOrder: 11, family: 'command_post', tier: 2, block: 40, flatVp: 50, pctVp: 0, czName: 'Polní základna' },
	guild_command_post_fortified: { isCamp: true, uiOrder: 12, family: 'command_post', tier: 3, block: 60, flatVp: 100, pctVp: 0, czName: 'Pokročilá polní základna' },
	basic_guild_fortress: { isCamp: false, isFortress: true, uiOrder: 21, block: 26, flatVp: 100, pctVp: 0, hqPct: 0.30, czName: 'Základní cechovní pevnost' },
	regular_guild_fortress: { isCamp: false, isFortress: true, uiOrder: 22, block: 52, flatVp: 300, pctVp: 0, hqPct: 0.60, czName: 'Cechovní pevnost' },
	advanced_guild_fortress: { isCamp: false, isFortress: true, uiOrder: 23, block: 80, flatVp: 500, pctVp: 0, hqPct: 1.00, czName: 'Pokročilá cechovní pevnost' }
};

PmCb.stripLeagueSuffix = function (buildingId) {
	return String(buildingId || '').trim().replace(/_(diamond|platinum|gold|silver|copper)$/i, '');
};

PmCb.getBuildingSpec = function (buildingId) {
	const rawId = String(buildingId || '').trim();
	const baseId = PmCb.stripLeagueSuffix(rawId);
	const base = PmCb.STATIC_GBG_BUILDINGS[rawId] || PmCb.STATIC_GBG_BUILDINGS[baseId] || null;
	const spec = base
		? Object.assign({ id: rawId }, base)
		: { id: rawId, isCamp: false, isFortress: false, uiOrder: 8.5, family: 'other', tier: 0, block: 0, flatVp: 0, pctVp: 0, hqPct: 0, czName: rawId };

	try {
		const metaMap = globalThis.GBGBuildings && globalThis.GBGBuildings.BuildingData;
		const meta = metaMap && metaMap[rawId];
		if (meta && typeof meta === 'object') {
			if (typeof meta.name === 'string' && meta.name.trim()) spec.czName = meta.name.trim();
			if (spec.uiOrder === 8.5) {
				if (/návnad|decoy/i.test(spec.czName) || /decoy/i.test(baseId)) spec.uiOrder = 8;
				else if (/past|trap/i.test(spec.czName) || /trap/i.test(baseId)) spec.uiOrder = 9;
			}
			const desc = String(meta.description || '');
			if (desc) {
				const mPct = desc.match(/\+(\d+)\s*%\s*(?:více\s+bodů\s+vítězství|bodů\s+vítězství|more\s+victory\s+points|victory\s+points)/i);
				if (mPct) {
					const parsedPct = Number(mPct[1]) / 100;
					if (Number.isFinite(parsedPct) && parsedPct >= 0) {
						if (spec.isFortress) spec.hqPct = parsedPct;
						else spec.pctVp = parsedPct;
					}
				}
				const mFlat = desc.match(/(?:generuje|generates)\s+\+?(\d+)\s+(?:vítězných\s+bodů|bodů\s+vítězství|victory\s+points)(?!\s*%)/i);
				if (mFlat) {
					const parsedFlat = Number(mFlat[1]);
					if (Number.isFinite(parsedFlat) && parsedFlat >= 0) spec.flatVp = parsedFlat;
				}
			}
		}
		const fhBlock = globalThis.GBGBuildings && globalThis.GBGBuildings.block;
		if (fhBlock && typeof fhBlock[rawId] === 'number' && fhBlock[rawId] > 0) {
			spec.block = fhBlock[rawId];
		}
	} catch (_) {}
	return spec;
};

PmCb.syncTreasuryFromHammer = function () {
	try {
		const fhTr = globalThis.GBGBuildings && globalThis.GBGBuildings.treasury;
		if (fhTr && typeof fhTr === 'object' && Object.keys(fhTr).length > 0) {
			if (!PmCb.state.clanTreasury || Object.keys(PmCb.state.clanTreasury).length === 0) {
				PmCb.state.clanTreasury = Object.assign({}, fhTr);
				PmCb.state.clanTreasuryAt = Date.now();
			}
		}
	} catch (_) {}
};

PmCb.ingestClanTreasuryDto = function (rd, methodName) {
	if (!rd || typeof rd !== 'object') return;
	const mth = String(methodName || '').toLowerCase();
	if (mth.indexOf('treasurybag') >= 0 && rd.type && rd.type.value && rd.type.value !== 'ClanMain') {
		return;
	}
	let resMap = null;
	if (rd.resources && typeof rd.resources === 'object') {
		resMap = (rd.resources.resources && typeof rd.resources.resources === 'object')
			? rd.resources.resources
			: rd.resources;
	}
	if (!resMap || typeof resMap !== 'object') return;
	const clean = {};
	let count = 0;
	for (const [k, v] of Object.entries(resMap)) {
		const num = Number(v);
		if (k && Number.isFinite(num) && num >= 0) {
			clean[k] = num;
			count += 1;
		}
	}
	if (count > 0) {
		PmCb.state.clanTreasury = clean;
		PmCb.state.clanTreasuryAt = Date.now();
		if (PmCb.state.activeBuildTargetId !== null && PmCb.state.activeBuildTargetId !== undefined) {
			if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
	}
};

PmCb.updateHqVpPctFromProvinces = function () {
	const ownId = PmCb.state.ownParticipantId;
	if (ownId === null || ownId === undefined || !PmCb.state.provinces) return;

	for (const prov of Object.values(PmCb.state.provinces)) {
		if (!prov || prov.ownerId !== ownId) continue;
		if (prov.isSpawnSpot && Array.isArray(prov.placedBuildings) && prov.placedBuildings.length > 0) {
			let hqSum = 0;
			for (const b of prov.placedBuildings) {
				const bid = (typeof b === 'string') ? b : (b && (b.id || b.buildingId));
				const sp = PmCb.getBuildingSpec(bid);
				if (sp.isFortress && sp.hqPct > 0) hqSum += sp.hqPct;
			}
			PmCb.state.ownHqVpPct = Math.round(hqSum * 100) / 100;
			return;
		}
	}

	for (const prov of Object.values(PmCb.state.provinces)) {
		if (!prov || prov.ownerId !== ownId || prov.isSpawnSpot) continue;
		const baseVp = Number(prov.victoryPoints) || 0;
		const bonusVp = Number(prov.victoryPointsBonus) || 0;
		if (prov._slotsSrc === 'server' && Number(prov.usedBuildingSlots) === 0 && baseVp >= 20) {
			const ratio = Math.round((bonusVp / baseVp) * 100) / 100;
			if (Number.isFinite(ratio) && ratio >= 0 && ratio <= 2.5) {
				PmCb.state.ownHqVpPct = ratio;
				return;
			}
		}
	}
};

PmCb.getEffectiveHqVpPct = function () {
	PmCb.updateHqVpPctFromProvinces();
	const v = Number(PmCb.state.ownHqVpPct);
	return (Number.isFinite(v) && v >= 0) ? v : 0;
};

PmCb.ingestSectorBuildingsCatalog = function (pid, rd) {
	if (pid === null || pid === undefined || !rd || typeof rd !== 'object') return;
	if (!Array.isArray(rd.availableBuildings)) return;
	PmCb.syncTreasuryFromHammer();
	if (!PmCb.state.sectorCatalogs) PmCb.state.sectorCatalogs = {};

	const rawAvail = rd.availableBuildings.map((item, idx) => {
		const bid = String(item?.buildingId || item?.id || '');
		const rawCosts = (item?.costs && typeof item.costs.resources === 'object')
			? item.costs.resources
			: ((typeof item?.costs === 'object' && item.costs) ? item.costs : {});
		const costs = {};
		for (const [gk, gv] of Object.entries(rawCosts || {})) {
			const num = Number(gv);
			if (gk && Number.isFinite(num) && num > 0) costs[gk] = num;
		}
		const spec = PmCb.getBuildingSpec(bid);
		return {
			rawIdx: idx,
			buildingId: bid,
			costs,
			spec
		};
	});

	// FoE posila availableBuildings v obracenem / katalogovem poradi, kdezto okno Provincni budovy ma pevne vizualni poradi 1..12
	rawAvail.sort((a, b) => ((a.spec.uiOrder || 99) - (b.spec.uiOrder || 99)) || (b.rawIdx - a.rawIdx));
	const avail = rawAvail.map((entry, idx) => ({
		row: idx + 1,
		buildingId: entry.buildingId,
		costs: entry.costs,
		spec: entry.spec
	}));

	const placed = Array.isArray(rd.placedBuildings)
		? rd.placedBuildings.map((b) => String((typeof b === 'string') ? b : (b?.id || b?.buildingId || '')).trim()).filter(Boolean)
		: [];

	const prov = PmCb.state.provinces && PmCb.state.provinces[pid];
	if (prov && prov.isSpawnSpot && prov.ownerId === PmCb.state.ownParticipantId) {
		let hqSum = 0;
		for (const bid of placed) {
			const sp = PmCb.getBuildingSpec(bid);
			if (sp.isFortress && sp.hqPct > 0) hqSum += sp.hqPct;
		}
		PmCb.state.ownHqVpPct = Math.round(hqSum * 100) / 100;
	} else if (prov && prov.ownerId === PmCb.state.ownParticipantId && placed.length === 0 && (Number(prov.victoryPoints) || 0) >= 20) {
		const ratio = Math.round(((Number(prov.victoryPointsBonus) || 0) / Number(prov.victoryPoints)) * 100) / 100;
		if (Number.isFinite(ratio) && ratio >= 0 && ratio <= 2.5) {
			PmCb.state.ownHqVpPct = ratio;
		}
	}

	PmCb.state.sectorCatalogs[pid] = {
		pid: Number(pid),
		at: Date.now(),
		totalRows: avail.length,
		freeSlots: Number(rd.freeSlots) || 0,
		placedIds: placed,
		available: avail
	};

	if (typeof PmCb.syncLocalDispecer === 'function') {
		PmCb.syncLocalDispecer(true);
	}
};

PmCb.onCampBuildingPlaced = function (pid, placedBuildingId, rd) {
	const cat = PmCb.state.sectorCatalogs && PmCb.state.sectorCatalogs[pid];
	let bid = String(placedBuildingId || '').trim();
	if (!bid && rd && typeof rd === 'object') {
		bid = String(rd.buildingId || rd.id || '').trim();
	}
	if (cat) {
		if (bid) {
			cat.placedIds.push(bid);
			const entry = cat.available.find((x) => x.buildingId === bid);
			if (entry && PmCb.state.clanTreasury && typeof PmCb.state.clanTreasury === 'object') {
				for (const [gk, cost] of Object.entries(entry.costs)) {
					if (typeof PmCb.state.clanTreasury[gk] === 'number') {
						PmCb.state.clanTreasury[gk] = Math.max(0, PmCb.state.clanTreasury[gk] - cost);
					}
				}
			}
		}
		if (typeof cat.freeSlots === 'number' && cat.freeSlots > 0) {
			cat.freeSlots -= 1;
		}
		cat.at = Date.now();
	}
};

PmCb.checkComboTreasuryOk = function (entries, treasury, minFloor) {
	const rem = Object.assign({}, treasury);
	let maxRel = 0;
	let sumRel = 0;
	for (const ent of entries) {
		for (const [gk, cost] of Object.entries(ent.costs || {})) {
			if (!(cost > 0)) continue;
			const curStock = Number(rem[gk]);
			if (!Number.isFinite(curStock) || curStock < minFloor || curStock < cost) {
				return { ok: false, lowGood: gk, stock: Number.isFinite(curStock) ? curStock : 0 };
			}
			const rel = cost / Math.max(1, Number(treasury[gk]) || curStock);
			if (rel > maxRel) maxRel = rel;
			sumRel += rel;
			rem[gk] = curStock - cost;
		}
	}
	return { ok: true, maxRel, sumRel };
};

PmCb.computeCampPlanForProvince = function (pid) {
	PmCb.syncTreasuryFromHammer();
	const mode = PmCb.normalizeCampBuildMode(PmCb.settings?.campBuildMode);
	const minFloor = PmCb.getMinTreasuryThreshold();
	const maxCap = PmCb.getMaxCampSlots(mode);
	const prov = PmCb.state.provinces && PmCb.state.provinces[pid];
	const cat = PmCb.state.sectorCatalogs && PmCb.state.sectorCatalogs[pid];
	const treasury = PmCb.state.clanTreasury || {};
	const hasTreasury = Object.keys(treasury).length > 0;

	if (!cat || (Date.now() - (cat.at || 0)) > 180000 || !Array.isArray(cat.available) || cat.available.length === 0) {
		return {
			pid: Number(pid),
			mode,
			ready: false,
			hasTreasury,
			totalRows: 12,
			rows: [],
			rowNames: [],
			blockedTreasury: false,
			hqPct: PmCb.getEffectiveHqVpPct(),
			predictedVpPerHour: null,
			reason: 'Čekám na seznam budov a pokladnu ze serveru...'
		};
	}

	if (!hasTreasury) {
		return {
			pid: Number(pid),
			mode,
			ready: false,
			hasTreasury: false,
			totalRows: cat.totalRows || 12,
			rows: [],
			rowNames: [],
			blockedTreasury: false,
			hqPct: PmCb.getEffectiveHqVpPct(),
			predictedVpPerHour: null,
			reason: 'Čekám na stav cechovní pokladny...'
		};
	}

	const totalSlots = Math.max(
		Number(prov?.totalBuildingSlots) || 0,
		cat.placedIds.length + (typeof cat.freeSlots === 'number' ? cat.freeSlots : 0)
	);
	const usedSlots = Math.max(cat.placedIds.length, (prov?._slotsSrc === 'server' ? (Number(prov.usedBuildingSlots) || 0) : 0));
	const wantTotal = Math.min(maxCap, totalSlots);
	const slotsToFill = Math.max(0, wantTotal - usedSlots);
	const hqPct = PmCb.getEffectiveHqVpPct();
	const baseVp = Number(prov?.victoryPoints) || 100;

	let existingBlock = 0;
	let existingFlat = 0;
	let existingPct = 0;
	for (const bid of cat.placedIds) {
		const sp = PmCb.getBuildingSpec(bid);
		existingBlock += Number(sp.block) || 0;
		existingFlat += Number(sp.flatVp) || 0;
		existingPct += Number(sp.pctVp) || 0;
	}

	if (slotsToFill <= 0) {
		const curVp = Math.round((baseVp + existingFlat) * (1 + hqPct + existingPct));
		return {
			pid: Number(pid),
			mode,
			ready: true,
			hasTreasury: true,
			totalRows: cat.totalRows || 12,
			rows: [],
			rowNames: [],
			blockedTreasury: false,
			hqPct,
			predictedVpPerHour: curVp,
			reason: `Sloty oblehů již obsazeny (${usedSlots}/${wantTotal})`
		};
	}

	// 1) Klasicky rezim: az 2x Polni tabor (-40 %) se striktni kontrolou >= 80 000 v pokladne
	if (mode === 'classic') {
		const classicEntry = cat.available.find((x) => x.spec.isClassicDefault) ||
			cat.available.find((x) => x.row === 2 && x.spec.isCamp) ||
			cat.available.find((x) => x.spec.isCamp);
		if (!classicEntry) {
			return {
				pid: Number(pid), mode, ready: true, hasTreasury: true,
				totalRows: cat.totalRows || 12, rows: [], rowNames: [], blockedTreasury: true,
				hqPct, predictedVpPerHour: null, reason: 'Polní tábor v seznamu nenalezen'
			};
		}
		const chosen = [];
		for (let k = slotsToFill; k >= 1; k--) {
			const testArr = Array(k).fill(classicEntry);
			if (PmCb.checkComboTreasuryOk(testArr, treasury, minFloor).ok) {
				for (let i = 0; i < k; i++) chosen.push(classicEntry);
				break;
			}
		}
		if (chosen.length === 0) {
			const failChk = PmCb.checkComboTreasuryOk([classicEntry], treasury, minFloor);
			return {
				pid: Number(pid), mode, ready: true, hasTreasury: true,
				totalRows: cat.totalRows || 12, rows: [], rowNames: [], blockedTreasury: true,
				hqPct, predictedVpPerHour: null,
				reason: `Pokladna < ${minFloor} surek u Polního tábora (${failChk.stock || 0} ks) — nestavím`
			};
		}
		const addFlat = chosen.reduce((s, e) => s + (e.spec.flatVp || 0), 0);
		const addPct = chosen.reduce((s, e) => s + (e.spec.pctVp || 0), 0);
		const predVp = Math.round((baseVp + existingFlat + addFlat) * (1 + hqPct + existingPct + addPct));
		return {
			pid: Number(pid), mode, ready: true, hasTreasury: true,
			totalRows: cat.totalRows || 12,
			rows: chosen.map((e) => e.row),
			rowNames: chosen.map((e) => e.spec.czName),
			blockedTreasury: false,
			hqPct,
			predictedVpPerHour: predVp,
			reason: `${chosen.length}× ${classicEntry.spec.czName} (${predVp} VB/h)`
		};
	}

	// Pomocny generator multikombinaci velikosti 1..slotsToFill
	const campPool = (mode === 'vp')
		? cat.available.filter((x) => x.spec.isCamp && (x.spec.flatVp > 0 || x.spec.pctVp > 0))
		: cat.available.filter((x) => x.spec.isCamp);

	if (mode === 'goods' && existingBlock >= 80) {
		const curVp = Math.round((baseVp + existingFlat) * (1 + hqPct + existingPct));
		return {
			pid: Number(pid), mode, ready: true, hasTreasury: true,
			totalRows: cat.totalRows || 12, rows: [], rowNames: [], blockedTreasury: false,
			hqPct, predictedVpPerHour: curVp,
			reason: `Sektor již má ${existingBlock}% sražení oslabení — šetřím surky`
		};
	}

	const validCombos = [];
	const buildMultisets = (startIdx, maxLen, acc) => {
		if (acc.length > 0) {
			const chk = PmCb.checkComboTreasuryOk(acc, treasury, minFloor);
			if (chk.ok) {
				let sumFlat = existingFlat;
				let sumPct = existingPct;
				let sumBlock = existingBlock;
				for (const e of acc) {
					sumFlat += e.spec.flatVp || 0;
					sumPct += e.spec.pctVp || 0;
					sumBlock += e.spec.block || 0;
				}
				const totalVp = (baseVp + sumFlat) * (1 + hqPct + sumPct);
				const effBlock = Math.min(80, sumBlock);
				validCombos.push({
					entries: acc.slice().sort((a, b) => a.row - b.row),
					totalVp,
					effBlock,
					maxRel: chk.maxRel,
					sumRel: chk.sumRel
				});
			}
		}
		if (acc.length >= maxLen) return;
		for (let i = startIdx; i < campPool.length; i++) {
			acc.push(campPool[i]);
			buildMultisets(i, maxLen, acc);
			acc.pop();
		}
	};
	buildMultisets(0, slotsToFill, []);

	if (validCombos.length === 0) {
		return {
			pid: Number(pid), mode, ready: true, hasTreasury: true,
			totalRows: cat.totalRows || 12, rows: [], rowNames: [], blockedTreasury: true,
			hqPct, predictedVpPerHour: null,
			reason: `Pokladna < ${minFloor} surek u všech vhodných oblehů — nestavím`
		};
	}

	if (mode === 'vp') {
		validCombos.sort((a, b) => {
			if (Math.abs(b.totalVp - a.totalVp) > 0.01) return b.totalVp - a.totalVp;
			if (b.effBlock !== a.effBlock) return b.effBlock - a.effBlock;
			if (Math.abs(a.maxRel - b.maxRel) > 1e-9) return a.maxRel - b.maxRel;
			return a.entries.length - b.entries.length;
		});
	} else {
		// mode === 'goods': nejvyssi dosazitelny block do 80 %, pri nem minimalni % zasah do pokladny
		validCombos.sort((a, b) => {
			if (b.effBlock !== a.effBlock) return b.effBlock - a.effBlock;
			if (Math.abs(a.maxRel - b.maxRel) > 1e-9) return a.maxRel - b.maxRel;
			if (Math.abs(a.sumRel - b.sumRel) > 1e-9) return a.sumRel - b.sumRel;
			return b.totalVp - a.totalVp;
		});
	}

	const best = validCombos[0];
	const predVpRound = Math.round(best.totalVp);
	const namesSummary = best.entries.map((e) => e.spec.czName).join(' + ');
	const reason = (mode === 'vp')
		? `Max body (${predVpRound} VB/h, základ ${baseVp}, HQ +${Math.round(hqPct * 100)}%): ${namesSummary}`
		: `Šetřím surky (-${best.effBlock}%, max ${(best.maxRel * 100).toFixed(2)}% pokl.): ${namesSummary}`;

	return {
		pid: Number(pid),
		mode,
		ready: true,
		hasTreasury: true,
		totalRows: cat.totalRows || 12,
		rows: best.entries.map((e) => e.row),
		rowNames: best.entries.map((e) => e.spec.czName),
		blockedTreasury: false,
		hqPct,
		predictedVpPerHour: predVpRound,
		reason
	};
};
