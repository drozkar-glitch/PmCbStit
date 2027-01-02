/*
 * PM CB Štít — Autopilot pro Cechovní bitvy (Forge Hammer)
 * © 2026 Created by Pavel Mareš
 */
(function () {
	if (globalThis.__PM_CB_STIT_LOADED__) return;
	globalThis.__PM_CB_STIT_LOADED__ = true;


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.VERSION = '1.4.5';
PmCb.COPYRIGHT = '© 2026 Created by Pavel Mareš';
PmCb.STORAGE_KEY = 'PmCbStit.Settings.v1';
PmCb.CALIB_KEY = 'PmCbStit.Calibration.v1';
PmCb.FIGHT_STATS_KEY = 'PmCbStit.FightStats.v1';
PmCb.TAB_ID = PmCb.TAB_ID || (Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36));

PmCb.WORLD_LETTERS = {
	1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 8: 'H',
	9: 'J', 10: 'K', 11: 'L', 12: 'M', 13: 'N', 14: 'O', 15: 'P'
};

PmCb.CZ_WORLD_NAMES = {
	A: 'Arvahall', B: 'Brisgard', C: 'Cirgard', D: 'Dinegu',
	E: 'East-Nagach', F: 'Fel Dranghyr', G: 'Greifental', H: 'Houndsmoor'
};

PmCb.SCRIPT_BOOT_MS = Date.now();

PmCb.detectWorldInfo = function () {
	const host = String((window.location && window.location.hostname) || '').toLowerCase();
	const m = host.match(/^([a-z]+)(\d+)\./);
	if (!m) {
		return { code: 'unknown', label: 'Svět ?', letter: '?', isWorldH: false };
	}
	const region = m[1];
	const num = Number(m[2]) || 0;
	const letter = PmCb.WORLD_LETTERS[num] || String(num);
	const isWorldH = (region === 'cz' && num === 8);
	const label = (region === 'cz') ? `Svět ${letter}` : `${region.toUpperCase()}${num} (${letter})`;
	return { code: `${region}${num}`, label, letter, isWorldH };
};

PmCb.worldInfo = PmCb.detectWorldInfo();

PmCb.getWorldDefaults = function () {
	const isH = PmCb.worldInfo.isWorldH;
	return {
		maxPenalty: 20,
		maxAttrition: isH ? 110 : 40,
		stopMargin: 0,
		holdStopMargin: 5,
		holdSeasonEndSec: 0,
		holdPreviewMapId: 'volcano_archipelago',
		holdSectorsByMap: {
			volcano_archipelago: [],
			waterfall_archipelago: []
		},
		allyRoundKey: '',
		allyGuildIds: [],
		ignoreLimits: false,
		fightUnmarked: true,
		guardCenterRings: false,
		autoMarkTarget20: false,
		autoAnnounceCbChat: false,
		autoBuildCamps: false,
		campBuildMode: 'classic',
		campMinTreasury: 80000,
		maxConsecutiveLosses: 3,
		respectIgnore: true,
		soundEnabled: true,
		panelHidden: true,
		panelMinimized: false,
		panelPos: { top: 68, left: 16 }
	};
};

PmCb.DEFAULT_SETTINGS = PmCb.getWorldDefaults();

PmCb.sanitizeHeldMapList = function (arr) {
	if (!Array.isArray(arr)) return [];
	const seen = {};
	const out = [];
	for (const raw of arr) {
		const id = Number(raw);
		if (Number.isInteger(id) && id >= 0 && id <= 80 && !seen[id]) {
			seen[id] = true;
			out.push(id);
		}
	}
	return out;
};

PmCb.sanitizeAllyGuildIds = function (arr) {
	if (!Array.isArray(arr)) return [];
	const seen = {};
	const out = [];
	for (const raw of arr) {
		const id = Number(raw);
		if (Number.isInteger(id) && id > 0 && !seen[id]) {
			seen[id] = true;
			out.push(id);
		}
	}
	return out;
};

PmCb.loadSettings = function () {
	const defs = PmCb.getWorldDefaults();
	try {
		const raw = localStorage.getItem(PmCb.STORAGE_KEY);
		const parsed = raw ? JSON.parse(raw) : {};
		const merged = Object.assign({}, defs, parsed || {});
		merged.maxPenalty = Number.isFinite(Number(merged.maxPenalty)) ? Math.max(0, Math.min(100, Number(merged.maxPenalty))) : defs.maxPenalty;
		merged.maxAttrition = Number.isFinite(Number(merged.maxAttrition)) ? Math.max(1, Math.min(5000, Number(merged.maxAttrition))) : defs.maxAttrition;
		merged.stopMargin = Number.isFinite(Number(merged.stopMargin)) ? Math.max(0, Math.min(100, Number(merged.stopMargin))) : 0;
		merged.holdStopMargin = Number.isFinite(Number(merged.holdStopMargin))
			? Math.max(1, Math.min(100, Math.round(Number(merged.holdStopMargin))))
			: 5;
		merged.holdSeasonEndSec = Number.isFinite(Number(merged.holdSeasonEndSec))
			? Math.max(0, Math.round(Number(merged.holdSeasonEndSec)))
			: 0;
		merged.holdPreviewMapId = (merged.holdPreviewMapId === 'waterfall_archipelago')
			? 'waterfall_archipelago'
			: 'volcano_archipelago';
		const rawHoldMap = (parsed && parsed.holdSectorsByMap && typeof parsed.holdSectorsByMap === 'object')
			? parsed.holdSectorsByMap
			: {};
		merged.holdSectorsByMap = {
			volcano_archipelago: PmCb.sanitizeHeldMapList(rawHoldMap.volcano_archipelago),
			waterfall_archipelago: PmCb.sanitizeHeldMapList(rawHoldMap.waterfall_archipelago)
		};
		merged.allyRoundKey = (typeof merged.allyRoundKey === 'string') ? merged.allyRoundKey.trim() : '';
		merged.allyGuildIds = PmCb.sanitizeAllyGuildIds(parsed && parsed.allyGuildIds);
		merged.ignoreLimits = Boolean(merged.ignoreLimits);
		merged.guardCenterRings = Boolean(merged.guardCenterRings);
		merged.autoMarkTarget20 = Boolean(merged.autoMarkTarget20);
		merged.autoAnnounceCbChat = Boolean(merged.autoAnnounceCbChat);
		merged.autoBuildCamps = Boolean(merged.autoBuildCamps);
		const rawCMode = String(merged.campBuildMode || 'classic').trim().toLowerCase();
		merged.campBuildMode = (rawCMode === 'vp' || rawCMode === 'goods') ? rawCMode : 'classic';
		merged.campMinTreasury = Number.isFinite(Number(merged.campMinTreasury))
			? Math.max(0, Math.min(10000000, Math.round(Number(merged.campMinTreasury))))
			: 80000;
		merged.fightUnmarked = ('fightUnmarked' in (parsed || {})) ? Boolean(parsed.fightUnmarked) : true;
		merged.respectIgnore = ('respectIgnore' in (parsed || {})) ? Boolean(parsed.respectIgnore) : true;
		merged.panelHidden = ('panelHidden' in (parsed || {})) ? Boolean(parsed.panelHidden) : true;
		merged.maxConsecutiveLosses = Number.isFinite(Number(merged.maxConsecutiveLosses))
			? Math.max(1, Math.min(15, Math.round(Number(merged.maxConsecutiveLosses))))
			: 3;
		if (!merged.panelPos || typeof merged.panelPos.top !== 'number' || typeof merged.panelPos.left !== 'number') {
			merged.panelPos = { top: 68, left: 16 };
		}
		return merged;
	} catch (_) {
		return Object.assign({}, defs);
	}
};

PmCb.settings = PmCb.loadSettings();

PmCb.saveSettings = function () {
	try {
		localStorage.setItem(PmCb.STORAGE_KEY, JSON.stringify(PmCb.settings));
	} catch (_) {}
};

PmCb.getEffectiveHoldMapId = function (explicitMapId) {
	if (explicitMapId === 'volcano_archipelago' || explicitMapId === 'waterfall_archipelago') return explicitMapId;
	const liveMap = PmCb.state && PmCb.state.mapId;
	if (liveMap === 'volcano_archipelago' || liveMap === 'waterfall_archipelago') return liveMap;
	return (PmCb.settings && PmCb.settings.holdPreviewMapId === 'waterfall_archipelago')
		? 'waterfall_archipelago'
		: 'volcano_archipelago';
};

PmCb.getHeldSectorIds = function (mapId) {
	const mId = PmCb.getEffectiveHoldMapId(mapId);
	if (!PmCb.settings.holdSectorsByMap || typeof PmCb.settings.holdSectorsByMap !== 'object') {
		PmCb.settings.holdSectorsByMap = { volcano_archipelago: [], waterfall_archipelago: [] };
	}
	const list = PmCb.settings.holdSectorsByMap[mId];
	return Array.isArray(list) ? list : [];
};

PmCb.isSectorHeld = function (provId, mapId) {
	const pid = Number(provId);
	if (!Number.isInteger(pid) || pid < 0) return false;
	const mId = mapId || (PmCb.state && PmCb.state.mapId);
	if (mId !== 'volcano_archipelago' && mId !== 'waterfall_archipelago') return false;
	return PmCb.getHeldSectorIds(mId).indexOf(pid) >= 0;
};

PmCb.stampCurrentSeasonForHeldSectors = function () {
	const nowSec = (typeof PmCb.getGameNowSec === 'function') ? PmCb.getGameNowSec() : Math.floor(Date.now() / 1000);
	const srvEnd = Number(PmCb.state && PmCb.state.serverSeasonEndSec) || 0;
	const calEnd = (typeof PmCb.getCalendarSeasonEndSec === 'function') ? (Number(PmCb.getCalendarSeasonEndSec(nowSec)) || 0) : 0;
	const activeEnd = (srvEnd > nowSec) ? srvEnd : ((calEnd > nowSec) ? calEnd : 0);
	if (activeEnd > nowSec) {
		PmCb.settings.holdSeasonEndSec = activeEnd;
	} else if ((Number(PmCb.settings.holdSeasonEndSec) || 0) <= nowSec) {
		// Nastaveno mezi koly CB (napr. Po–Ct pred 8:00): adoptuje se pri startu noveho CB.
		PmCb.settings.holdSeasonEndSec = 0;
	}
};

PmCb.syncHeldSectorsSeasonBoundary = function (exactEndSec) {
	const endSec = Number(exactEndSec) || 0;
	if (endSec <= 0 || !PmCb.settings) return;
	const prevEnd = Number(PmCb.settings.holdSeasonEndSec) || 0;
	if (prevEnd <= 0) {
		PmCb.settings.holdSeasonEndSec = endSec;
		PmCb.saveSettings();
		return;
	}
	if (endSec > (prevEnd + 43200)) {
		PmCb.settings.holdSectorsByMap = {
			volcano_archipelago: [],
			waterfall_archipelago: []
		};
		PmCb.settings.allyGuildIds = [];
		PmCb.settings.allyRoundKey = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
		PmCb.settings.holdSeasonEndSec = endSec;
		PmCb.saveSettings();
		if (typeof PmCb.clearAutoMarkRoundState === 'function') {
			PmCb.clearAutoMarkRoundState();
		}
		if (typeof PmCb.clearCbChatRoundState === 'function') {
			PmCb.clearCbChatRoundState();
		}
	}
};

PmCb.addHeldSector = function (provId, mapId) {
	const pid = Number(provId);
	if (!Number.isInteger(pid) || pid < 0) return false;
	const mId = PmCb.getEffectiveHoldMapId(mapId);
	const list = PmCb.getHeldSectorIds(mId).slice();
	if (list.indexOf(pid) >= 0) return false;
	list.push(pid);
	PmCb.settings.holdSectorsByMap[mId] = PmCb.sanitizeHeldMapList(list);
	PmCb.stampCurrentSeasonForHeldSectors();
	PmCb.saveSettings();
	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return true;
};

PmCb.removeHeldSector = function (provId, mapId) {
	const pid = Number(provId);
	const mId = PmCb.getEffectiveHoldMapId(mapId);
	const list = PmCb.getHeldSectorIds(mId);
	if (list.indexOf(pid) < 0) return false;
	PmCb.settings.holdSectorsByMap[mId] = list.filter((x) => x !== pid);
	PmCb.saveSettings();
	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return true;
};

PmCb.toggleHeldSector = function (provId, mapId) {
	const mId = PmCb.getEffectiveHoldMapId(mapId);
	if (PmCb.isSectorHeld(provId, mId)) return PmCb.removeHeldSector(provId, mId);
	return PmCb.addHeldSector(provId, mId);
};

PmCb.loadCalibStore = function () {
	try {
		const raw = localStorage.getItem(PmCb.CALIB_KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		if (parsed && typeof parsed === 'object') {
			if (!parsed.maps || typeof parsed.maps !== 'object') parsed.maps = {};
			if (!parsed.sectorOffsets || typeof parsed.sectorOffsets !== 'object') parsed.sectorOffsets = {};
			return parsed;
		}
	} catch (_) {}
	return { maps: {}, sectorOffsets: {} };
};

PmCb.calibStore = PmCb.loadCalibStore();

PmCb.saveCalibStore = function () {
	try {
		localStorage.setItem(PmCb.CALIB_KEY, JSON.stringify(PmCb.calibStore));
	} catch (_) {}
};

PmCb.exportCalibJson = function () {
	return JSON.stringify({
		pmCbCalibV1: true,
		sourceWorld: PmCb.worldInfo.code,
		maps: PmCb.calibStore.maps || {},
		sectorOffsets: PmCb.calibStore.sectorOffsets || {}
	});
};

PmCb.importCalibJson = function (rawText) {
	try {
		const txt = String(rawText || '').trim();
		if (!txt) return { ok: false, error: 'Prázdná schránka nebo vstup.' };
		const parsed = JSON.parse(txt);
		if (!parsed || typeof parsed !== 'object' || !parsed.maps || typeof parsed.maps !== 'object') {
			return { ok: false, error: 'Neplatný formát kalibrace.' };
		}
		let count = 0;
		for (const [mId, cal] of Object.entries(parsed.maps)) {
			const sx = Number(cal && cal.scaleX);
			const sy = Number(cal && cal.scaleY);
			const ratioOk = sx > 0.3 && sy > 0.3 && (Math.abs(sx - sy) / Math.max(sx, sy)) <= 0.16;
			const verOk = mId === 'volcano_archipelago' ? (Number(cal.calibVer) >= 3) : (Number(cal.calibVer) >= 2);
			if (cal && Number.isFinite(sx) && Number.isFinite(sy) && ratioOk && verOk) {
				PmCb.calibStore.maps[mId] = cal;
				count += 1;
			}
		}
		if (count === 0) {
			return { ok: false, error: 'Data neobsahují žádnou platnou kalibraci mapy.' };
		}
		if (parsed.sectorOffsets && typeof parsed.sectorOffsets === 'object') {
			Object.assign(PmCb.calibStore.sectorOffsets, parsed.sectorOffsets);
		}
		PmCb.saveCalibStore();
		return { ok: true, count };
	} catch (_) {
		return { ok: false, error: 'Nepodařilo se přečíst JSON kalibrace.' };
	}
};

PmCb.state = {
	armed: false,
	userPaused: true,
	userArmSeq: 0,
	foughtPidsRecent: {},
	pendingCampPids: {},
	clanTreasury: {},
	clanTreasuryAt: 0,
	ownHqVpPct: null,
	sectorCatalogs: {},
	activeMap: 'main',
	mapId: null,
	ownParticipantId: null,
	lastParticipantsRaw: [],
	cbGuilds: [],
	allyEditStamp: 0,
	provinces: {},
	signals: {},
	attrition: null,
	activeTrial: null,
	selectedTrial: null,
	activeTargetId: null,
	engagedProvinceId: null,
	manualProvinceId: null,
	pendingManualDetect: false,
	lastPreviewProvinceId: null,
	lastPreviewAt: 0,
	misclickCount: 0,
	phase: 'IDLE',
	titleCmd: 'IDLE',
	statusText: 'Čekám na vstup do Cechovních bitev',
	stopReason: '',
	openStartedAt: 0,
	openAttempts: 0,
	nextCooldownUntil: 0,
	fightEnteredAt: 0,
	lastBattleAt: 0,
	sessionFights: 0,
	sessionLosses: 0,
	sessionCampsBuilt: 0,
	seasonFights: null,
	dayStartSeasonFights: null,
	manualFightsStamp: 0,
	playerRank: null,
	ownPlayerId: null,
	statsDayKey: '',
	statsRoundKey: '',
	statsSeasonEndSec: 0,
	consecutiveLosses: 0,
	currentCameraStop: null,
	lastMouseScreen: { x: 960, y: 540 },
	testOverride: null,
	calibWizard: {
		active: false,
		step: 0,
		mapId: null,
		p1Id: null,
		p2Id: null,
		p3Id: null,
		pt1: null,
		pt2: null,
		pt3: null
	}
};

PmCb.getTodayDayKey = function () {
	try {
		const nowSec = (typeof PmCb.getAccurateNowSec === 'function')
			? PmCb.getAccurateNowSec()
			: ((typeof PmCb.getGameNowSec === 'function') ? PmCb.getGameNowSec() : (Date.now() / 1000));
		if (typeof PmCb.getPragueTimeParts === 'function') {
			const p = PmCb.getPragueTimeParts(nowSec);
			return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
		}
		if (!PmCb._dayKeyFmt) {
			PmCb._dayKeyFmt = new Intl.DateTimeFormat('en-CA', {
				timeZone: 'Europe/Prague',
				year: 'numeric',
				month: '2-digit',
				day: '2-digit'
			});
		}
		const s = PmCb._dayKeyFmt.format(new Date(nowSec * 1000));
		if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
	} catch (_) {}
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

PmCb.dayKeyDiffDays = function (olderKey, newerKey) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(String(olderKey || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(newerKey || ''))) {
		return 999;
	}
	const [y1, m1, d1] = String(olderKey).split('-').map(Number);
	const [y2, m2, d2] = String(newerKey).split('-').map(Number);
	return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

PmCb.getCurrentRoundKey = function () {
	try {
		const nowSec = (typeof PmCb.getAccurateNowSec === 'function')
			? PmCb.getAccurateNowSec()
			: ((typeof PmCb.getGameNowSec === 'function') ? PmCb.getGameNowSec() : (Date.now() / 1000));
		let y = 2026, m = 12, d = 31, hr = 12;
		if (typeof PmCb.getPragueTimeParts === 'function') {
			const p = PmCb.getPragueTimeParts(nowSec);
			y = p.year; m = p.month; d = p.day; hr = p.hour;
		} else {
			if (!PmCb._roundPartsFmt) {
				PmCb._roundPartsFmt = new Intl.DateTimeFormat('en-CA', {
					timeZone: 'Europe/Prague',
					year: 'numeric',
					month: '2-digit',
					day: '2-digit',
					hour: '2-digit',
					hourCycle: 'h23'
				});
			}
			const parts = PmCb._roundPartsFmt.formatToParts(new Date(nowSec * 1000));
			const map = {};
			for (const pt of parts) map[pt.type] = pt.value;
			y = Number(map.year) || 2026;
			m = Number(map.month) || 12;
			d = Number(map.day) || 31;
			hr = Number(map.hour) || 0;
		}
		const curUtc = Date.UTC(y, m - 1, d);
		const anchorUtc = Date.UTC(2026, 11, 3);
		const diffDays = Math.round((curUtc - anchorUtc) / 86400000);
		const cyc = ((diffDays % 14) + 14) % 14;
		const backDays = (cyc === 0 && hr < 8) ? 14 : cyc;
		const startDt = new Date(curUtc - backDays * 86400000);
		return `${startDt.getUTCFullYear()}-${String(startDt.getUTCMonth() + 1).padStart(2, '0')}-${String(startDt.getUTCDate()).padStart(2, '0')}`;
	} catch (_) {
		return PmCb.getTodayDayKey();
	}
};

PmCb.isInCbOffSeasonBreak = function () {
	try {
		const nowSec = (typeof PmCb.getAccurateNowSec === 'function')
			? PmCb.getAccurateNowSec()
			: ((typeof PmCb.getGameNowSec === 'function') ? PmCb.getGameNowSec() : (Date.now() / 1000));
		let y = 2026, m = 12, d = 31, hr = 12;
		if (typeof PmCb.getPragueTimeParts === 'function') {
			const p = PmCb.getPragueTimeParts(nowSec);
			y = p.year; m = p.month; d = p.day; hr = p.hour;
		} else {
			if (!PmCb._roundPartsFmt) {
				PmCb._roundPartsFmt = new Intl.DateTimeFormat('en-CA', {
					timeZone: 'Europe/Prague',
					year: 'numeric',
					month: '2-digit',
					day: '2-digit',
					hour: '2-digit',
					hourCycle: 'h23'
				});
			}
			const parts = PmCb._roundPartsFmt.formatToParts(new Date(nowSec * 1000));
			const map = {};
			for (const pt of parts) map[pt.type] = pt.value;
			y = Number(map.year) || 2026;
			m = Number(map.month) || 12;
			d = Number(map.day) || 31;
			hr = Number(map.hour) || 0;
		}
		const curUtc = Date.UTC(y, m - 1, d);
		const anchorUtc = Date.UTC(2026, 11, 3);
		const diffDays = Math.round((curUtc - anchorUtc) / 86400000);
		const cyc = ((diffDays % 14) + 14) % 14;
		return (cyc === 0 && hr < 8) || (cyc === 11 && hr >= 8) || cyc >= 12;
	} catch (_) {
		return false;
	}
};

PmCb.ensureAllyRoundValid = function () {
	if (!PmCb.settings) return '';
	const curRk = PmCb.getCurrentRoundKey();
	const inBreak = PmCb.isInCbOffSeasonBreak() && (!PmCb.state || PmCb.state.activeMap !== 'gg');
	if (inBreak) {
		if ((PmCb.settings.allyGuildIds && PmCb.settings.allyGuildIds.length > 0) || PmCb.settings.allyRoundKey) {
			PmCb.settings.allyGuildIds = [];
			PmCb.settings.allyRoundKey = '';
			PmCb.saveSettings();
		}
		return curRk;
	}
	const prevRk = String(PmCb.settings.allyRoundKey || '').trim();
	if (prevRk && curRk && prevRk !== curRk) {
		PmCb.settings.allyGuildIds = [];
		PmCb.settings.allyRoundKey = curRk;
		PmCb.saveSettings();
	} else if (!prevRk && curRk && PmCb.settings.allyGuildIds && PmCb.settings.allyGuildIds.length > 0) {
		PmCb.settings.allyRoundKey = curRk;
		PmCb.saveSettings();
	}
	return curRk;
};

PmCb.rebuildCbGuildsIndex = function (rawParticipants) {
	if (Array.isArray(rawParticipants)) {
		PmCb.state.lastParticipantsRaw = rawParticipants;
	}
	PmCb.ensureAllyRoundValid();
	const parts = Array.isArray(PmCb.state.lastParticipantsRaw) ? PmCb.state.lastParticipantsRaw : [];
	const mapId = PmCb.state.mapId;
	const ownId = PmCb.state.ownParticipantId;
	const provs = PmCb.state.provinces || {};
	const out = [];

	for (let idx = 0; idx < parts.length; idx++) {
		const p = parts[idx];
		if (!p || typeof p !== 'object') continue;
		const partId = (p.participantId !== undefined && p.participantId !== null) ? Number(p.participantId) : idx;
		if (!Number.isFinite(partId)) continue;
		if (ownId !== null && ownId !== undefined && partId === Number(ownId)) continue;

		const rawClanId = Number(p.clan && p.clan.id);
		const guildId = (Number.isInteger(rawClanId) && rawClanId > 0) ? rawClanId : (1000000 + Math.max(1, Math.round(partId)));
		const name = String((p.clan && p.clan.name) || p.name || '').trim() || `Cech #${partId}`;

		let spawnProv = null;
		for (const pr of Object.values(provs)) {
			if (pr && pr.isSpawnSpot && Number(pr.ownerId) === partId) {
				spawnProv = pr;
				break;
			}
		}
		const spawnMeta = (spawnProv && typeof PmCb.getSectorMeta === 'function')
			? PmCb.getSectorMeta(mapId, spawnProv.id)
			: null;
		const rawConns = (spawnMeta && Array.isArray(spawnMeta.connections)) ? spawnMeta.connections : [];
		const neighborIds = [];
		const neighborShorts = [];
		for (const nid of rawConns) {
			const nPr = provs[nid];
			if (nPr && nPr.isSpawnSpot) continue;
			neighborIds.push(nid);
			const nMeta = (typeof PmCb.getSectorMeta === 'function') ? PmCb.getSectorMeta(mapId, nid) : null;
			neighborShorts.push(nMeta ? nMeta.short : ('S' + nid));
		}

		out.push({
			guildId,
			participantId: partId,
			name,
			spawnId: spawnProv ? spawnProv.id : null,
			spawnShort: spawnMeta ? spawnMeta.short : (spawnProv ? String(spawnProv.short || '') : ''),
			neighborIds,
			neighborShorts
		});
	}

	PmCb.state.cbGuilds = out;
	if (out.length > 0 && Array.isArray(PmCb.settings.allyGuildIds) && PmCb.settings.allyGuildIds.length > 0) {
		const validSet = {};
		for (const g of out) validSet[g.guildId] = true;
		const filtered = PmCb.settings.allyGuildIds.filter((gid) => Boolean(validSet[gid]));
		if (filtered.length !== PmCb.settings.allyGuildIds.length) {
			PmCb.settings.allyGuildIds = filtered;
			PmCb.saveSettings();
		}
	}
	return out;
};

PmCb.isAllyGuildSelected = function (guildId) {
	PmCb.ensureAllyRoundValid();
	const gid = Number(guildId);
	return Array.isArray(PmCb.settings.allyGuildIds) && PmCb.settings.allyGuildIds.indexOf(gid) >= 0;
};

PmCb.setAllyGuilds = function (guildIdsArr, roundKeyOpt, fromBridge) {
	const curRk = PmCb.ensureAllyRoundValid();
	if (roundKeyOpt && curRk && String(roundKeyOpt).trim() !== curRk) {
		return PmCb.settings.allyGuildIds || [];
	}
	let clean = PmCb.sanitizeAllyGuildIds(guildIdsArr);
	if (Array.isArray(PmCb.state.cbGuilds) && PmCb.state.cbGuilds.length > 0) {
		const validSet = {};
		for (const g of PmCb.state.cbGuilds) validSet[g.guildId] = true;
		clean = clean.filter((gid) => Boolean(validSet[gid]));
	}
	PmCb.settings.allyGuildIds = clean;
	PmCb.settings.allyRoundKey = curRk;
	PmCb.stampCurrentSeasonForHeldSectors();
	if (!fromBridge) {
		PmCb.state.allyEditStamp = Date.now();
	}
	PmCb.saveSettings();
	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (!fromBridge && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return clean;
};

PmCb.toggleAllyGuild = function (guildId) {
	PmCb.ensureAllyRoundValid();
	const gid = Number(guildId);
	if (!Number.isInteger(gid) || gid <= 0) return false;
	const cur = Array.isArray(PmCb.settings.allyGuildIds) ? PmCb.settings.allyGuildIds.slice() : [];
	const idx = cur.indexOf(gid);
	if (idx >= 0) cur.splice(idx, 1);
	else cur.push(gid);
	if (typeof PmCb.playTone === 'function') PmCb.playTone('calib');
	PmCb.setAllyGuilds(cur, '', false);
	return idx < 0;
};

PmCb.getAllyProtectedInfo = function (provId, mapId) {
	PmCb.ensureAllyRoundValid();
	const sel = PmCb.settings && PmCb.settings.allyGuildIds;
	if (!Array.isArray(sel) || sel.length === 0) return null;
	const mId = mapId || (PmCb.state && PmCb.state.mapId);
	if (mId !== 'volcano_archipelago' && mId !== 'waterfall_archipelago') return null;
	const pid = Number(provId);
	if (!Number.isInteger(pid) || pid < 0) return null;
	const guilds = (PmCb.state && Array.isArray(PmCb.state.cbGuilds)) ? PmCb.state.cbGuilds : [];
	for (const g of guilds) {
		if (sel.indexOf(g.guildId) >= 0 && Array.isArray(g.neighborIds) && g.neighborIds.indexOf(pid) >= 0) {
			return g;
		}
	}
	return null;
};

PmCb.reconcileTodayFromSeasonFights = function () {
	const st = PmCb.state;
	const today = PmCb.getTodayDayKey();
	const sf = (typeof st.seasonFights === 'number' && Number.isFinite(st.seasonFights) && st.seasonFights >= 0)
		? Math.round(st.seasonFights)
		: null;
	if (sf === null) return false;

	let changed = false;
	if (
		today === '2026-12-24' &&
		PmCb.worldInfo &&
		PmCb.worldInfo.letter === 'H' &&
		st.dayStartSeasonFights === null &&
		!(Number(st.manualFightsStamp) > 0) &&
		sf >= 25000
	) {
		st.dayStartSeasonFights = 25000;
		changed = true;
	} else if (st.dayStartSeasonFights === null) {
		st.dayStartSeasonFights = Math.max(0, sf - Math.max(0, Number(st.sessionFights) || 0));
		changed = true;
	}

	if (typeof st.dayStartSeasonFights === 'number' && Number.isFinite(st.dayStartSeasonFights)) {
		if (sf < st.dayStartSeasonFights) {
			st.dayStartSeasonFights = Math.max(0, sf - Math.max(0, Number(st.sessionFights) || 0));
			changed = true;
		} else {
			const fromServer = sf - st.dayStartSeasonFights;
			if (fromServer > (Number(st.sessionFights) || 0)) {
				st.sessionFights = fromServer;
				changed = true;
			}
		}
	}
	return changed;
};

PmCb.saveFightStats = function () {
	try {
		const st = PmCb.state;
		const dayKey = PmCb.getTodayDayKey();
		const roundKey = PmCb.getCurrentRoundKey();
		if (st.statsRoundKey && st.statsRoundKey !== roundKey) {
			st.seasonFights = null;
			st.dayStartSeasonFights = null;
			st.playerRank = null;
			st.statsSeasonEndSec = 0;
		}
		st.statsRoundKey = roundKey;
		if (st.statsDayKey && st.statsDayKey !== dayKey) {
			st.statsDayKey = dayKey;
			st.sessionFights = 0;
			st.sessionLosses = 0;
			st.sessionCampsBuilt = 0;
			st.dayStartSeasonFights = (dayKey === roundKey)
				? 0
				: ((typeof st.seasonFights === 'number' && Number.isFinite(st.seasonFights) && st.seasonFights >= 0)
					? Math.round(st.seasonFights)
					: null);
		} else {
			st.statsDayKey = dayKey;
		}
		PmCb.reconcileTodayFromSeasonFights();
		localStorage.setItem(PmCb.FIGHT_STATS_KEY, JSON.stringify({
			dayKey,
			roundKey,
			updatedByTab: PmCb.TAB_ID,
			todayFights: Number(st.sessionFights) || 0,
			todayLosses: Number(st.sessionLosses) || 0,
			todayCamps: Number(st.sessionCampsBuilt) || 0,
			seasonFights: (typeof st.seasonFights === 'number' && Number.isFinite(st.seasonFights)) ? st.seasonFights : null,
			dayStartSeasonFights: (typeof st.dayStartSeasonFights === 'number' && Number.isFinite(st.dayStartSeasonFights)) ? st.dayStartSeasonFights : null,
			manualFightsStamp: Number(st.manualFightsStamp) || 0,
			seasonEndSec: Number(st.statsSeasonEndSec || st.serverSeasonEndSec || 0) || 0,
			playerRank: (typeof st.playerRank === 'number' && Number.isFinite(st.playerRank)) ? st.playerRank : null,
			ownPlayerId: (typeof st.ownPlayerId === 'number' && st.ownPlayerId > 0) ? st.ownPlayerId : null
		}));
	} catch (_) {}
};

PmCb.syncFightStatsFromStorage = function () {
	try {
		const today = PmCb.getTodayDayKey();
		const curRoundKey = PmCb.getCurrentRoundKey();
		PmCb.state.statsRoundKey = curRoundKey;
		const raw = localStorage.getItem(PmCb.FIGHT_STATS_KEY);
		if (!raw) return;
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object') return;
		const nowSec = Date.now() / 1000;
		const endSec = Number(parsed.seasonEndSec) || 0;
		const hasSameRound = parsed.roundKey
			? (parsed.roundKey === curRoundKey)
			: Boolean(
				parsed.dayKey &&
				parsed.dayKey >= curRoundKey &&
				!(today === curRoundKey && typeof parsed.seasonFights === 'number' && parsed.seasonFights > (Number(parsed.todayFights || 0) + 500))
			);
		const seasonValid = hasSameRound && (!endSec || endSec > (nowSec - 3600));

		if (seasonValid && typeof parsed.seasonFights === 'number' && Number.isFinite(parsed.seasonFights) && parsed.seasonFights >= 0) {
			PmCb.state.seasonFights = parsed.seasonFights;
			PmCb.state.statsSeasonEndSec = endSec;
			if (typeof parsed.playerRank === 'number' && parsed.playerRank > 0) {
				PmCb.state.playerRank = parsed.playerRank;
			}
		} else if (!hasSameRound) {
			PmCb.state.seasonFights = null;
			PmCb.state.dayStartSeasonFights = null;
			PmCb.state.playerRank = null;
			PmCb.state.statsSeasonEndSec = 0;
		}
		if (typeof parsed.ownPlayerId === 'number' && parsed.ownPlayerId > 0) {
			PmCb.state.ownPlayerId = parsed.ownPlayerId;
		}
		if (typeof parsed.manualFightsStamp === 'number' && parsed.manualFightsStamp > (PmCb.state.manualFightsStamp || 0)) {
			PmCb.state.manualFightsStamp = parsed.manualFightsStamp;
		}

		if (parsed.dayKey === today) {
			PmCb.state.statsDayKey = today;
			PmCb.state.sessionFights = Math.max(0, Number(parsed.todayFights) || 0);
			PmCb.state.sessionLosses = Math.max(0, Number(parsed.todayLosses) || 0);
			PmCb.state.sessionCampsBuilt = Math.max(0, Number(parsed.todayCamps) || 0);
			if (seasonValid && typeof parsed.dayStartSeasonFights === 'number' && Number.isFinite(parsed.dayStartSeasonFights) && parsed.dayStartSeasonFights >= 0) {
				PmCb.state.dayStartSeasonFights = Math.round(parsed.dayStartSeasonFights);
			}
		} else if (PmCb.state.statsDayKey !== today) {
			PmCb.state.statsDayKey = today;
			PmCb.state.sessionFights = 0;
			PmCb.state.sessionLosses = 0;
			PmCb.state.sessionCampsBuilt = 0;
			if (today === curRoundKey) {
				PmCb.state.dayStartSeasonFights = 0;
			} else if (seasonValid && PmCb.dayKeyDiffDays(parsed.dayKey, today) === 1 && typeof parsed.seasonFights === 'number' && parsed.seasonFights >= 0) {
				PmCb.state.dayStartSeasonFights = Math.round(parsed.seasonFights);
			} else {
				PmCb.state.dayStartSeasonFights = null;
			}
		}
		PmCb.reconcileTodayFromSeasonFights();
	} catch (_) {}
};

PmCb.loadFightStats = function () {
	const today = PmCb.getTodayDayKey();
	const curRoundKey = PmCb.getCurrentRoundKey();
	PmCb.state.statsDayKey = today;
	PmCb.state.statsRoundKey = curRoundKey;
	PmCb.syncFightStatsFromStorage();
	try {
		const raw = localStorage.getItem(PmCb.FIGHT_STATS_KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		if (parsed && (!parsed.roundKey || parsed.roundKey !== curRoundKey || (parsed.dayKey && parsed.dayKey !== today))) {
			PmCb.saveFightStats();
		} else if (PmCb.reconcileTodayFromSeasonFights()) {
			PmCb.saveFightStats();
		}
	} catch (_) {}
};

PmCb.rolloverDayIfNeeded = function () {
	const today = PmCb.getTodayDayKey();
	const curRoundKey = PmCb.getCurrentRoundKey();
	if (PmCb.state.statsRoundKey && PmCb.state.statsRoundKey !== curRoundKey) {
		PmCb.state.statsRoundKey = curRoundKey;
		PmCb.state.seasonFights = null;
		PmCb.state.dayStartSeasonFights = (today === curRoundKey) ? 0 : null;
		PmCb.state.playerRank = null;
		PmCb.state.statsSeasonEndSec = 0;
		PmCb.saveFightStats();
	}
	if (!PmCb.state.statsRoundKey) PmCb.state.statsRoundKey = curRoundKey;
	if (PmCb.state.statsDayKey && PmCb.state.statsDayKey !== today) {
		PmCb.state.statsDayKey = today;
		PmCb.state.sessionFights = 0;
		PmCb.state.sessionLosses = 0;
		PmCb.state.sessionCampsBuilt = 0;
		PmCb.state.dayStartSeasonFights = (today === curRoundKey)
			? 0
			: ((typeof PmCb.state.seasonFights === 'number' && Number.isFinite(PmCb.state.seasonFights) && PmCb.state.seasonFights >= 0)
				? Math.round(PmCb.state.seasonFights)
				: null);
		try {
			const raw = localStorage.getItem(PmCb.FIGHT_STATS_KEY);
			const parsed = raw ? JSON.parse(raw) : null;
			if (parsed && parsed.dayKey === today && (!parsed.roundKey || parsed.roundKey === curRoundKey)) {
				PmCb.state.sessionFights = Math.max(0, Number(parsed.todayFights) || 0);
				PmCb.state.sessionLosses = Math.max(0, Number(parsed.todayLosses) || 0);
				PmCb.state.sessionCampsBuilt = Math.max(0, Number(parsed.todayCamps) || 0);
				if (typeof parsed.dayStartSeasonFights === 'number' && Number.isFinite(parsed.dayStartSeasonFights) && parsed.dayStartSeasonFights >= 0) {
					PmCb.state.dayStartSeasonFights = Math.round(parsed.dayStartSeasonFights);
				}
				PmCb.reconcileTodayFromSeasonFights();
			} else {
				PmCb.saveFightStats();
			}
		} catch (_) {
			PmCb.saveFightStats();
		}
		return true;
	}
	if (!PmCb.state.statsDayKey) PmCb.state.statsDayKey = today;
	return false;
};

if (!PmCb._fightStatsStorageListenerInstalled && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
	PmCb._fightStatsStorageListenerInstalled = true;
	window.addEventListener('storage', (ev) => {
		if (ev && ev.key === PmCb.FIGHT_STATS_KEY) {
			PmCb.syncFightStatsFromStorage();
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		}
	});
}

PmCb.syncSeasonStatsBoundary = function (endSec) {
	const cleanEnd = Number(endSec) || 0;
	if (cleanEnd <= 0) return;
	const prevEnd = Number(PmCb.state.statsSeasonEndSec) || 0;
	if (prevEnd > 0 && Math.abs(prevEnd - cleanEnd) > 7200) {
		PmCb.state.seasonFights = null;
		PmCb.state.dayStartSeasonFights = null;
		PmCb.state.playerRank = null;
	}
	if (PmCb.state.statsSeasonEndSec !== cleanEnd) {
		PmCb.state.statsSeasonEndSec = cleanEnd;
		PmCb.saveFightStats();
	}
};

PmCb.loadFightStats();

PmCb.withWorldTitleTag = function (rawBase) {
	const stripped = String(rawBase || 'Forge of Empires')
		.replace(/^\[CB:[^\]]*\]\s*/i, '')
		.replace(/\s*\[W:[A-Z0-9]+\]/gi, '')
		.replace(/\s*[-–—]\s*(?:Arvahall|Brisgard|Cirgard|Dinegu|East-Nagach|Fel Dranghyr|Greifental|Houndsmoor)\s*$/i, '')
		.trim() || 'Forge of Empires';
	const ltr = PmCb.worldInfo && PmCb.worldInfo.letter;
	const wName = (ltr && PmCb.CZ_WORLD_NAMES) ? PmCb.CZ_WORLD_NAMES[ltr] : '';
	return wName ? `${stripped} - ${wName}` : stripped;
};

PmCb.shouldHideTitleCommand = function () {
	const bs = PmCb.bridgeState;
	const now = Date.now();
	if (bs && (bs.connected || ((now - (Number(bs.lastOkAt) || 0)) < 12000 && (Number(bs.failCount) || 0) < 4))) {
		return true;
	}
	return (now - (Number(PmCb.SCRIPT_BOOT_MS) || 0)) < 8000;
};

PmCb.refreshDocumentTitleForBridge = function () {
	const cleanCmd = String((PmCb.state && PmCb.state.titleCmd) || 'IDLE').trim();
	PmCb.baseTitle = PmCb.withWorldTitleTag(document.title || PmCb.baseTitle);
	if (PmCb.shouldHideTitleCommand() || (PmCb.state.activeMap !== 'gg' && cleanCmd === 'IDLE')) {
		if (document.title !== PmCb.baseTitle) {
			document.title = PmCb.baseTitle;
		}
		return;
	}
	const desired = `[CB:${cleanCmd}] ${PmCb.baseTitle}`;
	if (document.title !== desired) {
		document.title = desired;
	}
};

PmCb.baseTitle = PmCb.withWorldTitleTag(document.title || 'Forge of Empires');
if (document.title !== PmCb.baseTitle) {
	document.title = PmCb.baseTitle;
}

PmCb.setTitleCommand = function (cmd) {
	const cleanCmd = String(cmd || 'IDLE').trim();
	PmCb.state.titleCmd = cleanCmd;
	PmCb.refreshDocumentTitleForBridge();
};

PmCb.restoreCleanTitle = function () {
	PmCb.state.titleCmd = 'IDLE';
	PmCb.baseTitle = PmCb.withWorldTitleTag(document.title || PmCb.baseTitle);
	if (document.title !== PmCb.baseTitle) {
		document.title = PmCb.baseTitle;
	}
};

PmCb.getGameNowSec = function () {
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		if (fh && fh.GameTime && typeof fh.GameTime.get === 'function') {
			const t = Number(fh.GameTime.get());
			if (Number.isFinite(t) && t > 1000000000) return t;
		}
	} catch (_) {}
	return Math.floor(Date.now() / 1000);
};

PmCb.formatCountdown = function (remainingSec) {
	if (!Number.isFinite(remainingSec) || remainingSec <= 0) return 'OTEVŘENO';
	const total = Math.ceil(remainingSec);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	const pad = (n) => (n < 10 ? '0' + n : String(n));
	if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
	return `${pad(m)}:${pad(s)}`;
};

PmCb.audioCtx = null;

PmCb.playTone = function (kind) {
	if (!PmCb.settings.soundEnabled) return;
	try {
		const AudioContextCls = window.AudioContext || window.webkitAudioContext;
		if (!AudioContextCls) return;
		if (!PmCb.audioCtx) PmCb.audioCtx = new AudioContextCls();
		const ctx = PmCb.audioCtx;
		if (ctx.state === 'suspended') ctx.resume().catch(() => {});

		const patterns = {
			start: [{ f: 660, d: 0.08, t: 0 }, { f: 880, d: 0.11, t: 0.1 }],
			next: [{ f: 587, d: 0.09, t: 0 }, { f: 523, d: 0.11, t: 0.11 }],
			loss: [{ f: 370, d: 0.11, t: 0 }, { f: 440, d: 0.11, t: 0.13 }],
			stop: [{ f: 440, d: 0.14, t: 0 }, { f: 330, d: 0.18, t: 0.16 }, { f: 262, d: 0.24, t: 0.36 }],
			calib: [{ f: 784, d: 0.08, t: 0 }]
		};
		const notes = patterns[kind] || patterns.calib;
		const now = ctx.currentTime;

		for (const n of notes) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = kind === 'stop' ? 'sawtooth' : 'sine';
			osc.frequency.setValueAtTime(n.f, now + n.t);
			gain.gain.setValueAtTime(0.08, now + n.t);
			gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now + n.t);
			osc.stop(now + n.t + n.d + 0.02);
		}
	} catch (_) {}
};

PmCb.injectStyles = function () {
	if (document.getElementById('pm-cb-stit-styles')) return;
	const style = document.createElement('style');
	style.id = 'pm-cb-stit-styles';
	style.textContent = `
		#pm-cb-panel {
			--pmcb-bg: rgba(17, 24, 39, 0.94);
			--pmcb-surface: rgba(31, 41, 55, 0.92);
			--pmcb-border: rgba(245, 158, 11, 0.55);
			--pmcb-text: #f9fafb;
			--pmcb-muted: #9ca3af;
			--pmcb-accent: #f59e0b;
			--pmcb-ok: #10b981;
			--pmcb-warn: #f59e0b;
			--pmcb-err: #ef4444;
			--pmcb-inf: #38bdf8;
			position: fixed;
			z-index: 999990;
			width: 316px;
			background: var(--pmcb-bg);
			color: var(--pmcb-text);
			border: 1.5px solid var(--pmcb-border);
			border-radius: 10px;
			box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
			font: 500 12px/1.35 "Segoe UI", system-ui, -apple-system, sans-serif;
			user-select: none;
			backdrop-filter: blur(8px);
		}
		@media (prefers-color-scheme: light) {
			#pm-cb-panel {
				--pmcb-bg: rgba(248, 250, 252, 0.95);
				--pmcb-surface: rgba(226, 232, 240, 0.9);
				--pmcb-border: rgba(217, 119, 6, 0.65);
				--pmcb-text: #0f172a;
				--pmcb-muted: #475569;
				--pmcb-accent: #d97706;
				--pmcb-ok: #059669;
				--pmcb-warn: #d97706;
				--pmcb-err: #dc2626;
				--pmcb-inf: #0284c7;
			}
		}
		#pm-cb-panel.pmcb-minimized { width: 236px; }
		#pm-cb-panel.pmcb-minimized .pmcb-body { display: none; }
		.pmcb-head {
			display: flex; align-items: center; justify-content: space-between;
			padding: 7px 10px; cursor: move;
			border-bottom: 1px solid rgba(148, 163, 184, 0.22);
			font-weight: 700; font-size: 12.5px;
		}
		.pmcb-minimized .pmcb-head { border-bottom: 0; }
		.pmcb-head-left { display: flex; align-items: center; gap: 6px; }
		.pmcb-dot { width: 9px; height: 9px; border-radius: 50%; background: #6b7280; flex-shrink: 0; }
		.pmcb-dot.ok { background: var(--pmcb-ok); box-shadow: 0 0 8px var(--pmcb-ok); }
		.pmcb-dot.warn { background: var(--pmcb-warn); box-shadow: 0 0 8px var(--pmcb-warn); }
		.pmcb-dot.err { background: var(--pmcb-err); box-shadow: 0 0 8px var(--pmcb-err); }
		.pmcb-dot.inf { background: var(--pmcb-inf); box-shadow: 0 0 8px var(--pmcb-inf); }
		.pmcb-icon-btn {
			background: transparent; color: var(--pmcb-text); border: 0;
			cursor: pointer; font-size: 13px; padding: 2px 5px; border-radius: 4px;
		}
		.pmcb-icon-btn:hover { background: var(--pmcb-surface); }
		.pmcb-body { padding: 8px 10px 9px; display: flex; flex-direction: column; gap: 6px; }
		.pmcb-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
		.pmcb-card {
			background: var(--pmcb-surface); border-radius: 7px; padding: 6px 8px;
			display: flex; flex-direction: column; gap: 4px;
		}
		.pmcb-row.pmcb-dim { opacity: 0.42; pointer-events: none; }
		.pmcb-status { font-weight: 700; font-size: 11.5px; word-break: break-word; }
		.pmcb-sub { font-size: 11px; color: var(--pmcb-muted); }
		.pmcb-badge {
			display: inline-block; padding: 1px 6px; border-radius: 999px;
			font-weight: 700; font-size: 11px; background: rgba(148,163,184,0.2);
		}
		.pmcb-badge.ok { background: rgba(16, 185, 129, 0.22); color: var(--pmcb-ok); }
		.pmcb-badge.warn { background: rgba(245, 158, 11, 0.22); color: var(--pmcb-warn); }
		.pmcb-badge.err { background: rgba(239, 68, 68, 0.22); color: var(--pmcb-err); }
		.pmcb-badge.inf { background: rgba(56, 189, 248, 0.22); color: var(--pmcb-inf); }
		.pmcb-btn {
			cursor: pointer; border: 0; border-radius: 6px; padding: 6px 9px;
			font: 700 11.5px/1.2 inherit; transition: filter 0.12s;
		}
		.pmcb-btn:hover { filter: brightness(1.08); }
		.pmcb-btn-arm { background: var(--pmcb-ok); color: #fff; width: 100%; }
		.pmcb-btn-arm.armed { background: var(--pmcb-err); }
		.pmcb-btn-unl, .pmcb-btn-mode {
			width: 100%; background: var(--pmcb-surface); color: var(--pmcb-text);
			border: 1px solid rgba(148,163,184,0.35); padding: 5px 8px;
		}
		.pmcb-btn-unl.active {
			background: rgba(56, 189, 248, 0.22); color: var(--pmcb-inf);
			border: 1.5px solid var(--pmcb-inf);
		}
		.pmcb-btn-mode.active {
			background: rgba(16, 185, 129, 0.18); color: var(--pmcb-ok);
			border: 1.5px solid var(--pmcb-ok);
		}
		.pmcb-btn-sec { background: var(--pmcb-surface); color: var(--pmcb-text); border: 1px solid rgba(148,163,184,0.3); font-size: 11px; padding: 4px 7px; }
		.pmcb-input, .pmcb-select {
			background: var(--pmcb-bg); color: var(--pmcb-text);
			border: 1px solid rgba(148,163,184,0.38); border-radius: 5px;
			padding: 2px 5px; font: 600 11.5px inherit;
		}
		.pmcb-input { width: 52px; text-align: center; }
		.pmcb-targets { max-height: 122px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; }
		.pmcb-trow {
			display: flex; align-items: center; justify-content: space-between; gap: 4px;
			padding: 3px 6px; border-radius: 5px; background: rgba(148,163,184,0.1); font-size: 11px;
		}
		.pmcb-trow.active { outline: 1.5px solid var(--pmcb-ok); background: rgba(16,185,129,0.14); }
		.pmcb-trow.held { border-left: 2.5px solid var(--pmcb-warn); }
		.pmcb-icon-btn.held-on { background: rgba(245, 158, 11, 0.24); color: var(--pmcb-warn); }
		.pmcb-hold-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
		.pmcb-hold-chip {
			display: inline-flex; align-items: center; gap: 4px;
			padding: 2px 6px; border-radius: 999px; font-size: 11px; font-weight: 700;
			background: rgba(245, 158, 11, 0.2); color: var(--pmcb-warn);
			border: 1px solid rgba(245, 158, 11, 0.5);
		}
		.pmcb-hold-chip-x {
			cursor: pointer; border: 0; background: transparent; color: inherit;
			font: 800 11px/1 inherit; padding: 0 2px; opacity: 0.85;
		}
		.pmcb-hold-chip-x:hover { opacity: 1; color: var(--pmcb-err); }
		.pmcb-calib-target {
			padding: 6px 8px; border-radius: 6px; font-weight: 800; font-size: 13px;
			background: rgba(245, 158, 11, 0.2); border: 1.5px solid var(--pmcb-accent); color: var(--pmcb-text);
			text-align: center;
		}
		.pmcb-calib-err {
			padding: 5px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;
			background: rgba(239, 68, 68, 0.2); border: 1px solid var(--pmcb-err); color: var(--pmcb-err);
		}
		.pmcb-foot { font-size: 10px; color: var(--pmcb-muted); text-align: center; padding-top: 2px; }
	`;
	document.head.appendChild(style);
};


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.MAP_LABELS = {
	volcano_archipelago: 'Sopka (ABCD)',
	waterfall_archipelago: 'Vodopád (X1X + A–F)'
};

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
		{ id: 0, short: 'X1X', name: 'X1X: Elleorus', x: 1000, y: 1000, connections: [1,2,3,4,5,6] },
		{ id: 1, short: 'A2A', name: 'A2A: Flunnipia', x: 993, y: 770, connections: [0,2,6,7,8,18] },
		{ id: 2, short: 'B2A', name: 'B2A: Achinata', x: 1330, y: 921, connections: [0,1,3,8,9,10] },
		{ id: 3, short: 'C2A', name: 'C2A: Enudran', x: 1307, y: 1105, connections: [0,2,4,10,11,12] },
		{ id: 4, short: 'D2A', name: 'D2A: Zebbeasos', x: 1008, y: 1240, connections: [0,3,5,12,13,14] },
		{ id: 5, short: 'E2A', name: 'E2A: Appatinaka', x: 692, y: 1113, connections: [0,4,6,14,15,16] },
		{ id: 6, short: 'F2A', name: 'F2A: Kracciarhia', x: 694, y: 922, connections: [0,1,5,16,17,18] },
		{ id: 7, short: 'A3A', name: 'A3A: Micianary', x: 966, y: 614, connections: [1,8,18,19,20,36] },
		{ id: 8, short: 'A3B', name: 'A3B: Sheaggasia', x: 1280, y: 718, connections: [1,2,7,9,20,21] },
		{ id: 9, short: 'B3A', name: 'B3A: Birrathan', x: 1548, y: 807, connections: [2,8,10,21,22,23] },
		{ id: 10, short: 'B3B', name: 'B3B: Phiodeanet', x: 1543, y: 998, connections: [2,3,9,11,23,24] },
		{ id: 11, short: 'C3A', name: 'C3A: Ioppiorion', x: 1522, y: 1208, connections: [3,10,12,24,25,26] },
		{ id: 12, short: 'C3B', name: 'C3B: Acyalyn', x: 1288, y: 1315, connections: [3,4,11,13,26,27] },
		{ id: 13, short: 'D3A', name: 'D3A: Giobbolas', x: 1025, y: 1422, connections: [4,12,14,27,28,29] },
		{ id: 14, short: 'D3B', name: 'D3B: Briocealyn', x: 734, y: 1349, connections: [4,5,13,15,29,30] },
		{ id: 15, short: 'E3A', name: 'E3A: Joviolmond', x: 468, y: 1247, connections: [5,14,16,30,31,32] },
		{ id: 16, short: 'E3B', name: 'E3B: Ciobiathis', x: 443, y: 1033, connections: [5,6,15,17,32,33] },
		{ id: 17, short: 'F3A', name: 'F3A: Preammirune', x: 438, y: 824, connections: [6,16,18,33,34,35] },
		{ id: 18, short: 'F3B', name: 'F3B: Exoryme', x: 676, y: 705, connections: [1,6,7,17,35,36] },
		{ id: 19, short: 'A4A', name: 'A4A: Phiossiania', x: 926, y: 458, connections: [7,20,36,37,38,60] },
		{ id: 20, short: 'A4B', name: 'A4B: Klitimelan', x: 1224, y: 525, connections: [7,8,19,21,38,39] },
		{ id: 21, short: 'A4C', name: 'A4C: Ioclequey', x: 1499, y: 620, connections: [8,9,20,22,39,40] },
		{ id: 22, short: 'B4A', name: 'B4A: Lastaruz', x: 1734, y: 731, connections: [9,21,23,40,41,42] },
		{ id: 23, short: 'B4B', name: 'B4B: Ecceacyre', x: 1765, y: 924, connections: [9,10,22,24,42,43] },
		{ id: 24, short: 'B4C', name: 'B4C: Yastalyn', x: 1745, y: 1120, connections: [10,11,23,25,43,44] },
		{ id: 25, short: 'C4A', name: 'C4A: Chobbiabis', x: 1754, y: 1316, connections: [11,24,26,44,45,46] },
		{ id: 26, short: 'C4B', name: 'C4B: Mioccijan', x: 1548, y: 1456, connections: [11,12,25,27,46,47] },
		{ id: 27, short: 'C4C', name: 'C4C: Cheabenium', x: 1287, y: 1527, connections: [12,13,26,28,47,48] },
		{ id: 28, short: 'D4A', name: 'D4A: Diodiriel', x: 1025, y: 1615, connections: [13,27,29,48,49,50] },
		{ id: 29, short: 'D4B', name: 'D4B: Driqela', x: 745, y: 1546, connections: [13,14,28,30,50,51] },
		{ id: 30, short: 'D4C', name: 'D4C: Gakiaran', x: 474, y: 1462, connections: [14,15,29,31,51,52] },
		{ id: 31, short: 'E4A', name: 'E4A: Phulotora', x: 266, y: 1369, connections: [15,30,32,52,53,54] },
		{ id: 32, short: 'E4B', name: 'E4B: Iccothaer', x: 254, y: 1140, connections: [15,16,31,33,54,55] },
		{ id: 33, short: 'E4C', name: 'E4C: Ohephere', x: 255, y: 941, connections: [16,17,32,34,55,56] },
		{ id: 34, short: 'F4A', name: 'F4A: Xioceomos', x: 234, y: 717, connections: [17,33,35,56,57,58] },
		{ id: 35, short: 'F4B', name: 'F4B: Oglilyn', x: 429, y: 618, connections: [17,18,34,36,58,59] },
		{ id: 36, short: 'F4C', name: 'F4C: Omialanto', x: 645, y: 523, connections: [7,18,19,35,59,60] },
		{ id: 37, short: 'A5A', name: 'A5A: Appiatoph', x: 996, y: 305, connections: [19,38,60] },
		{ id: 38, short: 'A5B', name: 'A5B: Cuchrarahe', x: 1287, y: 351, connections: [19,20,37,39] },
		{ id: 39, short: 'A5C', name: 'A5C: Eokkirune', x: 1520, y: 445, connections: [20,21,38,40] },
		{ id: 40, short: 'A5D', name: 'A5D: Iyoriyaz', x: 1743, y: 512, connections: [21,22,39,41] },
		{ id: 41, short: 'B5A', name: 'B5A: Strennearial', x: 1918, y: 653, connections: [22,40,42] },
		{ id: 42, short: 'B5B', name: 'B5B: Atherathios', x: 1950, y: 851, connections: [22,23,41,43] },
		{ id: 43, short: 'B5C', name: 'B5C: Xeaxudin', x: 1987, y: 1022, connections: [23,24,42,44] },
		{ id: 44, short: 'B5D', name: 'B5D: Stronolyn', x: 1969, y: 1200, connections: [24,25,43,45] },
		{ id: 45, short: 'C5A', name: 'C5A: Stuckodod', x: 1970, y: 1394, connections: [25,44,46] },
		{ id: 46, short: 'C5B', name: 'C5B: Kazazriel', x: 1794, y: 1524, connections: [25,26,45,47] },
		{ id: 47, short: 'C5C', name: 'C5C: Pilitallios', x: 1593, y: 1638, connections: [26,27,46,48] },
		{ id: 48, short: 'C5D', name: 'C5D: Xishotish', x: 1313, y: 1716, connections: [27,28,47,49] },
		{ id: 49, short: 'D5A', name: 'D5A: Gegleadore', x: 1054, y: 1774, connections: [28,48,50] },
		{ id: 50, short: 'D5B', name: 'D5B: Wrorrulan', x: 789, y: 1734, connections: [28,29,49,51] },
		{ id: 51, short: 'D5C', name: 'D5C: Cleoseotophy', x: 523, y: 1647, connections: [29,30,50,52] },
		{ id: 52, short: 'D5D', name: 'D5D: Equioque', x: 275, y: 1582, connections: [30,31,51,53] },
		{ id: 53, short: 'E5A', name: 'E5A: Eatutiar', x: 92, y: 1439, connections: [31,52,54] },
		{ id: 54, short: 'E5B', name: 'E5B: Kaweariael', x: 63, y: 1209, connections: [31,32,53,55] },
		{ id: 55, short: 'E5C', name: 'E5C: Yossiryon', x: 50, y: 1014, connections: [32,33,54,56] },
		{ id: 56, short: 'E5D', name: 'E5D: Ecladorth', x: 48, y: 841, connections: [33,34,55,57] },
		{ id: 57, short: 'F5A', name: 'F5A: Udriomond', x: 54, y: 652, connections: [34,56,58] },
		{ id: 58, short: 'F5B', name: 'F5B: Kreamenon', x: 200, y: 499, connections: [34,35,57,59] },
		{ id: 59, short: 'F5C', name: 'F5C: Jokuthriaz', x: 384, y: 411, connections: [35,36,58,60] },
		{ id: 60, short: 'F5D', name: 'F5D: Gleoleaterra', x: 664, y: 339, connections: [19,36,37,59] }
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
	return { mx: meta.x, my: meta.y };
};

PmCb.REQUIRED_CALIB_VER = {
	volcano_archipelago: 3,
	waterfall_archipelago: 2
};

PmCb.getDefaultCalibSectors = function (mapId) {
	if (mapId === 'volcano_archipelago') {
		return { p1Id: 25, p2Id: 29, p3Id: 33, p4Id: 41, p5Id: 20, p6Id: 47 };
	}
	return { p1Id: 17, p2Id: 20, p3Id: 22, p4Id: 25, p5Id: 28, p6Id: 30 };
};

PmCb.getMapCalibration = function (mapId) {
	if (!mapId) return null;
	const c = PmCb.calibStore.maps[mapId];
	if (!c || !Number.isFinite(c.scaleX) || !Number.isFinite(c.scaleY)) return null;
	const reqVer = PmCb.REQUIRED_CALIB_VER[mapId] || 2;
	if ((Number(c.calibVer) || 0) < reqVer) return null;
	const maxS = Math.max(Math.abs(c.scaleX), Math.abs(c.scaleY));
	if (maxS <= 0.3 || (Math.abs(c.scaleX - c.scaleY) / maxS) > 0.16) return null;
	return c;
};

PmCb.projectModelToMapPx = function (calib, model) {
	const u = model.mx - 1000.0;
	const v = model.my - 1000.0;
	const kX = Number(calib.kX) || 0;
	const kY = Number(calib.kY) || 0;
	return {
		px: calib.scaleX * model.mx + kX * u * v,
		py: calib.scaleY * model.my + kY * v * v
	};
};

PmCb.computeCalibrationFrom6Points = function (mapId, p1Id, pt1, p2Id, pt2, p3Id, pt3, p4Id, pt4, p5Id, pt5, p6Id, pt6) {
	const ids = [p1Id, p2Id, p3Id, p4Id, p5Id, p6Id];
	const pts = [pt1, pt2, pt3, pt4, pt5, pt6];
	const m = ids.map((id) => PmCb.getModelCoords(mapId, id));
	if (m.some((item) => !item) || pts.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
		return { ok: false, error: 'Neplatné sektory nebo body pro výpočet 6bodové kalibrace.' };
	}

	const dxTop = m[1].mx - m[0].mx;
	const dyTop = m[1].my - m[0].my;
	const dxBot = m[4].mx - m[3].mx;
	const dyBot = m[4].my - m[3].my;

	if (Math.abs(dxTop) < 110 || Math.abs(dyTop) < 90) {
		return { ok: false, error: 'Body 1 a 2 v horním rohu LT musí být dostatečně vzdálené vodorovně i svisle.' };
	}
	if (Math.abs(dxBot) < 110 || Math.abs(dyBot) < 90) {
		return { ok: false, error: 'Body 4 a 5 v dolním rohu RB musí být dostatečně vzdálené vodorovně i svisle.' };
	}

	const dsxTop = pts[1].x - pts[0].x;
	const dsyTop = pts[1].y - pts[0].y;
	const dsxBot = pts[4].x - pts[3].x;
	const dsyBot = pts[4].y - pts[3].y;

	const sXPool = (dxTop * dsxTop + dxBot * dsxBot) / (dxTop * dxTop + dxBot * dxBot);
	const sYPool = (dyTop * dsyTop + dyBot * dsyBot) / (dyTop * dyTop + dyBot * dyBot);

	if (sXPool < 0.3 || sXPool > 2.6 || sYPool < 0.3 || sYPool > 2.6) {
		return { ok: false, error: `Podezřelé měřítko (${sXPool.toFixed(2)} / ${sYPool.toFixed(2)}) — zkontroluj vybrané sektory.` };
	}

	const sXTop = dsxTop / dxTop;
	const sXBot = dsxBot / dxBot;
	const sYTop = dsyTop / dyTop;
	const sYBot = dsyBot / dyBot;

	if (Math.abs(sXTop - sXBot) > 0.22 * sXPool) {
		return { ok: false, error: `Nesedí vodorovné měřítko mezi LT (${sXTop.toFixed(2)}) a RB (${sXBot.toFixed(2)}) — ověř, že míříš přesně na vybraný sektor.` };
	}
	if (Math.abs(sYTop - sYBot) > 0.24 * sYPool) {
		return { ok: false, error: `Nesedí svislé měřítko mezi LT (${sYTop.toFixed(2)}) a RB (${sYBot.toFixed(2)}) — ověř, že míříš přesně na vybraný sektor.` };
	}

	const vTop = 0.5 * (m[0].my + m[1].my) - 1000.0;
	const vBot = 0.5 * (m[3].my + m[4].my) - 1000.0;
	const dvSpan = Math.max(250.0, vBot - vTop);

	const clampDiff = (diff, lim) => Math.max(-lim, Math.min(lim, diff));
	const dSx = clampDiff(sXBot - sXTop, 0.12 * sXPool);
	const dSy = clampDiff(sYBot - sYTop, 0.12 * sYPool);

	const kX = 0.5 * (dSx / dvSpan);
	const kY = 0.25 * (dSy / dvSpan);
	const vMid = 0.5 * (vTop + vBot);
	const scaleX = sXPool - kX * vMid;
	const scaleY = sYPool - 2.0 * kY * vMid;

	if ((Math.abs(scaleX - scaleY) / Math.max(scaleX, scaleY)) > 0.16) {
		return { ok: false, error: `Zkreslený poměr os X/Y (${scaleX.toFixed(2)} vs. ${scaleY.toFixed(2)}) — pravděpodobně byl zaměněn sektor.` };
	}

	const tmpCal = { scaleX, scaleY, kX, kY };
	const pr = m.map((mi) => PmCb.projectModelToMapPx(tmpCal, mi));

	const oxLT = 0.5 * ((pts[0].x - pr[0].px) + (pts[1].x - pr[1].px));
	const oyLT = 0.5 * ((pts[0].y - pr[0].py) + (pts[1].y - pr[1].py));
	const oxRT = pts[2].x - pr[2].px;
	const oyRT = pts[2].y - pr[2].py;
	const oxRB = 0.5 * ((pts[3].x - pr[3].px) + (pts[4].x - pr[4].px));
	const oyRB = 0.5 * ((pts[3].y - pr[3].py) + (pts[4].y - pr[4].py));
	const oxLB = pts[5].x - pr[5].px;
	const oyLB = pts[5].y - pr[5].py;

	if ((oxLT - oxRT) < 120 || (oyLT - oyRB) < 250) {
		return { ok: false, error: 'Mapa se mezi kroky neposunula na dorazy (LT/RT/RB/LB) — zkontroluj, že běží PM CB Dispečer a F12 je zavřené.' };
	}

	const targetVer = PmCb.REQUIRED_CALIB_VER[mapId] || 2;
	const prevCal = PmCb.calibStore.maps[mapId];
	if ((!prevCal || (Number(prevCal.calibVer) || 0) < targetVer) && PmCb.calibStore.sectorOffsets) {
		const pref = mapId + ':';
		for (const key of Object.keys(PmCb.calibStore.sectorOffsets)) {
			if (key.indexOf(pref) === 0) delete PmCb.calibStore.sectorOffsets[key];
		}
	}

	const calib = {
		calibVer: targetVer,
		scaleX: Number(scaleX.toFixed(5)),
		scaleY: Number(scaleY.toFixed(5)),
		kX: Number(kX.toFixed(8)),
		kY: Number(kY.toFixed(8)),
		oxLT: Number(oxLT.toFixed(1)),
		oyLT: Number(oyLT.toFixed(1)),
		oxRT: Number(oxRT.toFixed(1)),
		oyRT: Number(oyRT.toFixed(1)),
		oxRB: Number(oxRB.toFixed(1)),
		oyRB: Number(oyRB.toFixed(1)),
		oxLB: Number(oxLB.toFixed(1)),
		oyLB: Number(oyLB.toFixed(1)),
		offsetL: Number((0.5 * (oxLT + oxLB)).toFixed(1)),
		offsetR: Number((0.5 * (oxRT + oxRB)).toFixed(1)),
		offsetT: Number((0.5 * (oyLT + oyRT)).toFixed(1)),
		offsetB: Number((0.5 * (oyLB + oyRB)).toFixed(1)),
		updatedAt: Date.now()
	};
	PmCb.calibStore.maps[mapId] = calib;
	PmCb.saveCalibStore();
	return { ok: true, calib };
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
		calibVer: 2,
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
	const canvas = document.querySelector('canvas');
	const rect = canvas ? canvas.getBoundingClientRect() : null;
	const innerW = window.innerWidth || 1920;
	const innerH = window.innerHeight || 945;
	const outerW = window.outerWidth || innerW;
	const outerH = window.outerHeight || 1032;
	const widthDiff = Math.max(0, outerW - innerW);
	const borderLeft = widthDiff <= 24 ? Math.round(widthDiff / 2) : 0;
	const borderBottom = widthDiff <= 24 ? Math.round(widthDiff / 2) : 0;
	const chromeTop = Math.max(0, outerH - innerH - borderBottom);
	const cLeft = rect ? Math.round(rect.left) : 0;
	const cTop = rect ? Math.round(rect.top) : 0;
	const cW = (rect && rect.width > 200) ? Math.round(rect.width) : innerW;
	const cH = (rect && rect.height > 200) ? Math.round(rect.height) : innerH;
	return {
		originX: (window.screenX || 0) + borderLeft + cLeft,
		originY: (window.screenY || 0) + chromeTop + cTop,
		viewW: cW,
		viewH: cH
	};
};

PmCb.checkViewportReadyForCalib = function () {
	const innerW = window.innerWidth || 0;
	const outerW = window.outerWidth || 0;
	if (outerW > 0 && innerW > 0 && (outerW - innerW) > 60) {
		return { ok: false, error: 'Zavři nejprve boční panel F12 (DevTools), aby mělo plátno hry plnou šířku.' };
	}
	const availW = (window.screen && window.screen.availWidth) ? window.screen.availWidth : 1920;
	if (availW >= 1500 && outerW > 0 && outerW < (availW - 80)) {
		return { ok: false, error: 'Maximalizuj nejprve okno prohlížeče přes celou obrazovku.' };
	}
	return { ok: true };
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
	const oxLT = Number.isFinite(calib.oxLT) ? calib.oxLT : calib.offsetL;
	const oyLT = Number.isFinite(calib.oyLT) ? calib.oyLT : calib.offsetT;
	const oxRT = Number.isFinite(calib.oxRT) ? calib.oxRT : calib.offsetR;
	const oyRT = Number.isFinite(calib.oyRT) ? calib.oyRT : calib.offsetT;
	const oxLB = Number.isFinite(calib.oxLB) ? calib.oxLB : calib.offsetL;
	const oyLB = Number.isFinite(calib.oyLB) ? calib.oyLB : calib.offsetB;
	const oxRB = Number.isFinite(calib.oxRB) ? calib.oxRB : calib.offsetR;
	const oyRB = Number.isFinite(calib.oyRB) ? calib.oyRB : calib.offsetB;

	const stops = [
		{ code: 'LT', ox: oxLT, oy: oyLT, isMid: false },
		{ code: 'RT', ox: oxRT, oy: oyRT, isMid: false },
		{ code: 'LB', ox: oxLB, oy: oyLB, isMid: false },
		{ code: 'RB', ox: oxRB, oy: oyRB, isMid: false }
	];

	const travelYL = Math.round(oyLT - oyLB);
	if (travelYL > 360) {
		const midShiftL = Math.min(560, Math.round(travelYL / 2));
		stops.push({ code: `LM_${midShiftL}`, ox: oxLT, oy: oyLT - midShiftL, isMid: true });
	}
	const travelYR = Math.round(oyRT - oyRB);
	if (travelYR > 360) {
		const midShiftR = Math.min(560, Math.round(travelYR / 2));
		stops.push({ code: `RM_${midShiftR}`, ox: oxRT, oy: oyRT - midShiftR, isMid: true });
	}

	const vp = PmCb.getViewportScreenOrigin();
	const idealX = vp.originX + Math.round(vp.viewW * 0.5);
	const idealY = vp.originY + Math.round(vp.viewH * 0.49);
	const proj = PmCb.projectModelToMapPx(calib, model);

	const candidates = stops.map((st) => {
		const sx = Math.round(proj.px + st.ox + fine.dx);
		const sy = Math.round(proj.py + st.oy + fine.dy);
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


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.serverClockOffsetSec = PmCb.serverClockOffsetSec || 0;
PmCb.CB_END_CAMP_CUTOFF_SEC = 12 * 3600;
PmCb.CB_ANCHOR_THU_DAY = Math.floor(Date.UTC(2026, 11, 3) / 86400000);

if (typeof PmCb.settings === 'object' && PmCb.settings) {
	if (typeof PmCb.settings.autoBuildCamps !== 'boolean') PmCb.settings.autoBuildCamps = false;
	if (typeof PmCb.settings.knownSeasonEndSec !== 'number') PmCb.settings.knownSeasonEndSec = 0;
	if (typeof PmCb.settings.campCutoffSeasonEnd !== 'number') PmCb.settings.campCutoffSeasonEnd = 0;
}

PmCb.RECENT_FIGHT_CAMP_WINDOW_MS = 30 * 60 * 1000;

PmCb.noteFoughtProvince = function (provId) {
	if (provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return;
	if (!PmCb.state.foughtPidsRecent) PmCb.state.foughtPidsRecent = {};
	PmCb.state.foughtPidsRecent[pid] = Date.now();
};

PmCb.clearPendingCamp = function (provId, clearRecentFight) {
	if (provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid)) return;
	if (PmCb.state.pendingCampPids) delete PmCb.state.pendingCampPids[pid];
	if (clearRecentFight !== false && PmCb.state.foughtPidsRecent) {
		delete PmCb.state.foughtPidsRecent[pid];
	}
};

PmCb.wasRecentlyFoughtProvince = function (provId) {
	if (provId === null || provId === undefined) return false;
	const pid = Number(provId);
	const ts = PmCb.state.foughtPidsRecent && PmCb.state.foughtPidsRecent[pid];
	return Boolean(ts && (Date.now() - ts) <= PmCb.RECENT_FIGHT_CAMP_WINDOW_MS);
};

PmCb.enqueuePostBattleCamp = function (provId) {
	if (provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return;
	const prov = PmCb.state.provinces && PmCb.state.provinces[pid];
	if (prov) {
		if (prov.isSpawnSpot) {
			PmCb.clearPendingCamp(pid, true);
			return;
		}
		const total = Number(prov.totalBuildingSlots) || 0;
		if (prov.totalBuildingSlots !== undefined && total <= 0) {
			PmCb.clearPendingCamp(pid, true);
			return;
		}
		if (PmCb.state.ownParticipantId !== null && prov.ownerId === PmCb.state.ownParticipantId) {
			const want = Math.min(PmCb.CAMP_MAX_SLOTS || 2, total);
			const used = Number(prov.usedBuildingSlots) || 0;
			if (want <= 0 || used >= want) {
				PmCb.clearPendingCamp(pid, true);
				return;
			}
			if (PmCb.state.foughtPidsRecent) delete PmCb.state.foughtPidsRecent[pid];
		}
	}
	if (!PmCb.state.pendingCampPids) PmCb.state.pendingCampPids = {};
	if (!PmCb.state.pendingCampPids[pid]) {
		PmCb.state.pendingCampPids[pid] = Date.now();
	}
	if (PmCb.state.buildCheckedUntil) delete PmCb.state.buildCheckedUntil[pid];
};

PmCb.applyProvinceConqueredDto = function (dto) {
	if (!dto || typeof dto !== 'object') return;
	const rawPid = (typeof dto.provinceId === 'number') ? dto.provinceId : dto.province?.id;
	const cPid = (typeof rawPid === 'number' && Number.isFinite(rawPid) && rawPid >= 0) ? rawPid : null;
	const newOwner = (typeof dto.participantId === 'number' && Number.isFinite(dto.participantId))
		? dto.participantId
		: null;
	const minLockSec = PmCb.getAccurateNowSec() + 120;

	if (cPid !== null) {
		delete PmCb.state.signals[cPid];
		if (typeof PmCb.onProvinceOwnerChangedForSignals === 'function') {
			PmCb.onProvinceOwnerChangedForSignals(cPid);
		}
		const prov = PmCb.state.provinces && PmCb.state.provinces[cPid];
		if (prov) {
			prov.conquestProgress = [];
			prov._enemyHitStamps = [];
			if (!prov.lockedUntil || prov.lockedUntil < minLockSec) {
				prov.lockedUntil = minLockSec;
			}
			if (newOwner !== null && prov.ownerId !== newOwner) {
				prov.ownerId = newOwner;
				prov.usedBuildingSlots = 0;
				prov._slotsSrc = 'odhad';
				prov._pendingBuildGain = 0;
				prov._awaitingPostConquestDto = true;
				if (PmCb.state.buildCheckedUntil) delete PmCb.state.buildCheckedUntil[cPid];
				if (PmCb.state._recentProvSlotSync) delete PmCb.state._recentProvSlotSync[cPid];
				if (PmCb.state.ownParticipantId !== null && newOwner === PmCb.state.ownParticipantId) {
					prov.gainAttritionChance = 0;
				} else {
					PmCb.clearPendingCamp(cPid, false);
				}
			}
		}
		const isOwnConquest = (newOwner !== null && PmCb.state.ownParticipantId !== null)
			? (newOwner === PmCb.state.ownParticipantId)
			: (newOwner === null && PmCb.wasRecentlyFoughtProvince(cPid));
		if (isOwnConquest && PmCb.wasRecentlyFoughtProvince(cPid)) {
			PmCb.enqueuePostBattleCamp(cPid);
		}
	} else {
		for (const [k, prov] of Object.entries(PmCb.state.provinces)) {
			const numK = Number(k) || 0;
			if (prov && prov.ownerId === PmCb.state.ownParticipantId) {
				delete PmCb.state.signals[numK];
				if (PmCb.wasRecentlyFoughtProvince(numK)) {
					PmCb.enqueuePostBattleCamp(numK);
				}
			}
		}
	}
};

PmCb.markBuildChecked = function (provId, cooldownMs) {
	if (provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid)) return;
	PmCb.clearPendingCamp(pid, true);
	if (!PmCb.state.buildCheckedUntil) PmCb.state.buildCheckedUntil = {};
	PmCb.state.buildCheckedUntil[pid] = Date.now() + (Number(cooldownMs) || 240000);
};

PmCb.getAccurateNowSec = function () {
	const baseNow = (typeof PmCb.getGameNowSec === 'function') ? PmCb.getGameNowSec() : (Date.now() / 1000);
	if (PmCb.serverClockOffsetSec !== 0) {
		return (Date.now() / 1000) + PmCb.serverClockOffsetSec;
	}
	return baseNow;
};

PmCb.ingestServerTime = function (rawTime) {
	const t = Number(rawTime);
	if (!Number.isFinite(t) || t < 1700000000 || t > 2200000000) return;
	const localSec = Date.now() / 1000;
	const diff = t - localSec;
	if (Math.abs(diff) <= 30) {
		PmCb.serverClockOffsetSec = (PmCb.serverClockOffsetSec === 0)
			? diff
			: (PmCb.serverClockOffsetSec * 0.6 + diff * 0.4);
	}
};

PmCb.getPragueTimeParts = function (unixSec) {
	if (!PmCb._pragueDtf) {
		PmCb._pragueDtf = new Intl.DateTimeFormat('en-US', {
			timeZone: 'Europe/Prague',
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			weekday: 'short',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}
	const parts = PmCb._pragueDtf.formatToParts(new Date(unixSec * 1000));
	const map = {};
	for (const p of parts) {
		if (p.type !== 'literal') map[p.type] = p.value;
	}
	return {
		year: Number(map.year) || 2026,
		month: Number(map.month) || 1,
		day: Number(map.day) || 1,
		weekday: map.weekday || '',
		hour: (Number(map.hour) || 0) % 24,
		minute: Number(map.minute) || 0,
		second: Number(map.second) || 0
	};
};

PmCb.pragueDate0800ToUnixSec = function (year, month, day) {
	const guessSec = Math.floor(Date.UTC(year, month - 1, day, 7, 0, 0) / 1000);
	const p = PmCb.getPragueTimeParts(guessSec);
	const corrSec = (8 - p.hour) * 3600 - p.minute * 60 - p.second;
	return guessSec + corrSec;
};

PmCb.ingestSeasonEndFromDto = function (dto, nowSec) {
	if (!dto || typeof dto !== 'object') return;
	const now = nowSec || PmCb.getAccurateNowSec();
	const skipKeys = {
		provinces: 1, map: 1, battlegroundParticipants: 1, signals: 1,
		provinceSignals: 1, playerParticipant: 1, currentPlayerParticipant: 1,
		conquestProgress: 1, placedBuildings: 1, league: 1
	};
	const endKeyRe = /^(end|ends|endAt|endsAt|endTime|endDate|finishAt|finishedAt|closingAt|closesAt|until|activeUntil|runningUntil|nextStateChangeAt|seasonEnd|battlegroundEnd|currentBattlegroundEnd)$/i;
	const startKeyRe = /^(start|starts|startAt|startedAt|startTime|startDate|seasonStart|battlegroundStart|activeSince)$/i;
	const remKeyRe = /^(remainingTime|remainingSeconds|timeLeft|endsIn)$/i;

	const acceptEndSec = (candSec) => {
		if (!Number.isFinite(candSec)) return false;
		let ts = candSec > 1e12 ? Math.round(candSec / 1000) : Math.round(candSec);
		if (ts < now - 120 || ts > now + 11.2 * 86400) return false;
		const p = PmCb.getPragueTimeParts(ts);
		const isMon0800 = p.weekday === 'Mon' && ((p.hour === 8 && p.minute <= 5) || (p.hour === 7 && p.minute >= 55));
		if (!isMon0800) return false;
		const endDayNum = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000);
		const endCyc = ((endDayNum - PmCb.CB_ANCHOR_THU_DAY) % 14 + 14) % 14;
		if (endCyc === 4) return false;
		const exactMon0800 = PmCb.pragueDate0800ToUnixSec(p.year, p.month, p.day);
		PmCb.state.serverSeasonEndSec = exactMon0800;
		if (typeof PmCb.syncHeldSectorsSeasonBoundary === 'function') {
			PmCb.syncHeldSectorsSeasonBoundary(exactMon0800);
		}
		if (PmCb.settings && PmCb.settings.knownSeasonEndSec !== exactMon0800) {
			PmCb.settings.knownSeasonEndSec = exactMon0800;
			if (typeof PmCb.saveSettings === 'function') PmCb.saveSettings();
		}
		return true;
	};

	const acceptStartSec = (candSec) => {
		if (!Number.isFinite(candSec)) return false;
		let ts = candSec > 1e12 ? Math.round(candSec / 1000) : Math.round(candSec);
		if (ts < now - 11.2 * 86400 || ts > now + 300) return false;
		const p = PmCb.getPragueTimeParts(ts);
		const isThu0800 = p.weekday === 'Thu' && ((p.hour === 8 && p.minute <= 5) || (p.hour === 7 && p.minute >= 55));
		if (!isThu0800) return false;
		const endUtc = new Date(Date.UTC(p.year, p.month - 1, p.day) + 11 * 86400000);
		const endSec = PmCb.pragueDate0800ToUnixSec(endUtc.getUTCFullYear(), endUtc.getUTCMonth() + 1, endUtc.getUTCDate());
		return acceptEndSec(endSec);
	};

	const walk = (obj, depth) => {
		if (!obj || typeof obj !== 'object' || depth > 2) return false;
		for (const [k, v] of Object.entries(obj)) {
			if (skipKeys[k]) continue;
			if (typeof v === 'number') {
				if (endKeyRe.test(k) && acceptEndSec(v)) return true;
				if (startKeyRe.test(k) && acceptStartSec(v)) return true;
				if (remKeyRe.test(k) && v > 0 && v <= 11.2 * 86400 && acceptEndSec(now + v)) return true;
			} else if (v && typeof v === 'object' && !Array.isArray(v)) {
				if (walk(v, depth + 1)) return true;
			}
		}
		return false;
	};
	walk(dto, 0);
};

PmCb.getCalendarSeasonEndSec = function (nowSec) {
	const now = nowSec || PmCb.getAccurateNowSec();
	const p = PmCb.getPragueTimeParts(now);
	const curDayNum = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000);
	const cyc = ((curDayNum - PmCb.CB_ANCHOR_THU_DAY) % 14 + 14) % 14;

	if (cyc === 0 && p.hour < 8) return null;
	if (cyc === 11 && p.hour >= 8) return null;
	if (cyc >= 12) return null;

	const daysToEnd = 11 - cyc;
	const endUtc = new Date((curDayNum + daysToEnd) * 86400000);
	return PmCb.pragueDate0800ToUnixSec(endUtc.getUTCFullYear(), endUtc.getUTCMonth() + 1, endUtc.getUTCDate());
};

PmCb.getSeasonTimingInfo = function (nowSec) {
	const now = nowSec || PmCb.getAccurateNowSec();
	let endSec = null;
	let source = 'none';

	const srv = Number(PmCb.state.serverSeasonEndSec) || Number(PmCb.settings?.knownSeasonEndSec) || 0;
	if (srv > now && srv <= now + 11.2 * 86400) {
		endSec = srv;
		source = 'server';
	} else {
		const calEnd = PmCb.getCalendarSeasonEndSec(now);
		if (calEnd && calEnd > now) {
			endSec = calEnd;
			source = 'calendar';
		}
	}

	if (!endSec) {
		return { endSec: null, remainingSec: null, inLast12h: false, source: 'none' };
	}
	const remSec = Math.max(0, endSec - now);
	return {
		endSec,
		remainingSec: remSec,
		inLast12h: remSec > 0 && remSec <= PmCb.CB_END_CAMP_CUTOFF_SEC,
		source
	};
};

PmCb.formatSeasonRemaining = function (remSec) {
	if (!Number.isFinite(remSec) || remSec <= 0) return '';
	const totalMin = Math.max(1, Math.floor(remSec / 60));
	const d = Math.floor(totalMin / 1440);
	const h = Math.floor((totalMin % 1440) / 60);
	const m = totalMin % 60;
	if (d > 0) return `${d}d ${h}h`;
	return `${h}h ${String(m).padStart(2, '0')}m`;
};

PmCb.sumConquestProgress = function (arr) {
	if (!Array.isArray(arr)) return 0;
	let sum = 0;
	for (const item of arr) {
		if (item && typeof item.progress === 'number') sum += item.progress;
	}
	return sum;
};

PmCb.normalizeSignalToken = function (rawVal) {
	if (typeof rawVal !== 'string') return '';
	const s = rawVal.toLowerCase().trim();
	if (s === 'focus' || s === 'focused' || s === 'target' || s === 'targeted' || s === 'attack') return 'focus';
	if (
		s === 'ignore' || s === 'ignored' || s === 'stop' ||
		s === 'dont_attack' || s === 'do_not_attack' || s === 'dontattack' ||
		s === 'avoid' || s === 'block' || s === 'blocked'
	) {
		return 'ignore';
	}
	return '';
};

PmCb.normalizeProvince = function (raw, mapId, existing, opts) {
	if (!raw || typeof raw !== 'object') return existing || null;
	const pid = Number(raw.id ?? existing?.id ?? 0) || 0;
	const meta = PmCb.getSectorMeta(mapId || PmCb.state.mapId, pid);
	const prev = existing || {};
	const ownerId = ('ownerId' in raw) ? raw.ownerId : prev.ownerId;
	const isFullDto = raw.__class__ === 'GuildBattlegroundProvince';
	const isInitialLoad = Boolean(opts && opts.isInitialLoad);
	const ownerChanged = (prev.ownerId !== undefined && ownerId !== undefined && ownerId !== prev.ownerId);

	if (ownerChanged) {
		if (PmCb.state.buildCheckedUntil) delete PmCb.state.buildCheckedUntil[pid];
		if (PmCb.state.signals) delete PmCb.state.signals[pid];
		if (typeof PmCb.onProvinceOwnerChangedForSignals === 'function') {
			PmCb.onProvinceOwnerChangedForSignals(pid);
		}
	}

	let conquestProgress;
	if (Array.isArray(raw.conquestProgress)) conquestProgress = raw.conquestProgress;
	else if (isFullDto) conquestProgress = [];
	else conquestProgress = prev.conquestProgress || [];

	const enemyHitStamps = (typeof PmCb.noteProvinceEnemyProgress === 'function')
		? PmCb.noteProvinceEnemyProgress(prev, Array.isArray(raw.conquestProgress) ? conquestProgress : null, ownerId, isInitialLoad, ownerChanged)
		: [];

	const prevSum = PmCb.sumConquestProgress(prev.conquestProgress);
	const nextSum = PmCb.sumConquestProgress(conquestProgress);
	const ownerUnchanged = (prev.ownerId === undefined || ownerId === prev.ownerId);
	const liveFightsLanding = Array.isArray(raw.conquestProgress) && ownerUnchanged && nextSum > prevSum;

	const reachedMaxProgress = Array.isArray(conquestProgress) && conquestProgress.some(
		(e) => e && typeof e.maxProgress === 'number' && e.maxProgress > 0 && typeof e.progress === 'number' && e.progress >= e.maxProgress
	);

	let lockedUntil;
	if ('lockedUntil' in raw) lockedUntil = raw.lockedUntil;
	else if (reachedMaxProgress && ownerUnchanged) lockedUntil = Math.max(Number(prev.lockedUntil) || 0, PmCb.getAccurateNowSec() + 60);
	else if (isFullDto || liveFightsLanding) lockedUntil = undefined;
	else lockedUntil = prev.lockedUntil;

	let gainAttritionChance;
	if (typeof raw.gainAttritionChance === 'number') gainAttritionChance = raw.gainAttritionChance;
	else if (ownerId !== undefined && ownerId === PmCb.state.ownParticipantId) gainAttritionChance = 0;
	else if (!isFullDto && typeof prev.gainAttritionChance === 'number') gainAttritionChance = prev.gainAttritionChance;
	else gainAttritionChance = 100;

	const totalBuildingSlots = (typeof raw.totalBuildingSlots === 'number')
		? raw.totalBuildingSlots
		: (prev.totalBuildingSlots ?? 0);

	const prevSlots = Number(prev.usedBuildingSlots) || 0;
	const prevPendingGain = Number(prev._pendingBuildGain) || 0;
	const prevConfirmedSlots = Math.max(0, prevSlots - prevPendingGain);
	const fullHasSlotStructure = isFullDto && (typeof raw.totalBuildingSlots === 'number' || Boolean(raw.isSpawnSpot));
	const hasExplicitSlotsInDto = (typeof raw.usedBuildingSlots === 'number') || Array.isArray(raw.placedBuildings) || fullHasSlotStructure;
	const wasAwaitingPostConquest = Boolean(prev._awaitingPostConquestDto);
	let usedBuildingSlots;
	let slotsSrc = prev._slotsSrc || 'odhad';
	if (typeof raw.usedBuildingSlots === 'number') {
		usedBuildingSlots = raw.usedBuildingSlots;
		slotsSrc = 'server';
	} else if (Array.isArray(raw.placedBuildings)) {
		usedBuildingSlots = raw.placedBuildings.length;
		slotsSrc = 'server';
	} else if (fullHasSlotStructure) {
		usedBuildingSlots = 0;
		slotsSrc = 'server';
	} else if (isInitialLoad || ownerChanged) {
		usedBuildingSlots = 0;
		slotsSrc = 'odhad';
	} else {
		usedBuildingSlots = prevSlots;
	}

	if (!PmCb.state._recentProvSlotSync) PmCb.state._recentProvSlotSync = {};
	const inActiveBuildOnPid = (PmCb.state.phase === 'BUILD' && PmCb.state.activeBuildTargetId === pid);
	if (isInitialLoad || ownerChanged || (wasAwaitingPostConquest && !inActiveBuildOnPid)) {
		delete PmCb.state._recentProvSlotSync[pid];
	} else if (hasExplicitSlotsInDto && usedBuildingSlots !== prevConfirmedSlots) {
		const rawDelta = usedBuildingSlots - prevConfirmedSlots;
		const netDelta = rawDelta > 0 ? Math.max(0, rawDelta - prevPendingGain) : rawDelta;
		if (netDelta !== 0) {
			PmCb.state._recentProvSlotSync[pid] = {
				at: Date.now(),
				prev: prevConfirmedSlots,
				next: usedBuildingSlots,
				delta: netDelta,
				consumed: false
			};
		}
	}

	const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : (PmCb.CAMP_MAX_SLOTS || 2);
	if (ownerChanged) {
		if (PmCb.state.ownParticipantId !== null && ownerId === PmCb.state.ownParticipantId) {
			if (PmCb.wasRecentlyFoughtProvince(pid)) {
				const wantNew = Math.min(slotCap, Number(totalBuildingSlots) || 0);
				if (!Boolean(raw.isSpawnSpot ?? prev.isSpawnSpot) && wantNew > 0 && usedBuildingSlots < wantNew) {
					if (!PmCb.state.pendingCampPids) PmCb.state.pendingCampPids = {};
					if (!PmCb.state.pendingCampPids[pid]) PmCb.state.pendingCampPids[pid] = Date.now();
				}
				if (PmCb.state.foughtPidsRecent) delete PmCb.state.foughtPidsRecent[pid];
			}
		} else {
			PmCb.clearPendingCamp(pid, false);
		}
	} else if (totalBuildingSlots <= 0 || (slotsSrc === 'server' && usedBuildingSlots >= Math.min(slotCap, totalBuildingSlots))) {
		PmCb.clearPendingCamp(pid, false);
	}

	const keepAwaitingConquestDto = wasAwaitingPostConquest && !isFullDto && !hasExplicitSlotsInDto && !ownerChanged;
	const victoryPoints = (typeof raw.victoryPoints === 'number') ? raw.victoryPoints : (Number(prev.victoryPoints) || 0);
	const victoryPointsBonus = (typeof raw.victoryPointsBonus === 'number')
		? raw.victoryPointsBonus
		: (isFullDto ? 0 : (Number(prev.victoryPointsBonus) || 0));
	const placedBuildings = Array.isArray(raw.placedBuildings)
		? raw.placedBuildings
		: ((isFullDto && usedBuildingSlots === 0) ? [] : (prev.placedBuildings || null));

	const title = (typeof raw.title === 'string' && raw.title.trim())
		? raw.title.trim()
		: (prev.title || (meta ? meta.short : ('S' + pid)));
	const isAttackBattleType = (typeof raw.isAttackBattleType === 'boolean')
		? raw.isAttackBattleType
		: Boolean(prev.isAttackBattleType);

	return {
		id: pid,
		title,
		short: meta ? meta.short : (title || ('S' + pid)),
		name: meta ? meta.name : (raw.name || title || ('Sektor ' + pid)),
		isAttackBattleType,
		ownerId,
		lockedUntil,
		gainAttritionChance,
		conquestProgress,
		_enemyHitStamps: enemyHitStamps,
		victoryPoints,
		victoryPointsBonus,
		placedBuildings,
		isSpawnSpot: Boolean(raw.isSpawnSpot ?? prev.isSpawnSpot),
		totalBuildingSlots,
		usedBuildingSlots,
		_slotsSrc: slotsSrc,
		_pendingBuildGain: hasExplicitSlotsInDto ? 0 : (Number(prev._pendingBuildGain) || 0),
		_awaitingPostConquestDto: keepAwaitingConquestDto
	};
};

PmCb.extractBattlegroundProvinceId = function (data, postData) {
	const inspectBt = (bt) => {
		if (!bt || typeof bt !== 'object') return null;
		const isBg = bt.type === 'battleground' ||
			(typeof bt.__class__ === 'string' && bt.__class__.indexOf('Battleground') >= 0);
		if (isBg) {
			return ('provinceId' in bt && bt.provinceId !== undefined && bt.provinceId !== null)
				? (Number(bt.provinceId) || 0) : 0;
		}
		if ('provinceId' in bt && bt.provinceId !== undefined && bt.provinceId !== null && PmCb.state.activeMap === 'gg') {
			return Number(bt.provinceId) || 0;
		}
		return null;
	};

	const rd = data && data.responseData;
	if (rd && typeof rd === 'object') {
		const fromResp = inspectBt(rd.battleType);
		if (fromResp !== null) return fromResp;
	}

	const scanReqArr = (arr) => {
		if (!Array.isArray(arr)) return null;
		for (const item of arr) {
			const res = inspectBt(item);
			if (res !== null) return res;
		}
		return null;
	};

	if (data && Array.isArray(data.requestData)) {
		const r1 = scanReqArr(data.requestData);
		if (r1 !== null) return r1;
	}

	const reqList = Array.isArray(postData) ? postData : (postData ? [postData] : []);
	const mth = data && data.requestMethod;
	for (const req of reqList) {
		if (!req || typeof req !== 'object') continue;
		if (req.requestClass && req.requestClass !== 'BattlefieldService') continue;
		if (mth && req.requestMethod && req.requestMethod !== mth) continue;
		const r2 = scanReqArr(req.requestData);
		if (r2 !== null) return r2;
	}
	return null;
};

PmCb.extractBuildingRpcProvinceId = function (data, postData, isWs) {
	const rd = data && data.responseData;
	if (rd && typeof rd === 'object' && typeof rd.provinceId === 'number') {
		return rd.provinceId;
	}
	if (data && Array.isArray(data.requestData) && typeof data.requestData[0] === 'number') {
		return data.requestData[0];
	}
	const reqList = Array.isArray(postData) ? postData : (postData ? [postData] : []);
	const mth = data && data.requestMethod;
	for (const req of reqList) {
		if (!req || typeof req !== 'object') continue;
		if (req.requestClass && String(req.requestClass).indexOf('Building') < 0) continue;
		if (mth && req.requestMethod && req.requestMethod !== mth) continue;
		if (Array.isArray(req.requestData) && typeof req.requestData[0] === 'number') {
			return req.requestData[0];
		}
	}
	if (!isWs && PmCb.state.activeBuildTargetId !== null && PmCb.state.activeBuildTargetId !== undefined) {
		return Number(PmCb.state.activeBuildTargetId);
	}
	if (!isWs && rd && typeof rd === 'object' && Array.isArray(rd.availableBuildings)) {
		return 0;
	}
	return null;
};

PmCb.handleBuildingServiceEvent = function (data, postData, isWs) {
	if (!data) return;
	const mth = String(data.requestMethod || '').toLowerCase();
	const rd = (data.responseData !== undefined) ? data.responseData : (isWs ? data : undefined);
	const pid = PmCb.extractBuildingRpcProvinceId(data, postData, isWs);

	if (PmCb.isRpcErrorPayload(rd)) {
		if (pid !== null) PmCb.markBuildChecked(pid, 240000);
		if (PmCb.state.phase === 'BUILD' && typeof PmCb.finishActiveBuild === 'function') {
			PmCb.finishActiveBuild('CHYBA_STAVBY');
		}
		return;
	}

	if (pid !== null && rd && typeof rd === 'object' && !Array.isArray(rd) && Array.isArray(rd.availableBuildings)) {
		if (typeof PmCb.ingestSectorBuildingsCatalog === 'function') {
			PmCb.ingestSectorBuildingsCatalog(pid, rd);
		}
	}
	const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : (PmCb.CAMP_MAX_SLOTS || 2);

	const prov = (pid !== null) ? PmCb.state.provinces[pid] : null;
	if (prov) {
		const prevSlotsBefore = Number(prov.usedBuildingSlots) || 0;
		const prevPendingBefore = Number(prov._pendingBuildGain) || 0;
		const prevConfirmedBefore = Math.max(0, prevSlotsBefore - prevPendingBefore);
		const wasAwaitingBefore = Boolean(prov._awaitingPostConquestDto);
		let hasExplicitSlots = false;
		const isCatalogArr = Array.isArray(rd) && rd.some((x) => x && typeof x === 'object' && ('costs' in x || 'buildingCosts' in x || 'time' in x));
		if (Array.isArray(rd) && !isCatalogArr && mth.indexOf('placed') >= 0) {
			prov.usedBuildingSlots = rd.length;
			prov._slotsSrc = 'server';
			hasExplicitSlots = true;
		} else if (rd && typeof rd === 'object' && !Array.isArray(rd)) {
			if (typeof rd.usedBuildingSlots === 'number') {
				prov.usedBuildingSlots = rd.usedBuildingSlots;
				prov._slotsSrc = 'server';
				hasExplicitSlots = true;
			} else if (Array.isArray(rd.placedBuildings)) {
				prov.usedBuildingSlots = rd.placedBuildings.length;
				prov._slotsSrc = 'server';
				hasExplicitSlots = true;
			} else if (Array.isArray(rd.availableBuildings) || Array.isArray(rd.buildings)) {
				prov.usedBuildingSlots = 0;
				prov._slotsSrc = 'server';
				hasExplicitSlots = true;
			}
		}
		if (!PmCb.state._recentBuildRpc) PmCb.state._recentBuildRpc = {};
		if (!PmCb.state._recentProvSlotSync) PmCb.state._recentProvSlotSync = {};
		const nowMs = Date.now();
		if (hasExplicitSlots) {
			const inActiveBuildHere = (PmCb.state.phase === 'BUILD' && PmCb.state.activeBuildTargetId === pid);
			if (!wasAwaitingBefore || inActiveBuildHere) {
				const rawDelta = prov.usedBuildingSlots - prevConfirmedBefore;
				const netDelta = rawDelta > 0 ? Math.max(0, rawDelta - prevPendingBefore) : rawDelta;
				if (netDelta !== 0) {
					PmCb.state._recentProvSlotSync[pid] = {
						at: nowMs,
						prev: prevConfirmedBefore,
						next: prov.usedBuildingSlots,
						delta: netDelta,
						consumed: false
					};
				}
			}
			prov._awaitingPostConquestDto = false;
			prov._pendingBuildGain = 0;
		}

		const isPlaceAction = (mth.indexOf('place') >= 0 || mth.indexOf('build') >= 0 || mth.indexOf('construct') >= 0) &&
			mth.indexOf('get') < 0 && mth.indexOf('cancel') < 0 && mth.indexOf('remove') < 0;
		const isRemoveAction = mth.indexOf('remove') >= 0 || mth.indexOf('delete') >= 0 || mth.indexOf('cancel') >= 0 || mth.indexOf('sell') >= 0;

		const chan = isWs ? 'ws' : 'http';

		if (isPlaceAction && (!isWs || hasExplicitSlots)) {
			const bKey = (rd && typeof rd === 'object' && !Array.isArray(rd) && (rd.slotId !== undefined || rd.id !== undefined))
				? String(rd.slotId ?? rd.id)
				: '';
			const syncEvt = PmCb.state._recentProvSlotSync[pid];
			const hasUnconsumedProvGain = !hasExplicitSlots && Boolean(
				syncEvt &&
				!syncEvt.consumed &&
				syncEvt.delta > 0 &&
				(nowMs - syncEvt.at) < 2500
			);
			const prevEvt = PmCb.state._recentBuildRpc[pid];
			const dt = prevEvt ? (nowMs - prevEvt.at) : 999999;
			const isEchoDup = !hasUnconsumedProvGain && !hasExplicitSlots && Boolean(
				prevEvt &&
				prevEvt.kind === 'place' && (
					(bKey && prevEvt.bKey && bKey === prevEvt.bKey && dt < 2500) ||
					dt < 420
				)
			);

			if (!isEchoDup) {
				if (hasUnconsumedProvGain) {
					syncEvt.delta -= 1;
					if (syncEvt.delta <= 0) syncEvt.consumed = true;
				} else if (!hasExplicitSlots) {
					const maxCap = Math.max(slotCap, Number(prov.totalBuildingSlots) || 2);
					prov.usedBuildingSlots = Math.min(maxCap, (Number(prov.usedBuildingSlots) || 0) + 1);
					prov._pendingBuildGain = (Number(prov._pendingBuildGain) || 0) + 1;
					prov._slotsSrc = 'odhad';
				}
				if (!isWs && typeof PmCb.onCampBuildingPlaced === 'function') {
					let placedBid = '';
					if (data && Array.isArray(data.requestData) && typeof data.requestData[1] === 'string') {
						placedBid = data.requestData[1];
					} else if (postData) {
						const rqList = Array.isArray(postData) ? postData : [postData];
						const rqMatch = rqList.find((r) => r && Array.isArray(r.requestData) && typeof r.requestData[1] === 'string');
						if (rqMatch) placedBid = rqMatch.requestData[1];
					}
					PmCb.onCampBuildingPlaced(pid, placedBid, rd);
				}
				PmCb.state.sessionCampsBuilt = (PmCb.state.sessionCampsBuilt || 0) + 1;
				if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
				PmCb.state._recentBuildRpc[pid] = {
					at: nowMs,
					chan,
					kind: 'place',
					bKey,
					slots: prov.usedBuildingSlots
				};
			}

			const want = Math.min(slotCap, Number(prov.totalBuildingSlots) || 0);
			if (want > 0 && prov.usedBuildingSlots >= want && prov._slotsSrc === 'server') {
				PmCb.markBuildChecked(pid, 300000);
				if (PmCb.state.phase === 'BUILD' && PmCb.state.activeBuildTargetId === pid && typeof PmCb.finishActiveBuild === 'function') {
					PmCb.finishActiveBuild('OBLEH_' + prov.short);
					return;
				}
			}
		} else if (isRemoveAction && (!isWs || hasExplicitSlots)) {
			const syncRem = PmCb.state._recentProvSlotSync[pid];
			const hasUnconsumedProvLoss = Boolean(
				syncRem &&
				!syncRem.consumed &&
				syncRem.delta < 0 &&
				(nowMs - syncRem.at) < 2500
			);
			const prevRem = PmCb.state._recentBuildRpc[pid];
			const dtRem = prevRem ? (nowMs - prevRem.at) : 999999;
			const isRemDup = !hasUnconsumedProvLoss && !hasExplicitSlots && Boolean(
				prevRem &&
				prevRem.kind === 'remove' &&
				dtRem < 420
			);
			if (!isRemDup) {
				if (hasUnconsumedProvLoss) {
					syncRem.delta += 1;
					if (syncRem.delta >= 0) syncRem.consumed = true;
				} else if (!hasExplicitSlots) {
					prov.usedBuildingSlots = Math.max(0, (Number(prov.usedBuildingSlots) || 1) - 1);
					prov._pendingBuildGain = 0;
					prov._slotsSrc = 'odhad';
				}
				PmCb.state._recentBuildRpc[pid] = {
					at: nowMs,
					chan,
					kind: 'remove',
					bKey: '',
					slots: prov.usedBuildingSlots
				};
			}
			if (PmCb.state.buildCheckedUntil) delete PmCb.state.buildCheckedUntil[pid];
		} else if (hasExplicitSlots) {
			const want = Math.min(slotCap, Number(prov.totalBuildingSlots) || 0);
			if (want > 0 && prov.usedBuildingSlots >= want) {
				PmCb.markBuildChecked(pid, 300000);
				if (PmCb.state.phase === 'BUILD' && PmCb.state.activeBuildTargetId === pid && typeof PmCb.finishActiveBuild === 'function') {
					PmCb.finishActiveBuild('OBLEH_' + prov.short);
					return;
				}
			}
		}
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	}

	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.lockAndSkipActiveProvince = function (reasonCode, explicitPid) {
	const pid = (explicitPid !== undefined && explicitPid !== null)
		? (Number(explicitPid) || 0)
		: (PmCb.state.activeTargetId ?? PmCb.state.engagedProvinceId ?? PmCb.state.manualProvinceId ?? PmCb.state.lastPreviewProvinceId);

	if (pid !== null && pid !== undefined && PmCb.state.provinces[pid]) {
		const minLock = PmCb.getAccurateNowSec() + 45;
		if ((PmCb.state.provinces[pid].lockedUntil || 0) < minLock) {
			PmCb.state.provinces[pid].lockedUntil = minLock;
		}
	}
	if (PmCb.state.armed) PmCb.triggerCloseAndNext(reasonCode || 'SEKTOR_ZAMCEN');
};

PmCb.isRpcErrorPayload = function (rd) {
	if (!rd || typeof rd !== 'object') return false;
	if (rd.__class__ === 'Error' || rd.__class__ === 'Exception') return true;
	if (typeof rd.error_code === 'number' && rd.error_code !== 0) return true;
	return Boolean(rd.error || rd.exception);
};

PmCb.reactIfActiveSignalBlocked = function () {
	if (!PmCb.state.armed) return;
	const activePid = PmCb.state.activeTargetId ?? PmCb.state.engagedProvinceId ?? PmCb.state.manualProvinceId;
	if (activePid === null || activePid === undefined) return;

	const isManual = (PmCb.state.manualProvinceId === activePid);
	const chk = PmCb.checkProvinceEligibility(activePid, null, { allowWithoutFocus: isManual || PmCb.settings.fightUnmarked });
	if (!chk.ok) {
		if (PmCb.state.phase === 'FIGHT' || PmCb.state.phase === 'OPEN') {
			PmCb.triggerCloseAndNext(chk.code);
		} else if (PmCb.state.phase === 'PREP') {
			PmCb.state.activeTargetId = null;
			PmCb.state.phase = 'SCANNING';
		}
	}
};

PmCb.isRecentlyClosedPid = function (pid) {
	return pid !== null &&
		pid !== undefined &&
		PmCb.state.lastClosedPid !== undefined &&
		PmCb.state.lastClosedPid !== null &&
		pid === PmCb.state.lastClosedPid &&
		(Date.now() - (PmCb.state.lastClosedAt || 0)) < 3200 &&
		pid !== PmCb.state.activeTargetId;
};

PmCb.collectIdListAsSignal = function (idArr, sigType, outMap) {
	if (!Array.isArray(idArr)) return;
	for (const rawId of idArr) {
		const spid = Number((rawId && typeof rawId === 'object') ? (rawId.provinceId ?? rawId.id ?? 0) : rawId);
		if (Number.isFinite(spid) && spid >= 0) {
			outMap[spid] = sigType;
		}
	}
};

PmCb.collectSignalCollection = function (col, outMap) {
	if (!col) return;
	if (Array.isArray(col)) {
		for (const sig of col) {
			if (!sig || typeof sig !== 'object') continue;
			const spid = Number(sig.provinceId ?? sig.province?.id ?? sig.id ?? 0) || 0;
			const rawVal = sig.signal ?? sig.type ?? ((sig.ignored || sig.isIgnored) ? 'ignore' : ((sig.focused || sig.isFocused) ? 'focus' : ''));
			const sType = PmCb.normalizeSignalToken(rawVal);
			if (sType) outMap[spid] = sType;
		}
	} else if (typeof col === 'object') {
		if (Array.isArray(col.ignoredProvinces) || Array.isArray(col.focusedProvinces) || Array.isArray(col.ignored) || Array.isArray(col.focused)) {
			PmCb.collectIdListAsSignal(col.focusedProvinces || col.focused, 'focus', outMap);
			PmCb.collectIdListAsSignal(col.ignoredProvinces || col.ignored, 'ignore', outMap);
			return;
		}
		for (const [k, val] of Object.entries(col)) {
			const spid = Number(val?.provinceId ?? k);
			if (!Number.isFinite(spid)) continue;
			const rawVal = (typeof val === 'string')
				? val
				: (val?.signal ?? val?.type ?? ((val?.ignored || val?.isIgnored) ? 'ignore' : ((val?.focused || val?.isFocused) ? 'focus' : '')));
			const sType = PmCb.normalizeSignalToken(rawVal);
			if (sType) outMap[spid] = sType;
		}
	}
};

PmCb.ingestBattleground = function (bg) {
	if (!bg || !bg.map) return;
	PmCb.ingestSeasonEndFromDto(bg);
	const mapId = bg.map.id || PmCb.state.mapId;
	PmCb.state.mapId = mapId;
	PmCb.state.activeMap = 'gg';
	if (typeof PmCb.disarmHammerBoxSuppression === 'function') {
		PmCb.disarmHammerBoxSuppression();
	}

	const fh = (typeof FH !== 'undefined') ? FH : window.FH;
	let ownPid = bg.currentParticipantId ?? bg.currentParticipant?.participantId;
	if (ownPid === undefined && Array.isArray(bg.battlegroundParticipants)) {
		const ownIdx = bg.battlegroundParticipants.findIndex((p) => p && p.clan && fh?.Guild?.ID !== undefined && p.clan.id === fh.Guild.ID);
		if (ownIdx >= 0) ownPid = bg.battlegroundParticipants[ownIdx].participantId ?? ownIdx;
	}
	if (ownPid !== undefined) PmCb.state.ownParticipantId = ownPid;

	const nextProvs = {};
	const rawProvs = Array.isArray(bg.map.provinces) ? bg.map.provinces : [];
	for (let i = 0; i < rawProvs.length; i++) {
		const rp = rawProvs[i];
		if (!rp) continue;
		const pid = (rp.id !== undefined) ? (Number(rp.id) || 0) : i;
		const withId = (rp.id !== undefined) ? rp : Object.assign({ id: pid }, rp);
		nextProvs[pid] = PmCb.normalizeProvince(withId, mapId, PmCb.state.provinces[pid], { isInitialLoad: true });
	}
	PmCb.state.provinces = nextProvs;
	if (typeof PmCb.rebuildCbGuildsIndex === 'function') {
		PmCb.rebuildCbGuildsIndex(Array.isArray(bg.battlegroundParticipants) ? bg.battlegroundParticipants : []);
	}

	const nextSignals = {};
	PmCb.collectSignalCollection(bg.signals, nextSignals);
	PmCb.collectSignalCollection(bg.provinceSignals, nextSignals);
	PmCb.collectSignalCollection(bg, nextSignals);
	PmCb.collectSignalCollection(bg.currentParticipant?.signals, nextSignals);
	PmCb.collectSignalCollection(bg.currentParticipant, nextSignals);
	PmCb.collectSignalCollection(bg.playerParticipant?.signals, nextSignals);

	if (Array.isArray(bg.battlegroundParticipants)) {
		const ownPart = bg.battlegroundParticipants.find((p, idx) => p && (p.participantId ?? idx) === PmCb.state.ownParticipantId);
		if (ownPart) {
			PmCb.collectSignalCollection(ownPart.signals, nextSignals);
			PmCb.collectSignalCollection(ownPart, nextSignals);
		}
	}
	for (let i = 0; i < rawProvs.length; i++) {
		const rp = rawProvs[i];
		if (!rp) continue;
		const spid = (rp.id !== undefined) ? (Number(rp.id) || 0) : i;
		const rawVal = rp.signal ?? rp.provinceSignal ?? ((rp.ignored || rp.isIgnored) ? 'ignore' : ((rp.focused || rp.isFocused) ? 'focus' : ''));
		const sType = PmCb.normalizeSignalToken(rawVal);
		if (sType) nextSignals[spid] = sType;
	}
	const hadBootstrappedSignals = Boolean(PmCb.state._signalsBootstrapped && PmCb.state._signalsMapId === mapId);
	const prevSignalsSnap = Object.assign({}, PmCb.state.signals || {});
	PmCb.state.signals = nextSignals;
	PmCb.state._signalsBootstrapped = true;
	PmCb.state._signalsMapId = mapId;
	if (typeof PmCb.reconcileSignalsSnapshot === 'function') {
		PmCb.reconcileSignalsSnapshot(prevSignalsSnap, nextSignals, !hadBootstrappedSignals);
	}

	if (typeof bg.endsAt === 'number' && bg.endsAt > 0 && typeof PmCb.syncSeasonStatsBoundary === 'function') {
		PmCb.syncSeasonStatsBoundary(bg.endsAt);
	} else if (PmCb.state.serverSeasonEndSec && typeof PmCb.syncSeasonStatsBoundary === 'function') {
		PmCb.syncSeasonStatsBoundary(PmCb.state.serverSeasonEndSec);
	}

	if (typeof bg.activeTrial === 'number' && bg.activeTrial >= 1) {
		PmCb.state.activeTrial = bg.activeTrial;
	}
	if (typeof bg.selectedTrial === 'number' && bg.selectedTrial >= 1) {
		PmCb.state.selectedTrial = bg.selectedTrial;
	}

	if (bg.playerParticipant) PmCb.ingestPlayerParticipant(bg.playerParticipant);
	else if (bg.currentPlayerParticipant) PmCb.ingestPlayerParticipant(bg.currentPlayerParticipant);
	if (PmCb.state.selectedTrial === null && PmCb.state.activeTrial !== null) {
		PmCb.state.selectedTrial = PmCb.state.activeTrial;
	}

	if (PmCb.state.phase !== 'STOPPED' && !PmCb.state.userPaused) PmCb.state.armed = true;
	if (typeof PmCb.updateHqVpPctFromProvinces === 'function') PmCb.updateHqVpPctFromProvinces();
	if (typeof PmCb.rebuildCbGuildsIndex === 'function' && (!PmCb.state.cbGuilds || PmCb.state.cbGuilds.some((g) => g.spawnId === null))) {
		PmCb.rebuildCbGuildsIndex();
	}
	PmCb.reactIfActiveSignalBlocked();
	PmCb.evaluateAutopilot();
	if (typeof PmCb.updatePanelVisibility === 'function') PmCb.updatePanelVisibility();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.ingestPlayerParticipant = function (pp) {
	if (!pp || typeof pp !== 'object') return;
	if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
	let changed = false;
	if (typeof pp.activeTrial === 'number' && pp.activeTrial !== PmCb.state.activeTrial) {
		const prevActive = PmCb.state.activeTrial;
		PmCb.state.activeTrial = pp.activeTrial;
		if (PmCb.state.selectedTrial === null || PmCb.state.selectedTrial === prevActive) {
			PmCb.state.selectedTrial = pp.activeTrial;
		}
		changed = true;
	}
	if (typeof pp.selectedTrial === 'number' && pp.selectedTrial >= 1 && pp.selectedTrial !== PmCb.state.selectedTrial) {
		PmCb.state.selectedTrial = pp.selectedTrial;
		changed = true;
	}
	const isFullDto = pp.__class__ === 'GuildBattlegroundPlayerParticipant';
	const isParticipantLike = isFullDto || typeof pp.activeTrial === 'number' || 'isActive' in pp || 'lastTimeReset' in pp;

	let level = null;
	if (typeof pp.attrition === 'number') level = pp.attrition;
	else if (pp.attrition && typeof pp.attrition === 'object') level = (typeof pp.attrition.level === 'number') ? pp.attrition.level : 0;
	else if (isFullDto || (isParticipantLike && PmCb.state.attrition === null)) level = 0;

	if (level !== null && Number.isFinite(level) && level !== PmCb.state.attrition) {
		PmCb.state.attrition = level;
		changed = true;
	}
	if (changed) {
		PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	}
};

PmCb.captureSelectTrialRequestBody = function (rawBody) {
	try {
		let txt = '';
		if (typeof rawBody === 'string') {
			if (rawBody.indexOf('selectTrial') < 0) return;
			txt = rawBody;
		} else if (rawBody && (rawBody instanceof ArrayBuffer || ArrayBuffer.isView(rawBody))) {
			const byteLen = rawBody.byteLength || 0;
			if (byteLen <= 0 || byteLen > 32768) return;
			txt = new TextDecoder().decode(rawBody);
			if (txt.indexOf('selectTrial') < 0) return;
		} else {
			return;
		}
		const arr = JSON.parse(txt);
		const list = Array.isArray(arr) ? arr : [arr];
		for (const req of list) {
			if (req && req.requestMethod === 'selectTrial') {
				PmCb._lastSelectTrialReq = {
					at: Date.now(),
					args: Array.isArray(req.requestData) ? req.requestData : []
				};
			}
		}
	} catch (_) {}
};

PmCb.installSelectTrialBodySniffer = function () {
	if (PmCb._selectTrialBodySnifferInstalled) return;
	PmCb._selectTrialBodySnifferInstalled = true;
	try {
		if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype) {
			const origSend = XMLHttpRequest.prototype.send;
			XMLHttpRequest.prototype.send = function (body) {
				if (body) PmCb.captureSelectTrialRequestBody(body);
				return origSend.apply(this, arguments);
			};
		}
		if (typeof window.fetch === 'function') {
			const origFetch = window.fetch;
			window.fetch = function (url, opts) {
				if (opts && opts.body) PmCb.captureSelectTrialRequestBody(opts.body);
				return origFetch.apply(this, arguments);
			};
		}
	} catch (_) {}
};

PmCb.handleSelectTrialEvent = function (data, postData) {
	if (!data) return;
	const rd = data.responseData;
	if (PmCb.isRpcErrorPayload(rd)) return;

	if (rd && typeof rd === 'object') {
		if (typeof rd.activeTrial === 'number' && rd.activeTrial >= 1) {
			PmCb.state.activeTrial = rd.activeTrial;
		}
		if (typeof rd.selectedTrial === 'number' && rd.selectedTrial >= 1) {
			PmCb.state.selectedTrial = rd.selectedTrial;
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
			return;
		}
	}

	let reqArgs = (data && Array.isArray(data.requestData)) ? data.requestData : null;
	if (!reqArgs && postData) {
		const reqList = Array.isArray(postData) ? postData : [postData];
		const match = reqList.find((r) => r && r.requestMethod === 'selectTrial');
		if (match && Array.isArray(match.requestData)) reqArgs = match.requestData;
	}
	if (!reqArgs && PmCb._lastSelectTrialReq && (Date.now() - PmCb._lastSelectTrialReq.at) < 5000) {
		reqArgs = PmCb._lastSelectTrialReq.args;
	}

	if (Array.isArray(reqArgs)) {
		const first = reqArgs[0];
		const rawVal = (first && typeof first === 'object')
			? (first.trial ?? first.selectedTrial ?? first.trialId ?? first.level ?? first.id)
			: first;
		const num = Number(rawVal);
		if (rawVal !== null && rawVal !== undefined && rawVal !== '' && rawVal !== false && Number.isFinite(num) && num >= 1 && num <= 50) {
			PmCb.state.selectedTrial = Math.round(num);
		} else {
			PmCb.state.selectedTrial = PmCb.state.activeTrial;
		}
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	}
};

PmCb.ingestPlayerLeaderboard = function (arr) {
	if (!Array.isArray(arr) || arr.length === 0) return;
	const fh = (typeof FH !== 'undefined') ? FH : window.FH;
	const knownId = Number(
		PmCb.state.ownPlayerId ||
		fh?.Player?.ID ||
		fh?.Player?.id ||
		fh?.MainParser?.Player?.ID ||
		window.CurrentPlayerID ||
		0
	) || 0;
	const knownName = String(fh?.Player?.Name || fh?.Player?.name || '').trim();

	let ownEntry = null;
	if (knownId > 0) {
		ownEntry = arr.find((e) => e && Number(e.player?.player_id) === knownId) || null;
	}
	if (!ownEntry && knownName) {
		ownEntry = arr.find((e) => e && String(e.player?.name || '').trim() === knownName) || null;
	}
	if (!ownEntry && typeof PmCb.state.attrition === 'number' && PmCb.state.attrition > 0) {
		const byAtt = arr.filter((e) => e && typeof e.attrition === 'number' && e.attrition === PmCb.state.attrition);
		if (byAtt.length === 1) {
			ownEntry = byAtt[0];
		}
	}
	if (!ownEntry) return;

	const pid = Number(ownEntry.player?.player_id) || 0;
	if (pid > 0) PmCb.state.ownPlayerId = pid;
	if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
	if (typeof ownEntry.battlesWon === 'number' && Number.isFinite(ownEntry.battlesWon) && ownEntry.battlesWon >= 0) {
		PmCb.state.seasonFights = ownEntry.battlesWon;
		if (typeof PmCb.reconcileTodayFromSeasonFights === 'function') {
			PmCb.reconcileTodayFromSeasonFights();
		}
	}
	if (typeof ownEntry.rank === 'number' && Number.isFinite(ownEntry.rank) && ownEntry.rank > 0) {
		PmCb.state.playerRank = ownEntry.rank;
	}
	if (typeof ownEntry.attrition === 'number' && Number.isFinite(ownEntry.attrition) && ownEntry.attrition >= 0) {
		PmCb.state.attrition = ownEntry.attrition;
	}
	if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.ingestProvincesArray = function (arr) {
	if (!Array.isArray(arr) || arr.length === 0) return;
	const mapId = PmCb.state.mapId;
	for (const item of arr) {
		if (!item || typeof item !== 'object') continue;
		const pid = Number(item.id ?? 0) || 0;
		const updated = PmCb.normalizeProvince(item, mapId, PmCb.state.provinces[pid]);
		PmCb.state.provinces[pid] = updated;
		if ('signal' in item || 'provinceSignal' in item || 'ignored' in item || 'focused' in item || 'isIgnored' in item || 'isFocused' in item) {
			const prevSig = PmCb.state.signals[pid] || '';
			const rawVal = item.signal ?? item.provinceSignal ?? ((item.ignored || item.isIgnored) ? 'ignore' : ((item.focused || item.isFocused) ? 'focus' : ''));
			const sType = PmCb.normalizeSignalToken(rawVal);
			if (sType && sType !== prevSig) {
				PmCb.state.signals[pid] = sType;
				if (typeof PmCb.onNetworkSignalChanged === 'function') {
					PmCb.onNetworkSignalChanged(pid, prevSig, sType);
				}
			}
		}
	}
	if (typeof PmCb.updateHqVpPctFromProvinces === 'function') PmCb.updateHqVpPctFromProvinces();
	if (typeof PmCb.rebuildCbGuildsIndex === 'function' && (!PmCb.state.cbGuilds || PmCb.state.cbGuilds.some((g) => g.spawnId === null))) {
		PmCb.rebuildCbGuildsIndex();
	}
	PmCb.reactIfActiveSignalBlocked();
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.applyOneSignalDto = function (dto, methodHint) {
	const mLow = String(methodHint || '').toLowerCase();
	if (typeof dto === 'number' && Number.isFinite(dto)) {
		const prevSigNum = PmCb.state.signals[dto] || '';
		if (mLow.indexOf('remove') >= 0 || mLow.indexOf('delete') >= 0 || mLow.indexOf('clear') >= 0) {
			delete PmCb.state.signals[dto];
		} else if (mLow.indexOf('ignore') >= 0) {
			PmCb.state.signals[dto] = 'ignore';
		} else if (mLow.indexOf('focus') >= 0) {
			PmCb.state.signals[dto] = 'focus';
		}
		const nextSigNum = PmCb.state.signals[dto] || '';
		if (prevSigNum !== nextSigNum && typeof PmCb.onNetworkSignalChanged === 'function') {
			PmCb.onNetworkSignalChanged(dto, prevSigNum, nextSigNum);
		}
		return;
	}
	if (!dto || typeof dto !== 'object') return;
	if (dto.action === 'province_conquered') {
		PmCb.applyProvinceConqueredDto(dto);
		return;
	}
	if (dto.participantId !== undefined && PmCb.state.ownParticipantId !== null && dto.participantId !== PmCb.state.ownParticipantId) {
		return;
	}
	const clsStr = (typeof dto.__class__ === 'string') ? dto.__class__ : '';
	const hasSigField = (
		'signal' in dto || 'type' in dto ||
		'ignored' in dto || 'focused' in dto ||
		'isIgnored' in dto || 'isFocused' in dto ||
		dto.removed === true ||
		(/Signal$/i.test(clsStr) && !/Signals$/i.test(clsStr))
	);
	const isSigObj = hasSigField || clsStr.indexOf('Signal') >= 0 || 'provinceId' in dto || mLow.indexOf('signal') >= 0;
	if (!isSigObj) return;

	// FoE serializer vynechava provinceId: 0 (A1:M na Sopce, X1X na Vodopadu).
	const pid = Number(dto.provinceId ?? dto.province?.id ?? dto.id ?? (hasSigField ? 0 : -1));
	if (!Number.isFinite(pid) || pid < 0) return;

	const prevSig = PmCb.state.signals[pid] || '';
	const rawVal = dto.signal ?? dto.type ?? ((dto.ignored === true || dto.isIgnored === true) ? 'ignore' : ((dto.focused === true || dto.isFocused === true) ? 'focus' : ''));
	const sType = PmCb.normalizeSignalToken(rawVal);

	if (mLow.indexOf('remove') >= 0 || mLow.indexOf('delete') >= 0 || mLow.indexOf('clear') >= 0 || dto.removed === true) {
		delete PmCb.state.signals[pid];
	} else if (sType) {
		PmCb.state.signals[pid] = sType;
	} else {
		delete PmCb.state.signals[pid];
	}
	const nextSig = PmCb.state.signals[pid] || '';
	if (prevSig !== nextSig && typeof PmCb.onNetworkSignalChanged === 'function') {
		PmCb.onNetworkSignalChanged(pid, prevSig, nextSig);
	}
};

PmCb.ingestSignalUpdate = function (sigData, methodHint) {
	if (sigData === undefined || sigData === null) return;
	const mLow = String(methodHint || '').toLowerCase();
	const prevSnap = Object.assign({}, PmCb.state.signals || {});

	if (typeof sigData === 'number') {
		PmCb.applyOneSignalDto(sigData, methodHint);
	} else if (Array.isArray(sigData)) {
		// PHP backend FoE vraci u void HTTP volani (updateSignal/setSignal) prazdne pole [] — NIKDY nesmi vymazat znamou mapu znacek!
		if (sigData.length === 0) return;
		for (const item of sigData) {
			PmCb.applyOneSignalDto(item, methodHint || 'updateSignal');
		}
	} else if (typeof sigData === 'object') {
		if (sigData.action === 'province_conquered') {
			PmCb.applyProvinceConqueredDto(sigData);
			PmCb.reactIfActiveSignalBlocked();
			PmCb.evaluateAutopilot();
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
			return;
		}
		if (sigData.participantId !== undefined && PmCb.state.ownParticipantId !== null && sigData.participantId !== PmCb.state.ownParticipantId) {
			return;
		}
		const isFullGetSignals = (
			mLow.indexOf('get') >= 0 &&
			mLow.indexOf('update') < 0 &&
			mLow.indexOf('set') < 0 &&
			mLow.indexOf('remove') < 0
		);
		if (Array.isArray(sigData.signals)) {
			if (isFullGetSignals) {
				PmCb.state.signals = {};
				for (const item of sigData.signals) PmCb.applyOneSignalDto(item, 'getSignals');
				if (typeof PmCb.reconcileSignalsSnapshot === 'function') {
					PmCb.reconcileSignalsSnapshot(prevSnap, PmCb.state.signals, false);
				}
			} else {
				for (const item of sigData.signals) PmCb.applyOneSignalDto(item, methodHint || 'updateSignal');
			}
		} else if (
			Array.isArray(sigData.ignoredProvinces) ||
			Array.isArray(sigData.focusedProvinces) ||
			Array.isArray(sigData.ignored) ||
			Array.isArray(sigData.focused)
		) {
			const nextMap = {};
			PmCb.collectSignalCollection(sigData, nextMap);
			PmCb.state.signals = nextMap;
			if (typeof PmCb.reconcileSignalsSnapshot === 'function') {
				PmCb.reconcileSignalsSnapshot(prevSnap, nextMap, false);
			}
		} else if (
			!('provinceId' in sigData) && !('id' in sigData) && !('signal' in sigData) && !('type' in sigData) && !('action' in sigData) &&
			isFullGetSignals && (typeof sigData.__class__ === 'string' && /Signals$/i.test(sigData.__class__))
		) {
			const nextMap = {};
			PmCb.collectSignalCollection(sigData, nextMap);
			PmCb.state.signals = nextMap;
			if (typeof PmCb.reconcileSignalsSnapshot === 'function') {
				PmCb.reconcileSignalsSnapshot(prevSnap, nextMap, false);
			}
		} else {
			PmCb.applyOneSignalDto(sigData, methodHint || 'updateSignal');
		}
	}
	PmCb.reactIfActiveSignalBlocked();
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.syncFromForgeHammerGlobals = function () {
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		if (fh && fh.ActiveMap) PmCb.state.activeMap = fh.ActiveMap;
		const gf = (typeof GuildFights !== 'undefined') ? GuildFights : window.GuildFights;
		if (gf && gf.MapData) {
			if (!PmCb.state.serverSeasonEndSec) PmCb.ingestSeasonEndFromDto(gf.MapData);
			if (gf.MapData.map && !PmCb.state.mapId) PmCb.ingestBattleground(gf.MapData);
		}
		if (typeof PmCb.seedCbChatFromForgeHammer === 'function') {
			PmCb.seedCbChatFromForgeHammer();
		}
	} catch (_) {}
};

PmCb.handleArmyPreviewRpc = function (data, postData) {
	const rd = (data && data.responseData) || {};
	const previewPid = PmCb.extractBattlegroundProvinceId(data, postData);

	if (PmCb.isRpcErrorPayload(rd)) {
		if (PmCb.state.activeMap === 'gg') PmCb.lockAndSkipActiveProvince('SEKTOR_ZAMCEN', previewPid);
		return;
	}
	if (PmCb.isRecentlyClosedPid(previewPid)) return;

	if (PmCb.state.activeMap === 'gg') {
		PmCb.state.lastPreviewProvinceId = previewPid;
		PmCb.state.lastPreviewAt = Date.now();
	}
	if (!PmCb.state.armed || PmCb.state.activeMap !== 'gg') return;

	if (typeof PmCb.enforceSeasonEndCampCutoff === 'function') {
		PmCb.enforceSeasonEndCampCutoff();
	}

	if (!PmCb.settings.ignoreLimits && PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition) {
		if (PmCb.settings.autoBuildCamps) {
			if (PmCb.state.phase !== 'CLOSING' && PmCb.state.phase !== 'BUILD') {
				PmCb.triggerCloseAndNext(`OSLABENI_${PmCb.state.attrition}`);
			}
		} else {
			PmCb.disarmWithStop(`OSLABENI_${PmCb.state.attrition}`);
		}
		return;
	}

	if (PmCb.state.phase === 'OPEN' && PmCb.state.activeTargetId !== null) {
		const targetPid = (previewPid !== null) ? previewPid : PmCb.state.activeTargetId;
		const check = PmCb.checkProvinceEligibility(targetPid, null, { allowWithoutFocus: Boolean(PmCb.settings.fightUnmarked) });

		if (!check.ok) {
			if (previewPid !== null && previewPid !== PmCb.state.activeTargetId) {
				PmCb.state.misclickCount = (PmCb.state.misclickCount || 0) + 1;
				if (PmCb.state.misclickCount >= 3) {
					const sLbl = PmCb.state.provinces[previewPid]?.short || ('ID ' + previewPid);
					PmCb.disarmWithStop(`SPATNY_SEKTOR_${previewPid}`, `STOP: 3× se otevřel jiný sektor (${sLbl}) — uprav kalibraci!`);
					return;
				}
				PmCb.triggerCloseAndNext(`JINY_SEKTOR_${previewPid}`);
				return;
			}
			PmCb.triggerCloseAndNext(check.code);
			return;
		}

		PmCb.state.misclickCount = 0;
		PmCb.state.manualProvinceId = null;
		PmCb.state.pendingManualDetect = false;
		PmCb.noteFoughtProvince(targetPid);
		PmCb.state.activeTargetId = targetPid;
		PmCb.state.engagedProvinceId = targetPid;
		PmCb.state.phase = 'FIGHT';
		PmCb.state.fightEnteredAt = Date.now();
		PmCb.state.lastBattleAt = 0;
		PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
		return;
	}

	if (PmCb.state.phase !== 'CLOSING' && PmCb.state.phase !== 'BUILD') {
		if ((Date.now() - (PmCb.state.lastAutoActionAt || 0)) < 1800) return;

		if (previewPid !== null) {
			const chkManual = PmCb.checkProvinceEligibility(previewPid, null, { allowWithoutFocus: true });
			if (!chkManual.ok) {
				const sLbl = PmCb.state.provinces[previewPid]?.short || ('ID ' + previewPid);
				if (String(chkManual.code || '').indexOf('SPOJENEC_') === 0) {
					PmCb.state.statusText = `🤝 Sektor ${sLbl} je u domečku spojence — nezavírám (${chkManual.code})`;
				} else if (String(chkManual.code || '').indexOf('DRZIM_') === 0 || String(chkManual.code || '').indexOf('HLIDAM_STRED_') === 0) {
					PmCb.state.statusText = `✋ Sektor ${sLbl} je nastaven jako nezavírat (${chkManual.code})`;
				} else {
					PmCb.state.statusText = `⚠️ Ručně otevřený ${sLbl} přeskočen (${chkManual.code})`;
				}
				if (chkManual.code === 'STOP_ZNACKA') {
					PmCb.triggerCloseAndNext('STOP_ZNACKA');
					return;
				}
				if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
				return;
			}
			PmCb.state.misclickCount = 0;
			PmCb.state.manualProvinceId = previewPid;
			PmCb.state.pendingManualDetect = false;
			PmCb.noteFoughtProvince(previewPid);
			PmCb.state.activeTargetId = previewPid;
			PmCb.state.engagedProvinceId = previewPid;
			PmCb.state.phase = 'FIGHT';
			PmCb.state.fightEnteredAt = Date.now();
			PmCb.state.lastBattleAt = 0;
			PmCb.evaluateAutopilot();
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
		} else {
			PmCb.state.pendingManualDetect = true;
			PmCb.state.phase = 'FIGHT';
			PmCb.state.fightEnteredAt = Date.now();
			PmCb.state.lastBattleAt = 0;
			PmCb.setTitleCommand('FIGHT:MANUAL');
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
		}
	}
};

PmCb.registerWsHandler = function (proxy, service, cb) {
	if (!proxy || typeof proxy.addWsHandler !== 'function' || typeof cb !== 'function') return;
	let expectsMethodArg = proxy.addWsHandler.length >= 3;
	if (!expectsMethodArg && proxy.addWsHandler.length === 0) {
		try {
			const fnSrc = Function.prototype.toString.call(proxy.addWsHandler);
			expectsMethodArg = /\(\s*[^,)]+\s*,\s*method\b/i.test(fnSrc);
		} catch (_) {}
	}
	if (expectsMethodArg) {
		proxy.addWsHandler(service, 'all', cb);
	} else {
		proxy.addWsHandler(service, cb);
	}
};

PmCb.handleSignalsHttpEvent = function (data, postData) {
	const mth = data && data.requestMethod;
	const rd = data ? data.responseData : undefined;
	if (rd !== undefined && typeof rd === 'object' && rd !== null) {
		const isNonEmptyArr = Array.isArray(rd) && rd.length > 0;
		const hasSignalPayload = !Array.isArray(rd) && (
			'signal' in rd ||
			'type' in rd ||
			'provinceId' in rd ||
			'ignored' in rd ||
			'focused' in rd ||
			'isIgnored' in rd ||
			'isFocused' in rd ||
			Array.isArray(rd.signals) ||
			Array.isArray(rd.ignoredProvinces) ||
			Array.isArray(rd.focusedProvinces) ||
			Array.isArray(rd.ignored) ||
			Array.isArray(rd.focused)
		);
		if (isNonEmptyArr || hasSignalPayload) {
			PmCb.ingestSignalUpdate(rd, mth);
			return;
		}
		if (Array.isArray(rd) && rd.length === 0 && String(mth || '').toLowerCase().indexOf('get') >= 0) {
			return;
		}
	}
	let reqData = (data && Array.isArray(data.requestData)) ? data.requestData : null;
	let reqMethod = mth;
	if (!reqData) {
		const reqList = Array.isArray(postData) ? postData : (postData ? [postData] : []);
		const req = reqList.find((r) => r && String(r.requestClass || '').indexOf('Signal') >= 0) || null;
		if (req && Array.isArray(req.requestData)) {
			reqData = req.requestData;
			reqMethod = req.requestMethod || mth;
		}
	}
	if (Array.isArray(reqData) && reqData.length > 0) {
		const [provId, sig] = reqData;
		if (typeof provId === 'object' && provId !== null) {
			PmCb.ingestSignalUpdate(provId, reqMethod);
		} else if (typeof provId === 'number' && Number.isFinite(provId) && provId >= 0) {
			PmCb.ingestSignalUpdate({ provinceId: provId, signal: sig || '' }, reqMethod);
		}
	}
};

PmCb.attachProxyHooks = function () {
	if (PmCb._hooksAttached) return true;
	const fh = (typeof FH !== 'undefined') ? FH : window.FH;
	if (!fh || !fh.proxy || typeof fh.proxy.addHandler !== 'function') return false;
	PmCb._hooksAttached = true;

	fh.proxy.addCustomHandler('ActiveMapUpdated', () => {
		PmCb.state.activeMap = fh.ActiveMap || 'main';
		if (PmCb.state.activeMap === 'gg' && typeof PmCb.disarmHammerBoxSuppression === 'function') {
			PmCb.disarmHammerBoxSuppression();
		}
		if (PmCb.state.activeMap !== 'gg') {
			PmCb.state.phase = 'IDLE';
			PmCb.state.activeTargetId = null;
			PmCb.state.activeBuildTargetId = null;
			PmCb.state.manualProvinceId = null;
			PmCb.state.pendingManualDetect = false;
			PmCb.restoreCleanTitle();
		} else {
			if (!PmCb.state.userPaused && PmCb.state.phase !== 'STOPPED') PmCb.state.armed = true;
			PmCb.evaluateAutopilot();
		}
		if (typeof PmCb.updatePanelVisibility === 'function') PmCb.updatePanelVisibility();
	});

	const onTimePacket = (data) => {
		const rd = data && data.responseData;
		if (typeof rd === 'number') PmCb.ingestServerTime(rd);
		else if (rd && typeof rd.time === 'number') PmCb.ingestServerTime(rd.time);
	};
	fh.proxy.addHandler('TimeService', 'all', onTimePacket);
	PmCb.registerWsHandler(fh.proxy, 'TimeService', onTimePacket);

	const onStatePacket = (data) => {
		if (data && data.responseData) {
			PmCb.ingestSeasonEndFromDto(data.responseData);
			if (typeof PmCb.onGbgStatePacketGuard === 'function') {
				PmCb.onGbgStatePacketGuard(data.responseData);
			}
		}
	};
	fh.proxy.addHandler('GuildBattlegroundStateService', 'all', onStatePacket);
	PmCb.registerWsHandler(fh.proxy, 'GuildBattlegroundStateService', onStatePacket);

	PmCb.installSelectTrialBodySniffer();

	fh.proxy.addHandler('GuildBattlegroundService', 'all', (data, postData) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData;
		if (rd && typeof rd === 'object' && !Array.isArray(rd)) {
			PmCb.ingestSeasonEndFromDto(rd);
			if (PmCb.state.serverSeasonEndSec && typeof PmCb.syncSeasonStatsBoundary === 'function') {
				PmCb.syncSeasonStatsBoundary(PmCb.state.serverSeasonEndSec);
			}
		}
		if (mth === 'getBattleground') PmCb.ingestBattleground(rd);
		else if (mth === 'selectTrial') PmCb.handleSelectTrialEvent(data, postData);
		else if (mth === 'getPlayerLeaderboard') PmCb.ingestPlayerLeaderboard(rd);
		else if (mth === 'getPlayerParticipant') PmCb.ingestPlayerParticipant(rd);
		else if (mth === 'getProvinces' || (Array.isArray(rd) && rd[0]?.__class__ === 'GuildBattlegroundProvince')) {
			PmCb.ingestProvincesArray(rd);
		} else if (rd?.action === 'province_conquered' || (Array.isArray(rd) && rd.some((x) => x?.action === 'province_conquered'))) {
			PmCb.ingestSignalUpdate(rd, mth);
		} else if (String(mth || '').toLowerCase().indexOf('signal') >= 0) {
			PmCb.ingestSignalUpdate(rd, mth);
		} else if (rd && (rd.__class__ === 'GuildBattlegroundPlayerParticipant' || rd.attrition || typeof rd.activeTrial === 'number')) {
			PmCb.ingestPlayerParticipant(rd);
		}
	});

	PmCb.registerWsHandler(fh.proxy, 'GuildBattlegroundService', (data) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData !== undefined ? data.responseData : data;
		if (rd && typeof rd === 'object' && !Array.isArray(rd)) PmCb.ingestSeasonEndFromDto(rd);
		if (
			mth === 'getProvinces' ||
			(Array.isArray(rd) && rd.length > 0 && (rd[0]?.__class__ === 'GuildBattlegroundProvince' || Array.isArray(rd[0]?.conquestProgress)))
		) {
			PmCb.ingestProvincesArray(rd);
		} else if (rd?.action === 'province_conquered' || (Array.isArray(rd) && rd.some((x) => x?.action === 'province_conquered'))) {
			PmCb.ingestSignalUpdate(rd, mth);
		} else if (
			String(mth || '').toLowerCase().indexOf('signal') >= 0 ||
			(rd && typeof rd === 'object' && (
				(typeof rd.__class__ === 'string' && rd.__class__.indexOf('Signal') >= 0) ||
				Array.isArray(rd.signals) ||
				Array.isArray(rd.ignoredProvinces) ||
				Array.isArray(rd.focusedProvinces)
			))
		) {
			PmCb.ingestSignalUpdate(rd, mth);
		} else if (rd && (rd.__class__ === 'GuildBattlegroundPlayerParticipant' || rd.attrition || typeof rd.activeTrial === 'number')) {
			PmCb.ingestPlayerParticipant(rd);
		}
	});

	fh.proxy.addHandler('GuildBattlegroundBuildingService', 'all', (data, postData) => {
		PmCb.handleBuildingServiceEvent(data, postData, false);
	});
	PmCb.registerWsHandler(fh.proxy, 'GuildBattlegroundBuildingService', (data) => {
		PmCb.handleBuildingServiceEvent(data, null, true);
	});

	fh.proxy.addHandler('ClanService', 'all', (data) => {
		if (data && data.responseData && typeof PmCb.ingestClanTreasuryDto === 'function') {
			PmCb.ingestClanTreasuryDto(data.responseData, data.requestMethod);
		}
	});

	fh.proxy.addHandler('ConversationService', 'all', (data, postData) => {
		if (typeof PmCb.handleConversationServiceEvent === 'function') {
			PmCb.handleConversationServiceEvent(data, postData, false);
		}
	});
	PmCb.registerWsHandler(fh.proxy, 'ConversationService', (data) => {
		if (typeof PmCb.handleConversationServiceEvent === 'function') {
			PmCb.handleConversationServiceEvent(data, null, true);
		}
	});

	const onWsSignal = (data) => {
		if (!data) return;
		const payload = (data.responseData !== undefined) ? data.responseData : data;
		PmCb.ingestSignalUpdate(payload, data.requestMethod || 'updateSignal');
	};
	PmCb.registerWsHandler(fh.proxy, 'GuildBattlegroundSignalsService', onWsSignal);
	PmCb.registerWsHandler(fh.proxy, 'GuildBattlegroundSignalService', onWsSignal);

	fh.proxy.addHandler('GuildBattlegroundSignalsService', 'all', (data, postData) => {
		PmCb.handleSignalsHttpEvent(data, postData);
	});
	fh.proxy.addHandler('GuildBattlegroundSignalService', 'all', (data, postData) => {
		PmCb.handleSignalsHttpEvent(data, postData);
	});

	fh.proxy.addHandler('ExceptionService', 'all', () => {
		if (PmCb.state.armed && PmCb.state.activeMap === 'gg') {
			if (PmCb.state.phase === 'OPEN' || PmCb.state.phase === 'FIGHT') {
				PmCb.lockAndSkipActiveProvince('SEKTOR_ZAMCEN');
			} else if (PmCb.state.phase === 'BUILD') {
				PmCb.markBuildChecked(PmCb.state.activeBuildTargetId, 240000);
				if (typeof PmCb.finishActiveBuild === 'function') PmCb.finishActiveBuild('CHYBA_STAVBY');
			}
		}
	});

	fh.proxy.addHandler('BattlefieldService', 'all', (data, postData) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData || {};

		if (mth === 'getArmyPreview') {
			PmCb.handleArmyPreviewRpc(data, postData);
			return;
		}

		if (mth === 'startByBattleType') {
			const foughtPid = PmCb.extractBattlegroundProvinceId(data, postData);
			if (PmCb.isRpcErrorPayload(rd)) {
				if (PmCb.isRecentlyClosedPid(foughtPid)) return;
				if (PmCb.state.activeMap === 'gg') PmCb.lockAndSkipActiveProvince('SEKTOR_ZAVREN', foughtPid);
				return;
			}
			if (rd.battleType?.type === 'battleground' || foughtPid !== null || PmCb.state.activeMap === 'gg') {
				if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
				PmCb.state.lastBattleAt = Date.now();
				const trackPid = (foughtPid !== null) ? foughtPid : (PmCb.state.activeTargetId ?? PmCb.state.engagedProvinceId ?? PmCb.state.manualProvinceId);
				if (trackPid !== null && trackPid !== undefined) PmCb.noteFoughtProvince(trackPid);
				if (PmCb.isRecentlyClosedPid(foughtPid)) return;

				if (rd.isAutoBattle === false || rd.state?.winnerBit === 2) {
					PmCb.state.sessionLosses += 1;
					if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
					PmCb.state.consecutiveLosses += 1;
					const maxLoss = Math.max(1, Number(PmCb.settings.maxConsecutiveLosses) || 3);
					if (PmCb.state.armed) {
						if (PmCb.state.consecutiveLosses >= maxLoss) {
							PmCb.disarmWithStop(`PROHRA_${PmCb.state.consecutiveLosses}X`, `STOP: ${PmCb.state.consecutiveLosses} prohry v řadě — zkontroluj armádu!`);
						} else {
							PmCb.triggerRecoverAfterLoss(PmCb.state.consecutiveLosses, maxLoss);
						}
					}
					return;
				}

				PmCb.state.sessionFights += 1;
				if (typeof PmCb.state.seasonFights === 'number' && Number.isFinite(PmCb.state.seasonFights)) {
					PmCb.state.seasonFights += 1;
				}
				if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
				PmCb.state.consecutiveLosses = 0;

				if (typeof PmCb.enforceSeasonEndCampCutoff === 'function') {
					PmCb.enforceSeasonEndCampCutoff();
				}

				if (PmCb.state.armed && !PmCb.settings.ignoreLimits && PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition) {
					if (PmCb.settings.autoBuildCamps) {
						PmCb.triggerCloseAndNext(`OSLABENI_${PmCb.state.attrition}`);
					} else {
						PmCb.disarmWithStop(
							`OSLABENI_${PmCb.state.attrition}`,
							`STOP: Oslabení ${PmCb.state.attrition} dosáhlo limitu ${PmCb.settings.maxAttrition}`
						);
					}
					return;
				}

				if (PmCb.state.armed && foughtPid !== null) {
					if (PmCb.state.phase === 'CLOSING') return;

					if (PmCb.state.pendingManualDetect || PmCb.state.activeTargetId === null) {
						PmCb.state.pendingManualDetect = false;
						const chkMan = PmCb.checkProvinceEligibility(foughtPid, null, { allowWithoutFocus: true });
						if (!chkMan.ok) {
							PmCb.triggerCloseAndNext(chkMan.code);
							return;
						}
						PmCb.state.manualProvinceId = foughtPid;
						PmCb.state.activeTargetId = foughtPid;
						PmCb.state.engagedProvinceId = foughtPid;
						PmCb.state.phase = 'FIGHT';
					} else if (foughtPid !== PmCb.state.activeTargetId) {
						if (foughtPid === PmCb.state.engagedProvinceId) {
							PmCb.triggerCloseAndNext('PREPNUTI_TERCE');
							return;
						}
						const allowUnm = Boolean(PmCb.settings.fightUnmarked) || PmCb.state.manualProvinceId === foughtPid;
						const chkFought = PmCb.checkProvinceEligibility(foughtPid, null, { allowWithoutFocus: allowUnm });
						if (!chkFought.ok) {
							PmCb.state.misclickCount = (PmCb.state.misclickCount || 0) + 1;
							if (PmCb.state.misclickCount >= 3) {
								const sLbl = PmCb.state.provinces[foughtPid]?.short || ('ID ' + foughtPid);
								PmCb.disarmWithStop(`SPATNY_SEKTOR_${foughtPid}`, `STOP: 3× se otevřel jiný sektor (${sLbl}) — uprav kalibraci!`);
							} else {
								PmCb.triggerCloseAndNext(`JINY_SEKTOR_${foughtPid}`);
							}
							return;
						}
						PmCb.state.misclickCount = 0;
						PmCb.state.activeTargetId = foughtPid;
						PmCb.state.engagedProvinceId = foughtPid;
					}
				}
				PmCb.evaluateAutopilot();
				if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
			}
		}
	});

	PmCb.syncFromForgeHammerGlobals();
	return true;
};


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.UNLOCK_EARLY_MS = 220;
PmCb.PREP_LEAD_SEC = 6.5;
PmCb.CITY_ENTER_CB_LEAD_SEC = 65.0;
PmCb.WATCHED_LOCK_HORIZON_SEC = 15000;
PmCb.CLOSE_COOLDOWN_MS = 420;
PmCb.LOSS_COOLDOWN_MS = 650;
PmCb.FIGHT_IDLE_RESET_MS = 9500;
PmCb.FIGHT_PRE_FIRST_BATTLE_MS = 25000;

PmCb.CAMP_MAX_SLOTS = 2;
PmCb.CENTER_GUARD_ENEMY_CLOSE_GAP = 15;
PmCb.BUILD_MIN_IDLE_SEC = 18.0;
PmCb.BUILD_ABORT_SEC = 14.0;
PmCb.BUILD_WINDOW_MS = 12500;
PmCb.BUILD_WINDOW_3_MS = 16800;

PmCb.setCampBuildMode = function (nextMode, saveAndSync) {
	const clean = (typeof PmCb.normalizeCampBuildMode === 'function')
		? PmCb.normalizeCampBuildMode(nextMode)
		: 'classic';
	const changed = PmCb.settings.campBuildMode !== clean;
	PmCb.settings.campBuildMode = clean;
	if (changed) {
		PmCb.state.buildCheckedUntil = {};
	}
	if (saveAndSync !== false) {
		PmCb.saveSettings();
		PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	}
	return clean;
};

PmCb.cycleCampBuildMode = function () {
	const order = ['classic', 'vp', 'goods'];
	const cur = (typeof PmCb.normalizeCampBuildMode === 'function')
		? PmCb.normalizeCampBuildMode(PmCb.settings.campBuildMode)
		: 'classic';
	const next = order[(order.indexOf(cur) + 1) % order.length];
	PmCb.playTone('calib');
	return PmCb.setCampBuildMode(next, true);
};

PmCb.enqueuePostBattleCamp = function (provId) {
	if (provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return;
	const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : PmCb.CAMP_MAX_SLOTS;
	const prov = PmCb.state.provinces && PmCb.state.provinces[pid];
	if (prov) {
		if (prov.isSpawnSpot) {
			if (typeof PmCb.clearPendingCamp === 'function') PmCb.clearPendingCamp(pid, true);
			return;
		}
		const total = Number(prov.totalBuildingSlots) || 0;
		if (prov.totalBuildingSlots !== undefined && total <= 0) {
			if (typeof PmCb.clearPendingCamp === 'function') PmCb.clearPendingCamp(pid, true);
			return;
		}
		if (PmCb.state.ownParticipantId !== null && prov.ownerId === PmCb.state.ownParticipantId) {
			const want = Math.min(slotCap, total);
			const used = Number(prov.usedBuildingSlots) || 0;
			if (want <= 0 || used >= want) {
				if (typeof PmCb.clearPendingCamp === 'function') PmCb.clearPendingCamp(pid, true);
				return;
			}
			if (PmCb.state.foughtPidsRecent) delete PmCb.state.foughtPidsRecent[pid];
		}
	}
	if (!PmCb.state.pendingCampPids) PmCb.state.pendingCampPids = {};
	if (!PmCb.state.pendingCampPids[pid]) {
		PmCb.state.pendingCampPids[pid] = Date.now();
	}
	if (PmCb.state.buildCheckedUntil) delete PmCb.state.buildCheckedUntil[pid];
};
PmCb.BUILD_RETRY_COOLDOWN_MS = 240000;

PmCb.nowSecForAutopilot = function () {
	return (typeof PmCb.getAccurateNowSec === 'function') ? PmCb.getAccurateNowSec() : PmCb.getGameNowSec();
};

PmCb.isOverAttritionLimit = function () {
	return !PmCb.settings.ignoreLimits &&
		PmCb.state.attrition !== null &&
		PmCb.state.attrition >= PmCb.settings.maxAttrition;
};

PmCb.enforceSeasonEndCampCutoff = function (nowSec) {
	if (typeof PmCb.getSeasonTimingInfo !== 'function') return false;
	const info = PmCb.getSeasonTimingInfo(nowSec || PmCb.nowSecForAutopilot());
	PmCb.state.seasonTiming = info;

	if (!info.inLast12h || !info.endSec) {
		PmCb.state.campCutoffActive = false;
		return false;
	}

	PmCb.state.campCutoffActive = true;
	if (PmCb.settings.campCutoffSeasonEnd === info.endSec) {
		return false;
	}

	PmCb.settings.campCutoffSeasonEnd = info.endSec;
	const wasEnabled = Boolean(PmCb.settings.autoBuildCamps);
	PmCb.settings.autoBuildCamps = false;
	PmCb.saveSettings();

	if (wasEnabled) {
		PmCb.playTone('next');
		const remTxt = (typeof PmCb.formatSeasonRemaining === 'function') ? PmCb.formatSeasonRemaining(info.remainingSec) : '< 12h';
		PmCb.state.statusText = `🏁 Do konce CB zbývá ${remTxt} (< 12h) — stavění oblehů automaticky vypnuto`;
		if (PmCb.state.phase === 'BUILD' && !PmCb.isOverAttritionLimit()) {
			PmCb.finishActiveBuild('KONEC_CB_12H');
			return true;
		}
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		return true;
	}
	return false;
};

PmCb.isAdjacentToOwn = function (provId) {
	const ownId = PmCb.state.ownParticipantId;
	if (ownId === null || ownId === undefined) return false;
	const meta = PmCb.getSectorMeta(PmCb.state.mapId, provId);
	if (!meta || !Array.isArray(meta.connections)) return false;
	for (const nid of meta.connections) {
		const nProv = PmCb.state.provinces[nid];
		if (nProv && nProv.ownerId === ownId) return true;
	}
	return false;
};

PmCb.getOwnProgress = function (prov) {
	const ownId = PmCb.state.ownParticipantId;
	const list = prov?.conquestProgress || [];
	let ownProg = 0;
	let maxProg = 0;
	for (const entry of list) {
		if (!entry) continue;
		if (entry.maxProgress > maxProg) maxProg = entry.maxProgress;
		if (entry.participantId === ownId) ownProg = entry.progress || 0;
	}
	return { progress: ownProg, maxProgress: maxProg };
};

PmCb.isCenterRing12Sector = function (provId, mapId) {
	const mId = mapId || PmCb.state.mapId;
	const meta = PmCb.getSectorMeta(mId, provId);
	if (!meta || typeof meta.short !== 'string' || meta.short.length < 2) return false;
	const ringCh = meta.short.charAt(1);
	return ringCh === '1' || ringCh === '2';
};

PmCb.isCenterGuardHoldingNow = function (provId, mapId) {
	if (!PmCb.settings.guardCenterRings) return false;
	const ownId = PmCb.state.ownParticipantId;
	if (ownId === null || ownId === undefined) return false;
	const mId = mapId || PmCb.state.mapId;
	if (!PmCb.isCenterRing12Sector(provId, mId)) return false;
	const pid = Number(provId ?? 0) || 0;
	const prov = PmCb.state.provinces && PmCb.state.provinces[pid];
	if (!prov || prov.isSpawnSpot || prov.ownerId === ownId) return false;
	const meta = PmCb.getSectorMeta(mId, pid);
	if (!meta || !Array.isArray(meta.connections) || meta.connections.length === 0) return false;

	for (const nid of meta.connections) {
		const nProv = PmCb.state.provinces[nid];
		if (!nProv || nProv.ownerId !== ownId) {
			return false;
		}
	}

	const list = prov.conquestProgress || [];
	let maxProg = 0;
	let maxEnemyProg = 0;
	for (const entry of list) {
		if (!entry) continue;
		if ((entry.maxProgress || 0) > maxProg) maxProg = entry.maxProgress;
		if (entry.participantId !== ownId && (entry.progress || 0) > maxEnemyProg) {
			maxEnemyProg = entry.progress || 0;
		}
	}
	if (maxProg > 0 && maxEnemyProg > 0 && (maxProg - maxEnemyProg) <= (PmCb.CENTER_GUARD_ENEMY_CLOSE_GAP || 15)) {
		return false;
	}
	return true;
};

PmCb.getEffectiveStopMargin = function (provId, mapId) {
	const baseMargin = Math.max(0, Number(PmCb.settings.stopMargin) || 0);
	const mId = mapId || PmCb.state.mapId;
	const isManualHeld = typeof PmCb.isSectorHeld === 'function' && PmCb.isSectorHeld(provId, mId);
	const allyGuild = typeof PmCb.getAllyProtectedInfo === 'function' ? PmCb.getAllyProtectedInfo(provId, mId) : null;
	const isAllyHeld = Boolean(allyGuild);
	const isCenterHeld = typeof PmCb.isCenterGuardHoldingNow === 'function' && PmCb.isCenterGuardHoldingNow(provId, mId);
	const isHeld = isManualHeld || isAllyHeld || isCenterHeld;
	const holdMargin = isHeld ? Math.max(1, Number(PmCb.settings.holdStopMargin) || 5) : 0;
	return {
		isHeld,
		isManualHeld,
		isAllyHeld,
		allyName: allyGuild ? allyGuild.name : '',
		isCenterHeld,
		holdMargin,
		effMargin: Math.max(baseMargin, holdMargin),
		isAllyReason: !isManualHeld && isAllyHeld && holdMargin >= baseMargin && holdMargin > 0,
		isCenterReason: !isManualHeld && !isAllyHeld && isCenterHeld && holdMargin >= baseMargin && holdMargin > 0,
		isHoldReason: isHeld && holdMargin >= baseMargin && holdMargin > 0
	};
};

PmCb.checkProvinceEligibility = function (provId, nowSec, opts) {
	const pid = Number(provId ?? 0) || 0;
	const prov = PmCb.state.provinces[pid];
	if (!prov) return { ok: false, code: 'NEEXISTUJE', unlocked: false };
	if (prov.isSpawnSpot) return { ok: false, code: 'ZAKLADNA', unlocked: false };

	const ownId = PmCb.state.ownParticipantId;
	if (ownId !== null && prov.ownerId === ownId) {
		return { ok: false, code: 'DOBYTO', unlocked: false };
	}
	if (!PmCb.isAdjacentToOwn(pid)) {
		return { ok: false, code: 'NESOUSEDI', unlocked: false };
	}

	const sig = PmCb.state.signals[pid] || null;
	const ownHoldStop = (typeof PmCb.isOwnAutoHoldStop === 'function') && PmCb.isOwnAutoHoldStop(pid);
	if (PmCb.settings.respectIgnore && sig === 'ignore' && !ownHoldStop) {
		return { ok: false, code: 'STOP_ZNACKA', unlocked: false };
	}

	const skipTs = PmCb.state.skipUntil ? Number(PmCb.state.skipUntil[pid]) || 0 : 0;
	if (skipTs && Date.now() < skipTs) {
		return { ok: false, code: 'STOPKA_HRA', unlocked: false };
	}

	const allowUnmarked = Boolean(
		(opts && opts.allowWithoutFocus) ||
		PmCb.settings.fightUnmarked ||
		PmCb.state.manualProvinceId === pid
	);
	if (!allowUnmarked && sig !== 'focus') {
		return { ok: false, code: 'BEZ_TERCE', unlocked: false };
	}

	const prog = PmCb.getOwnProgress(prov);
	const hm = PmCb.getEffectiveStopMargin(pid, PmCb.state.mapId);
	if (hm.effMargin > 0 && prog.maxProgress > 0 && prog.progress >= Math.max(0, prog.maxProgress - hm.effMargin)) {
		const tag = hm.isAllyReason ? 'SPOJENEC' : (hm.isCenterReason ? 'HLIDAM_STRED' : (hm.isHoldReason ? 'DRZIM' : 'REZERVA'));
		return {
			ok: false,
			code: `${tag}_${prog.progress}_${prog.maxProgress}`,
			unlocked: true,
			isHeld: hm.isHeld,
			isManualHeld: hm.isManualHeld,
			isAllyHeld: hm.isAllyHeld,
			allyName: hm.allyName,
			isCenterHeld: hm.isCenterHeld,
			atHoldCap: true,
			prov,
			prog
		};
	}

	const now = nowSec || PmCb.nowSecForAutopilot();
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	const unlocked = !prov.lockedUntil || prov.lockedUntil <= (now + earlySec);

	if (!unlocked) {
		return { ok: false, code: 'ZAMCENO', unlocked: false, remainingSec: Math.max(0, prov.lockedUntil - now), prov, prog };
	}

	if (!PmCb.settings.ignoreLimits && prov.gainAttritionChance > PmCb.settings.maxPenalty) {
		return { ok: false, code: `POSTIH_${prov.gainAttritionChance}`, unlocked: true, prov, prog };
	}

	return { ok: true, code: 'OK', unlocked: true, prov, prog };
};

PmCb.getWatchedTargets = function () {
	const now = PmCb.nowSecForAutopilot();
	const nowMs = Date.now();
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	const ownId = PmCb.state.ownParticipantId;
	const items = [];

	for (const prov of Object.values(PmCb.state.provinces)) {
		if (!prov || prov.isSpawnSpot || (ownId !== null && prov.ownerId === ownId)) continue;
		const sig = PmCb.state.signals[prov.id] || null;
		const ownHoldStop = (typeof PmCb.isOwnAutoHoldStop === 'function') && PmCb.isOwnAutoHoldStop(prov.id);
		if (PmCb.settings.respectIgnore && sig === 'ignore' && !ownHoldStop) continue;

		const isManual = PmCb.state.manualProvinceId === prov.id;
		const skipTs = PmCb.state.skipUntil ? (Number(PmCb.state.skipUntil[prov.id]) || 0) : 0;
		if (skipTs > nowMs && sig !== 'focus' && !isManual) continue;

		const adj = PmCb.isAdjacentToOwn(prov.id);
		const remSec = prov.lockedUntil ? Math.max(0, prov.lockedUntil - now) : 0;
		const unlocked = !prov.lockedUntil || prov.lockedUntil <= (now + earlySec);
		const penOk = PmCb.settings.ignoreLimits || prov.gainAttritionChance <= PmCb.settings.maxPenalty;

		if (sig !== 'focus' && !isManual) {
			if (!PmCb.settings.fightUnmarked || !adj) continue;
			if (!unlocked && !(remSec <= (PmCb.WATCHED_LOCK_HORIZON_SEC || 15000) && penOk)) continue;
			if (unlocked && !penOk) continue;
		}

		const check = PmCb.checkProvinceEligibility(prov.id, now, { allowWithoutFocus: isManual || PmCb.settings.fightUnmarked });
		const prog = PmCb.getOwnProgress(prov);
		const hm = PmCb.getEffectiveStopMargin(prov.id, PmCb.state.mapId);
		const atHoldCap = Boolean(hm.effMargin > 0 && prog.maxProgress > 0 && prog.progress >= Math.max(0, prog.maxProgress - hm.effMargin));
		const race = (typeof PmCb.getEnemyRaceMetrics === 'function')
			? PmCb.getEnemyRaceMetrics(prov, nowMs)
			: { active: false, strongRace: false, hits15s: 0, enemyProgress: 0, enemyRatio: 0 };
		items.push({
			id: prov.id,
			short: prov.short,
			name: prov.name,
			signal: sig,
			isFocus: sig === 'focus',
			isHeld: hm.isHeld,
			isManualHeld: hm.isManualHeld,
			isAllyHeld: hm.isAllyHeld,
			allyName: hm.allyName,
			isCenterHeld: hm.isCenterHeld,
			atHoldCap: atHoldCap,
			adjacent: adj,
			penalty: prov.gainAttritionChance,
			remainingSec: remSec,
			unlocked: unlocked,
			progress: prog.progress,
			maxProgress: prog.maxProgress,
			enemyRacing: Boolean(race.active),
			enemyStrongRace: Boolean(race.strongRace),
			enemyHits15s: Number(race.hits15s) || 0,
			enemyProgress: Number(race.enemyProgress) || 0,
			enemyRatio: Number(race.enemyRatio) || 0,
			eligibleNow: check.ok,
			reason: check.code
		});
	}

	items.sort((a, b) => {
		if (a.eligibleNow !== b.eligibleNow) return a.eligibleNow ? -1 : 1;
		if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
		if (PmCb.settings.ignoreLimits && a.eligibleNow && b.eligibleNow) {
			if (a.enemyRacing !== b.enemyRacing) return a.enemyRacing ? -1 : 1;
			if (a.enemyRacing && b.enemyRacing) {
				if (a.enemyStrongRace !== b.enemyStrongRace) return a.enemyStrongRace ? -1 : 1;
				if (a.enemyRatio !== b.enemyRatio) return b.enemyRatio - a.enemyRatio;
				if (a.enemyHits15s !== b.enemyHits15s) return b.enemyHits15s - a.enemyHits15s;
			}
		}
		if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
		if (!a.unlocked && !b.unlocked && a.remainingSec !== b.remainingSec) return a.remainingSec - b.remainingSec;
		if (a.penalty !== b.penalty) return a.penalty - b.penalty;
		const ratioA = a.maxProgress > 0 ? a.progress / a.maxProgress : 0;
		const ratioB = b.maxProgress > 0 ? b.progress / b.maxProgress : 0;
		if (ratioA !== ratioB) return ratioB - ratioA;
		return a.id - b.id;
	});
	return items;
};

PmCb.getCampBuildCandidates = function (nowMs) {
	const ownId = PmCb.state.ownParticipantId;
	const mapId = PmCb.state.mapId;
	if (ownId === null || ownId === undefined || !mapId) return [];
	const pending = PmCb.state.pendingCampPids || {};
	const pendingIds = Object.keys(pending);
	if (pendingIds.length === 0) return [];
	const tNow = nowMs || Date.now();
	const cooldowns = PmCb.state.buildCheckedUntil || {};
	const list = [];

	for (const rawPid of pendingIds) {
		const pid = Number(rawPid);
		const queuedAt = Number(pending[rawPid]) || 0;
		const prov = PmCb.state.provinces[pid];
		if (!prov) {
			if ((tNow - queuedAt) > 12000) delete pending[rawPid];
			continue;
		}
		if (prov.isSpawnSpot) {
			delete pending[rawPid];
			continue;
		}
		if (prov.ownerId !== ownId) {
			if ((tNow - queuedAt) > 8000) delete pending[rawPid];
			continue;
		}
		const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : PmCb.CAMP_MAX_SLOTS;
		const totalSlots = Number(prov.totalBuildingSlots) || 0;
		const wantSlots = Math.min(slotCap, totalSlots);
		const usedSlots = Number(prov.usedBuildingSlots) || 0;
		if (wantSlots <= 0 || (usedSlots >= wantSlots && prov._slotsSrc === 'server')) {
			delete pending[rawPid];
			continue;
		}
		if (usedSlots >= wantSlots) continue;
		if (prov._awaitingPostConquestDto && (tNow - queuedAt) < 6000) continue;
		if (cooldowns[prov.id] && tNow < cooldowns[prov.id]) {
			delete pending[rawPid];
			continue;
		}

		const meta = PmCb.getSectorMeta(mapId, prov.id);
		if (!meta || !Array.isArray(meta.connections)) continue;

		let enemyCount = 0;
		let focusCount = 0;
		let nonIgnoredEnemyCount = 0;
		for (const nid of meta.connections) {
			const nProv = PmCb.state.provinces[nid];
			if (!nProv || nProv.isSpawnSpot || nProv.ownerId === ownId) continue;
			enemyCount += 1;
			const nSig = PmCb.state.signals[nid] || null;
			if (nSig === 'focus') focusCount += 1;
			if (!PmCb.settings.respectIgnore || nSig !== 'ignore') nonIgnoredEnemyCount += 1;
		}

		const pos = PmCb.resolveSectorScreenTarget(mapId, prov.id);
		if (!pos.ok || !pos.safe) continue;

		list.push({
			id: prov.id,
			short: prov.short,
			totalSlots,
			wantSlots,
			usedSlots,
			needClicks: Math.max(1, wantSlots - usedSlots),
			enemyCount,
			focusCount,
			nonIgnoredEnemyCount,
			pos
		});
	}

	list.sort((a, b) => {
		const af = a.focusCount > 0;
		const bf = b.focusCount > 0;
		if (af !== bf) return af ? -1 : 1;
		if (a.focusCount !== b.focusCount) return b.focusCount - a.focusCount;
		const an = a.nonIgnoredEnemyCount > 0;
		const bn = b.nonIgnoredEnemyCount > 0;
		if (an !== bn) return an ? -1 : 1;
		if (a.nonIgnoredEnemyCount !== b.nonIgnoredEnemyCount) return b.nonIgnoredEnemyCount - a.nonIgnoredEnemyCount;
		const ae = a.enemyCount > 0;
		const be = b.enemyCount > 0;
		if (ae !== be) return ae ? -1 : 1;
		if (a.totalSlots !== b.totalSlots) return b.totalSlots - a.totalSlots;
		return a.id - b.id;
	});
	return list;
};

PmCb.finishActiveBuild = function (reason) {
	const prevBuildId = PmCb.state.activeBuildTargetId;
	if (prevBuildId !== null && prevBuildId !== undefined && reason !== 'PREDNOST_TERCE' && reason !== 'PREDNOST_BOJE') {
		if (typeof PmCb.clearPendingCamp === 'function') PmCb.clearPendingCamp(prevBuildId, true);
		else if (PmCb.state.pendingCampPids) delete PmCb.state.pendingCampPids[prevBuildId];
	}
	PmCb.state.activeBuildTargetId = null;
	PmCb.state.buildStartedAt = 0;
	PmCb.state.lastAutoActionAt = Date.now();
	PmCb.state.phase = 'CLOSING';
	PmCb.state.nextCooldownUntil = Date.now() + 260;
	PmCb.setTitleCommand(`NEXT:${reason || 'OBLEH'}`);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.toggleAutoBuildCamps = function () {
	const info = (typeof PmCb.getSeasonTimingInfo === 'function') ? PmCb.getSeasonTimingInfo() : null;
	if (!PmCb.settings.autoBuildCamps && info && info.inLast12h && info.endSec) {
		PmCb.settings.campCutoffSeasonEnd = info.endSec;
	}
	PmCb.settings.autoBuildCamps = !PmCb.settings.autoBuildCamps;
	PmCb.saveSettings();
	PmCb.playTone('calib');
	if (PmCb.settings.autoBuildCamps) {
		PmCb.state.buildCheckedUntil = {};
	} else {
		PmCb.state.pendingCampPids = {};
		if (PmCb.state.phase === 'BUILD') {
			if (PmCb.isOverAttritionLimit()) {
				PmCb.disarmWithStop(
					`OSLABENI_${PmCb.state.attrition}`,
					`STOP: Oslabení ${PmCb.state.attrition} dosáhlo limitu ${PmCb.settings.maxAttrition}`
				);
			} else {
				PmCb.finishActiveBuild('OBLEHY_VYP');
			}
			return;
		}
	}
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.triggerCloseAndNext = function (reason) {
	const wasFighting = (PmCb.state.phase === 'FIGHT');
	const closedPid = PmCb.state.activeTargetId ?? PmCb.state.engagedProvinceId ?? PmCb.state.manualProvinceId;
	if (closedPid !== null && closedPid !== undefined) {
		PmCb.state.lastClosedPid = closedPid;
		PmCb.state.lastClosedAt = Date.now();
		if (wasFighting && typeof PmCb.noteFoughtProvince === 'function') {
			PmCb.noteFoughtProvince(closedPid);
		}
		const cProv = PmCb.state.provinces && PmCb.state.provinces[closedPid];
		if (
			(reason === 'DOBYTO' || (cProv && PmCb.state.ownParticipantId !== null && cProv.ownerId === PmCb.state.ownParticipantId)) &&
			(wasFighting || (typeof PmCb.wasRecentlyFoughtProvince === 'function' && PmCb.wasRecentlyFoughtProvince(closedPid)))
		) {
			PmCb.enqueuePostBattleCamp(closedPid);
		}
	}
	PmCb.state.activeTargetId = null;
	PmCb.state.activeBuildTargetId = null;
	PmCb.state.buildStartedAt = 0;
	PmCb.state.engagedProvinceId = null;
	PmCb.state.manualProvinceId = null;
	PmCb.state.pendingManualDetect = false;
	PmCb.state.lastAutoActionAt = Date.now();
	PmCb.playTone('next');

	const hasCalib = Boolean(PmCb.getMapCalibration(PmCb.state.mapId));
	const watched = (!wasFighting && hasCalib && !PmCb.isOverAttritionLimit()) ? PmCb.getWatchedTargets() : [];
	const immediateNext = watched.find((t) =>
		t.eligibleNow ||
		(!t.unlocked &&
			!t.atHoldCap &&
			t.adjacent &&
			(t.isFocus || PmCb.settings.fightUnmarked) &&
			(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty) &&
			t.remainingSec > 0 &&
			t.remainingSec <= PmCb.PREP_LEAD_SEC)
	);
	if (immediateNext) {
		PmCb.state.phase = 'SCANNING';
		PmCb.state.nextCooldownUntil = 0;
		PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
		return;
	}

	PmCb.state.phase = 'CLOSING';
	PmCb.state.nextCooldownUntil = Date.now() + (wasFighting ? Math.max(420, PmCb.CLOSE_COOLDOWN_MS) : 220);
	const modeNote = PmCb.isOverAttritionLimit()
		? 'režim kontroly oblehů 🏰'
		: (PmCb.settings.fightUnmarked ? 'další terč / otevřený sektor' : 'další terč 🎯');
	PmCb.state.statusText = `Sektor ukončen (${reason}) — zavírám okna a přecházím na ${modeNote}`;
	PmCb.setTitleCommand(`NEXT:${reason}`);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.triggerRecoverAfterLoss = function (curLoss, maxLoss) {
	const keepManual = PmCb.state.manualProvinceId;
	PmCb.state.phase = 'CLOSING';
	PmCb.state.activeTargetId = null;
	PmCb.state.activeBuildTargetId = null;
	PmCb.state.buildStartedAt = 0;
	PmCb.state.engagedProvinceId = null;
	PmCb.state.pendingManualDetect = false;
	PmCb.state.manualProvinceId = keepManual;
	PmCb.state.lastAutoActionAt = Date.now();
	PmCb.state.nextCooldownUntil = Date.now() + PmCb.LOSS_COOLDOWN_MS;
	PmCb.state.statusText = `⚠️ Prohra ${curLoss}/${maxLoss} — zavírám okna, obnovím armádu (R) a pokračuji`;
	PmCb.playTone('loss');
	PmCb.setTitleCommand(`NEXT:PROHRA_${curLoss}_${maxLoss}`);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.disarmWithStop = function (reason, humanMsg) {
	PmCb.state.armed = false;
	PmCb.state.userPaused = true;
	PmCb.state.phase = 'STOPPED';
	PmCb.state.activeTargetId = null;
	PmCb.state.activeBuildTargetId = null;
	PmCb.state.buildStartedAt = 0;
	PmCb.state.engagedProvinceId = null;
	PmCb.state.manualProvinceId = null;
	PmCb.state.pendingManualDetect = false;
	PmCb.state.lastAutoActionAt = Date.now();
	PmCb.state.stopReason = reason;
	PmCb.state.statusText = humanMsg || `STOP: ${reason}`;
	PmCb.playTone('stop');
	PmCb.setTitleCommand(`STOP:${reason}`);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.toggleIgnoreLimits = function () {
	PmCb.settings.ignoreLimits = !PmCb.settings.ignoreLimits;
	PmCb.saveSettings();
	PmCb.state.consecutiveLosses = 0;
	if (PmCb.settings.ignoreLimits && PmCb.state.phase === 'STOPPED' && String(PmCb.state.stopReason).startsWith('OSLABENI')) {
		PmCb.state.armed = true;
		PmCb.state.userPaused = false;
		PmCb.state.stopReason = '';
		PmCb.state.phase = 'SCANNING';
	}
	PmCb.playTone('calib');
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.toggleFightUnmarked = function () {
	PmCb.settings.fightUnmarked = !PmCb.settings.fightUnmarked;
	PmCb.saveSettings();
	PmCb.playTone('calib');
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.toggleGuardCenterRings = function (forceVal) {
	PmCb.settings.guardCenterRings = (typeof forceVal === 'boolean') ? forceVal : !Boolean(PmCb.settings.guardCenterRings);
	if (PmCb.state) {
		PmCb.state.markCooldownUntil = {};
		PmCb.state.officerBlockedHoldStopPids = {};
		if (PmCb.settings.guardCenterRings) PmCb.state.noOfficerRights = false;
		if (typeof PmCb.saveAutoMarkState === 'function') PmCb.saveAutoMarkState();
	}
	PmCb.saveSettings();
	PmCb.playTone('calib');
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.toggleArmed = function (forceState, fromBridgePatch) {
	const next = (typeof forceState === 'boolean') ? forceState : !PmCb.state.armed;
	PmCb.state.calibWizard.active = false;
	PmCb.state.testOverride = null;
	if (!fromBridgePatch) {
		PmCb.state.userArmSeq = (PmCb.state.userArmSeq || 0) + 1;
	}

	if (!next) {
		PmCb.state.armed = false;
		PmCb.state.userPaused = true;
		PmCb.state.phase = 'IDLE';
		PmCb.state.activeTargetId = null;
		PmCb.state.activeBuildTargetId = null;
		PmCb.state.buildStartedAt = 0;
		PmCb.state.engagedProvinceId = null;
		PmCb.state.manualProvinceId = null;
		PmCb.state.pendingManualDetect = false;
		PmCb.state.statusText = 'Hlídač pozastaven — zapni tlačítkem níže nebo klávesou F9';
		PmCb.setTitleCommand('IDLE');
		if (!fromBridgePatch && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		return;
	}

	PmCb.state.armed = true;
	PmCb.state.userPaused = false;
	PmCb.state.stopReason = '';
	PmCb.state.consecutiveLosses = 0;
	PmCb.state.misclickCount = 0;

	const recentPreview = !PmCb.isOverAttritionLimit() &&
		PmCb.state.lastPreviewProvinceId !== null &&
		(Date.now() - PmCb.state.lastPreviewAt) < 25000;
	if (recentPreview) {
		const pid = PmCb.state.lastPreviewProvinceId;
		const chk = PmCb.checkProvinceEligibility(pid, null, { allowWithoutFocus: true });
		if (chk.ok) {
			if (typeof PmCb.noteFoughtProvince === 'function') PmCb.noteFoughtProvince(pid);
			PmCb.state.manualProvinceId = pid;
			PmCb.state.activeTargetId = pid;
			PmCb.state.engagedProvinceId = pid;
			PmCb.state.phase = 'FIGHT';
			PmCb.state.fightEnteredAt = Date.now();
			PmCb.state.lastBattleAt = 0;
			PmCb.evaluateAutopilot();
			if (!fromBridgePatch && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
			return;
		}
	}

	PmCb.state.phase = 'SCANNING';
	PmCb.evaluateAutopilot();
	if (!fromBridgePatch && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.runBuildStepOrFinish = function (nowMs, prefixTxt) {
	const bPid = PmCb.state.activeBuildTargetId;
	const bProv = (bPid !== null && bPid !== undefined) ? PmCb.state.provinces[bPid] : null;
	const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : PmCb.CAMP_MAX_SLOTS;
	const bWant = Math.min(slotCap, Number(bProv?.totalBuildingSlots) || 0);
	const bUsed = Number(bProv?.usedBuildingSlots) || 0;
	const bConfirmedFull = (bUsed >= bWant && bProv?._slotsSrc === 'server');
	const bPos = bProv ? PmCb.resolveSectorScreenTarget(PmCb.state.mapId, bProv.id) : null;

	if (!bProv || bProv.ownerId !== PmCb.state.ownParticipantId || bWant <= 0 || bConfirmedFull || !bPos || !bPos.ok) {
		PmCb.markBuildChecked(bPid, PmCb.BUILD_RETRY_COOLDOWN_MS);
		PmCb.finishActiveBuild('OBLEH_HOTOV');
		return;
	}
	const livePlan = (typeof PmCb.computeCampPlanForProvince === 'function') ? PmCb.computeCampPlanForProvince(bPid) : null;
	if (livePlan && livePlan.ready && livePlan.blockedTreasury && (!Array.isArray(livePlan.rows) || livePlan.rows.length === 0)) {
		PmCb.markBuildChecked(bPid, PmCb.BUILD_RETRY_COOLDOWN_MS);
		PmCb.state.statusText = `⚠️ ${bProv.short}: ${livePlan.reason || 'Pokladna < 80 000 surek — nestavím'}`;
		PmCb.finishActiveBuild('POKLADNA_POD_80K');
		return;
	}
	const winMs = (slotCap >= 3) ? (PmCb.BUILD_WINDOW_3_MS || 16800) : PmCb.BUILD_WINDOW_MS;
	if ((nowMs - (PmCb.state.buildStartedAt || 0)) >= winMs) {
		PmCb.markBuildChecked(bPid, PmCb.BUILD_RETRY_COOLDOWN_MS);
		PmCb.finishActiveBuild('OBLEH_ZKONTROLOVAN');
		return;
	}
	const needClicks = Math.max(1, bWant - bUsed);
	const modeLbl = (typeof PmCb.getCampBuildModeLabel === 'function') ? PmCb.getCampBuildModeLabel() : 'Polní tábor';
	PmCb.state.statusText = `${prefixTxt}Stavím obleh (${modeLbl}): ${bProv.short} (${bUsed}/${bWant} → doraz ${bPos.stopCode})`;
	PmCb.setTitleCommand(`BUILD:${bProv.id}:${bPos.stopCode}:${bPos.screenX}:${bPos.screenY}:${needClicks}`);
};

PmCb.startNextCampBuild = function (cand, nowMs, prefixTxt) {
	PmCb.state.phase = 'BUILD';
	PmCb.state.activeTargetId = null;
	PmCb.state.activeBuildTargetId = cand.id;
	PmCb.state.lastCampBuildPid = cand.id;
	PmCb.state.buildStartedAt = nowMs;
	PmCb.state.lastAutoActionAt = nowMs;
	PmCb.state.currentCameraStop = cand.pos.stopCode;
	const modeLbl = (typeof PmCb.getCampBuildModeLabel === 'function') ? PmCb.getCampBuildModeLabel() : 'Polní tábor';
	PmCb.state.statusText = `${prefixTxt}Stavím obleh (${modeLbl}): ${cand.short} (${cand.usedSlots}/${cand.wantSlots} → doraz ${cand.pos.stopCode})`;
	PmCb.setTitleCommand(`BUILD:${cand.id}:${cand.pos.stopCode}:${cand.pos.screenX}:${cand.pos.screenY}:${cand.needClicks}`);
};

PmCb.evaluateAutopilot = function () {
	if (PmCb.state.activeMap === 'gg' && typeof PmCb.disarmHammerBoxSuppression === 'function') {
		PmCb.disarmHammerBoxSuppression();
	}
	if (PmCb.state.calibWizard.active) return;

	const nowMs = Date.now();
	const nowSec = PmCb.nowSecForAutopilot();
	PmCb.enforceSeasonEndCampCutoff(nowSec);

	if (PmCb.state.testOverride) {
		if (nowMs < PmCb.state.testOverride.expiresAt) {
			PmCb.setTitleCommand(PmCb.state.testOverride.cmd);
			return;
		}
		PmCb.state.testOverride = null;
	}

	if (!PmCb.state.armed) {
		if (PmCb.state.phase !== 'STOPPED') {
			if (PmCb.state.activeMap === 'gg' && (!PmCb.state.statusText || PmCb.state.statusText.indexOf('Čekám na vstup') >= 0)) {
				PmCb.state.statusText = 'Hlídač pozastaven — zapni tlačítkem níže nebo klávesou F9';
			}
			PmCb.setTitleCommand('IDLE');
		}
		return;
	}

	if (PmCb.state.activeMap !== 'gg' || !PmCb.state.mapId) {
		const hasKnownProvs = Boolean(
			PmCb.state.mapId &&
			PmCb.state.provinces &&
			Object.keys(PmCb.state.provinces).length > 0
		);
		if (hasKnownProvs && !PmCb.isOverAttritionLimit()) {
			const cityTargets = PmCb.getWatchedTargets();
			const readyInCity = cityTargets.find((t) => t.eligibleNow);
			const soonInCity = cityTargets.find((t) =>
				!t.unlocked &&
				!t.atHoldCap &&
				t.adjacent &&
				(t.isFocus || PmCb.settings.fightUnmarked) &&
				(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty) &&
				t.remainingSec > 0 &&
				t.remainingSec <= (PmCb.CITY_ENTER_CB_LEAD_SEC || 65.0)
			);
			const urgentTarget = readyInCity || soonInCity;
			if (urgentTarget) {
				PmCb.state.statusText = readyInCity
					? `⚔️ Terč ${urgentTarget.short} je otevřený — přepínám z města do mapy CB...`
					: `⚡ Terč ${urgentTarget.short} za ${Math.ceil(urgentTarget.remainingSec)}s — přepínám z města do mapy CB...`;
				PmCb.setTitleCommand(`ENTER_CB:${urgentTarget.short}`);
				return;
			}
			const nextInCity = cityTargets.find((t) => !t.unlocked && !t.atHoldCap && t.adjacent && (t.isFocus || PmCb.settings.fightUnmarked));
			if (nextInCity) {
				PmCb.state.statusText = `⏳ Ve městě • ${nextInCity.short} za ${PmCb.formatCountdown(nextInCity.remainingSec)} — přepnu 1 min před bojem`;
				PmCb.setTitleCommand('WAIT:MIMO_CB');
				return;
			}
		}
		PmCb.state.statusText = 'Čekám na otevření mapy Cechovních bitev...';
		PmCb.setTitleCommand('WAIT:MIMO_CB');
		return;
	}

	if (typeof PmCb.disarmHammerBoxSuppression === 'function') {
		PmCb.disarmHammerBoxSuppression();
	}
	if (typeof PmCb.refreshKnownAdj20Sectors === 'function') {
		PmCb.refreshKnownAdj20Sectors();
	}

	if (!PmCb.settings.ignoreLimits && PmCb.state.attrition === null) {
		PmCb.state.statusText = 'Čekám na oslabení ze serveru (nebo klikni na odznak Oslabení)';
		PmCb.setTitleCommand('WAIT:OSLABENI_NEZNAME');
		return;
	}

	const overAttrition = PmCb.isOverAttritionLimit();
	if (overAttrition && !PmCb.settings.autoBuildCamps) {
		const cutoffNote = PmCb.state.campCutoffActive ? ' (konec CB < 12h, oblehy vypnuty)' : '';
		PmCb.disarmWithStop(
			`OSLABENI_${PmCb.state.attrition}`,
			`STOP: Oslabení ${PmCb.state.attrition} dosáhlo limitu ${PmCb.settings.maxAttrition}${cutoffNote}`
		);
		return;
	}

	if (overAttrition) {
		if (
			PmCb.state.phase === 'FIGHT' ||
			PmCb.state.phase === 'OPEN' ||
			PmCb.state.phase === 'PREP' ||
			PmCb.state.activeTargetId !== null ||
			PmCb.state.pendingManualDetect
		) {
			PmCb.triggerCloseAndNext(`OSLABENI_${PmCb.state.attrition}`);
			return;
		}

		if (PmCb.state.phase === 'CLOSING') {
			if (nowMs < PmCb.state.nextCooldownUntil) return;
			PmCb.state.phase = 'SCANNING';
		}

		const calibOnly = PmCb.getMapCalibration(PmCb.state.mapId);
		const limPrefix = `🏰 Limit osl. (${PmCb.state.attrition}/${PmCb.settings.maxAttrition}) • `;
		if (calibOnly && PmCb.state.phase === 'BUILD') {
			PmCb.runBuildStepOrFinish(nowMs, limPrefix);
			return;
		}

		const buildCandOnly = calibOnly ? PmCb.getCampBuildCandidates(nowMs)[0] : null;
		if (buildCandOnly) {
			PmCb.startNextCampBuild(buildCandOnly, nowMs, limPrefix);
			return;
		}

		if (calibOnly && Object.keys(PmCb.state.pendingCampPids || {}).length > 0) {
			PmCb.state.statusText = `${limPrefix}čekám na potvrzení dobytého sektoru pro stavbu tábora...`;
			PmCb.setTitleCommand('WAIT:POTVRZENI_SEKTORU');
			return;
		}

		const sigTaskOver = (calibOnly && typeof PmCb.getAutoSignalTask === 'function') ? PmCb.getAutoSignalTask(nowMs) : null;
		if (sigTaskOver) {
			if (!PmCb.state.activeSignalTask || PmCb.state.activeSignalTask.pid !== sigTaskOver.pid || PmCb.state.activeSignalTask.mode !== sigTaskOver.mode) {
				PmCb.state.activeSignalTask = { pid: sigTaskOver.pid, mode: sigTaskOver.mode, startedAt: nowMs };
			}
			if (sigTaskOver.mode === 'HOLD_STOP') {
				PmCb.state.statusText = `${limPrefix}🛡️🖐️ Dávám stopku před zavřením ${sigTaskOver.short} (${sigTaskOver.why})`;
			} else if (sigTaskOver.mode === 'UNSTOP') {
				PmCb.state.statusText = `${limPrefix}⚔️ Sundávám stopku ${sigTaskOver.short} (${sigTaskOver.why})`;
			} else if (sigTaskOver.mode === 'UNMARK') {
				PmCb.state.statusText = `${limPrefix}🧹 Odznačuji terč ${sigTaskOver.short} (${sigTaskOver.why})`;
			} else {
				PmCb.state.statusText = `${limPrefix}🎯 Značím 20% terč ${sigTaskOver.short}`;
			}
			PmCb.setTitleCommand(`SIGNAL:${sigTaskOver.mode}:${sigTaskOver.pid}:${sigTaskOver.pos.stopCode}:${sigTaskOver.pos.screenX}:${sigTaskOver.pos.screenY}`);
			return;
		}

		PmCb.state.pendingCampPids = {};
		PmCb.disarmWithStop(
			`OSLABENI_${PmCb.state.attrition}`,
			`STOP: Oslabení ${PmCb.state.attrition} dosáhlo limitu ${PmCb.settings.maxAttrition} (oblehy po bojích hotovy)`
		);
		return;
	}

	if (PmCb.state.phase === 'CLOSING') {
		if (nowMs < PmCb.state.nextCooldownUntil) return;
		PmCb.state.phase = 'SCANNING';
	}

	const targets = PmCb.getWatchedTargets();

	if (PmCb.state.phase === 'FIGHT') {
		if (PmCb.state.pendingManualDetect && PmCb.state.activeTargetId === null) {
			if ((nowMs - PmCb.state.fightEnteredAt) > PmCb.FIGHT_PRE_FIRST_BATTLE_MS) {
				PmCb.state.pendingManualDetect = false;
				PmCb.state.phase = 'SCANNING';
			} else {
				PmCb.state.statusText = '⚔️ Ručně otevřený útok — ověřuji sektor při 1. bitvě...';
				PmCb.setTitleCommand('FIGHT:MANUAL');
				return;
			}
		} else if (PmCb.state.activeTargetId !== null) {
			const curId = PmCb.state.activeTargetId;
			const isManual = (PmCb.state.manualProvinceId === curId);
			const check = PmCb.checkProvinceEligibility(curId, nowSec, { allowWithoutFocus: isManual || PmCb.settings.fightUnmarked });
			if (!check.ok) {
				PmCb.triggerCloseAndNext(check.code);
				return;
			}

			const curSig = PmCb.state.signals[curId] || null;
			const curRace = (typeof PmCb.getEnemyRaceMetrics === 'function')
				? PmCb.getEnemyRaceMetrics(check.prov, nowMs)
				: { active: false };
			if (curSig !== 'focus') {
				const openFocus = targets.find((t) => t.eligibleNow && t.isFocus && t.id !== curId);
				if (openFocus && Boolean(PmCb.getMapCalibration(PmCb.state.mapId))) {
					PmCb.triggerCloseAndNext(`TERC_${openFocus.short}`);
					return;
				}
				if (!isManual && Boolean(PmCb.getMapCalibration(PmCb.state.mapId)) && typeof PmCb.getAutoSignalTask === 'function') {
					const urgentSig = PmCb.getAutoSignalTask(nowMs);
					if (urgentSig && urgentSig.mode === 'UNSTOP' && urgentSig.canCloseNow && urgentSig.pid !== curId) {
						PmCb.triggerCloseAndNext(`DOKLEP_${urgentSig.short}`);
						return;
					}
				}
				if (
					PmCb.settings.ignoreLimits &&
					!isManual &&
					!curRace.active &&
					(nowMs - (PmCb.state.fightEnteredAt || 0)) >= 2500 &&
					Boolean(PmCb.getMapCalibration(PmCb.state.mapId))
				) {
					const raceTarget = targets.find((t) => t.eligibleNow && !t.isFocus && t.id !== curId && t.enemyStrongRace);
					if (raceTarget) {
						PmCb.triggerCloseAndNext(`SOUPER_${raceTarget.short}`);
						return;
					}
				}
			}

			const idleTimedOut = (PmCb.state.lastBattleAt > 0)
				? ((nowMs - PmCb.state.lastBattleAt) > PmCb.FIGHT_IDLE_RESET_MS)
				: ((nowMs - PmCb.state.fightEnteredAt) > PmCb.FIGHT_PRE_FIRST_BATTLE_MS);

			if (idleTimedOut) {
				if (isManual && !PmCb.settings.fightUnmarked && curSig !== 'focus') {
					PmCb.state.manualProvinceId = null;
					PmCb.state.activeTargetId = null;
					PmCb.state.phase = 'SCANNING';
				} else {
					PmCb.state.phase = 'OPEN';
					PmCb.state.openStartedAt = nowMs;
				}
			} else {
				const p = check.prov;
				const pr = check.prog;
				const hmNow = PmCb.getEffectiveStopMargin(p.id, PmCb.state.mapId);
				const holdNote = hmNow.isManualHeld
					? ` [✋-${hmNow.holdMargin}]`
					: (hmNow.isAllyHeld
						? ` [🤝-${hmNow.holdMargin}]`
						: (hmNow.isCenterHeld ? ` [🛡️-${hmNow.holdMargin}]` : ''));
				const progTxt = pr.maxProgress > 0 ? ` (${pr.progress}/${pr.maxProgress}${holdNote})` : holdNote;
				const attLabel = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
				const icon = (curSig === 'focus') ? '🎯' : '⚔️';
				const unlTag = PmCb.settings.ignoreLimits ? ' ♾️' : '';
				const raceTag = (PmCb.settings.ignoreLimits && curRace.active) ? ' 🔥' : '';
				PmCb.state.statusText = `${icon} Bojuji${unlTag}${raceTag}: ${p.short}${progTxt} • postih ${p.gainAttritionChance}% • osl. ${attLabel}`;
				PmCb.setTitleCommand(`FIGHT:${p.id}`);
				return;
			}
		}
	}

	if (PmCb.state.phase === 'OPEN' && PmCb.state.activeTargetId !== null) {
		const openChk = PmCb.checkProvinceEligibility(PmCb.state.activeTargetId, nowSec, { allowWithoutFocus: PmCb.settings.fightUnmarked });
		if (!openChk.ok && (nowMs - (PmCb.state.openStartedAt || 0)) > 150) {
			PmCb.triggerCloseAndNext(openChk.code);
			return;
		}
	}

	const calib = PmCb.getMapCalibration(PmCb.state.mapId);
	if (!calib) {
		const mName = PmCb.MAP_LABELS[PmCb.state.mapId] || PmCb.state.mapId;
		PmCb.state.statusText = `Chybí kalibrace pro ${mName} — klikni na Kalibrovat (nebo otevři Útok ručně)`;
		PmCb.setTitleCommand('WAIT:CHYBI_KALIBRACE');
		return;
	}

	const readyTarget = targets.find((t) => t.eligibleNow);
	const prepCandidate = !readyTarget ? targets.find((t) =>
		!t.unlocked &&
		!t.atHoldCap &&
		t.adjacent &&
		(t.isFocus || PmCb.settings.fightUnmarked) &&
		(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty) &&
		t.remainingSec > 0 &&
		t.remainingSec <= PmCb.PREP_LEAD_SEC
	) : null;

	const sigTask = (!prepCandidate && PmCb.state.phase !== 'BUILD' && typeof PmCb.getAutoSignalTask === 'function')
		? PmCb.getAutoSignalTask(nowMs)
		: null;
	if (sigTask) {
		PmCb.state.activeTargetId = null;
		PmCb.state.activeBuildTargetId = null;
		PmCb.state.buildStartedAt = 0;
		PmCb.state.phase = 'SIGNAL';
		PmCb.state.lastAutoActionAt = nowMs;
		PmCb.state.currentCameraStop = sigTask.pos.stopCode;
		if (!PmCb.state.activeSignalTask || PmCb.state.activeSignalTask.pid !== sigTask.pid || PmCb.state.activeSignalTask.mode !== sigTask.mode) {
			PmCb.state.activeSignalTask = { pid: sigTask.pid, mode: sigTask.mode, startedAt: nowMs };
		}
		if (sigTask.mode === 'HOLD_STOP') {
			PmCb.state.statusText = `🛡️🖐️ Dávám stopku před zavřením ${sigTask.short} (${sigTask.why} → doraz ${sigTask.pos.stopCode})`;
		} else if (sigTask.mode === 'UNSTOP') {
			PmCb.state.statusText = `⚔️ Sundávám naši stopku ${sigTask.short} (${sigTask.why} → doraz ${sigTask.pos.stopCode})`;
		} else if (sigTask.mode === 'UNMARK') {
			PmCb.state.statusText = `🧹 Odznačuji terč ${sigTask.short} (${sigTask.why} → doraz ${sigTask.pos.stopCode})`;
		} else {
			PmCb.state.statusText = `🎯 Značím 20% terč ${sigTask.short} (${sigTask.unlocked ? 'otevřený' : PmCb.formatCountdown(sigTask.remainingSec)} → doraz ${sigTask.pos.stopCode})`;
		}
		PmCb.setTitleCommand(`SIGNAL:${sigTask.mode}:${sigTask.pid}:${sigTask.pos.stopCode}:${sigTask.pos.screenX}:${sigTask.pos.screenY}`);
		return;
	}

	if (readyTarget) {
		const pos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, readyTarget.id);
		if (!pos.ok) {
			PmCb.state.statusText = 'Chyba výpočtu souřadnic sektoru — překalibruj mapu';
			PmCb.setTitleCommand('WAIT:CHYBA_POZICE');
			return;
		}
		PmCb.state.activeBuildTargetId = null;
		PmCb.state.buildStartedAt = 0;
		const wasPrepped = (PmCb.state.phase === 'PREP' && PmCb.state.activeTargetId === readyTarget.id);
		const isNewTarget = !wasPrepped && (PmCb.state.activeTargetId !== readyTarget.id || PmCb.state.phase !== 'OPEN');
		if (PmCb.state.phase !== 'OPEN' || PmCb.state.activeTargetId !== readyTarget.id) {
			PmCb.state.openStartedAt = nowMs;
		}
		if (typeof PmCb.noteFoughtProvince === 'function') PmCb.noteFoughtProvince(readyTarget.id);
		PmCb.state.activeTargetId = readyTarget.id;
		PmCb.state.phase = 'OPEN';
		PmCb.state.lastAutoActionAt = nowMs;
		PmCb.state.currentCameraStop = pos.stopCode;
		const icon = readyTarget.isFocus ? '🎯' : '⚔️';
		const modeTag = PmCb.settings.ignoreLimits ? '♾️ ' : '';
		const raceNote = (PmCb.settings.ignoreLimits && readyTarget.enemyRacing) ? ' 🔥 soupeř jede' : '';
		PmCb.state.statusText = `${icon} ${modeTag}Otevírám ${readyTarget.short} (${readyTarget.penalty}%${raceNote}, doraz ${pos.stopCode})`;
		if (isNewTarget) PmCb.playTone('start');
		PmCb.setTitleCommand(`OPEN:${readyTarget.id}:${pos.stopCode}:${pos.screenX}:${pos.screenY}`);
		return;
	}

	if (prepCandidate) {
		const prepPos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, prepCandidate.id);
		if (prepPos.ok) {
			PmCb.state.activeBuildTargetId = null;
			PmCb.state.buildStartedAt = 0;
			const isNewPrep = (PmCb.state.phase !== 'PREP' || PmCb.state.activeTargetId !== prepCandidate.id);
			PmCb.state.phase = 'PREP';
			PmCb.state.activeTargetId = prepCandidate.id;
			PmCb.state.lastAutoActionAt = nowMs;
			PmCb.state.currentCameraStop = prepPos.stopCode;
			const pIcon = prepCandidate.isFocus ? '🎯 ' : '⚔️ ';
			PmCb.state.statusText = `⚡ Příprava na ${pIcon}${prepCandidate.short} (${prepCandidate.remainingSec.toFixed(1)}s → doraz ${prepPos.stopCode})`;
			if (isNewPrep) PmCb.playTone('calib');
			PmCb.setTitleCommand(`PREP:${prepCandidate.id}:${prepPos.stopCode}:${prepPos.screenX}:${prepPos.screenY}`);
			return;
		}
	}

	const soonestFightLock = targets.find((t) =>
		!t.unlocked &&
		!t.atHoldCap &&
		t.adjacent &&
		(t.isFocus || PmCb.settings.fightUnmarked) &&
		(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty)
	);

	if (PmCb.state.phase === 'BUILD') {
		if (!PmCb.settings.autoBuildCamps || (soonestFightLock && soonestFightLock.remainingSec <= PmCb.BUILD_ABORT_SEC)) {
			PmCb.finishActiveBuild('PREDNOST_BOJE');
			return;
		}
		PmCb.runBuildStepOrFinish(nowMs, '🏰 ');
		return;
	}

	if (PmCb.settings.autoBuildCamps && (!soonestFightLock || soonestFightLock.remainingSec >= PmCb.BUILD_MIN_IDLE_SEC)) {
		const buildCand = PmCb.getCampBuildCandidates(nowMs)[0];
		if (buildCand) {
			PmCb.startNextCampBuild(buildCand, nowMs, '🏰 ');
			return;
		}
	}

	PmCb.state.phase = 'SCANNING';
	PmCb.state.activeTargetId = null;
	PmCb.state.activeBuildTargetId = null;

	const nextLocked = targets.find((t) => !t.unlocked && !t.atHoldCap && t.adjacent && (t.isFocus || PmCb.settings.fightUnmarked));
	if (nextLocked) {
		const penNote = (PmCb.settings.ignoreLimits || nextLocked.penalty <= PmCb.settings.maxPenalty)
			? `${nextLocked.penalty}% OK`
			: `postih ${nextLocked.penalty}%`;
		const tagIcon = nextLocked.isFocus ? '🎯 ' : '';
		PmCb.state.statusText = `⏳ Čekám na ${tagIcon}${nextLocked.short}: ${PmCb.formatCountdown(nextLocked.remainingSec)} (${penNote})`;
		PmCb.setTitleCommand(`WAIT:${nextLocked.short}_${Math.ceil(nextLocked.remainingSec)}s`);
		return;
	}

	const heldPaused = targets.find((t) =>
		t.unlocked &&
		t.adjacent &&
		t.atHoldCap &&
		(
			String(t.reason || '').indexOf('DRZIM_') === 0 ||
			String(t.reason || '').indexOf('SPOJENEC_') === 0 ||
			String(t.reason || '').indexOf('HLIDAM_STRED_') === 0
		)
	);
	if (heldPaused) {
		const rStr = String(heldPaused.reason || '');
		const isAllyHold = rStr.indexOf('SPOJENEC_') === 0;
		const isCenterGuard = rStr.indexOf('HLIDAM_STRED_') === 0;
		if (isAllyHold) {
			const allyPart = heldPaused.allyName ? ` (${heldPaused.allyName})` : '';
			PmCb.state.statusText = `🤝 Spojenec${allyPart}: nezavírám okolí domečku ${heldPaused.short} (${heldPaused.progress}/${heldPaused.maxProgress})`;
			PmCb.setTitleCommand(`WAIT:SPOJENEC_${heldPaused.short}`);
		} else if (isCenterGuard) {
			PmCb.state.statusText = `🛡️ Hlídám střed (1–2): ${heldPaused.short} (${heldPaused.progress}/${heldPaused.maxProgress}) — zavřu, jakmile soupeř vezme okolí`;
			PmCb.setTitleCommand(`WAIT:HLIDAM_${heldPaused.short}`);
		} else {
			PmCb.state.statusText = `✋ Držím před koncem: ${heldPaused.short} (${heldPaused.progress}/${heldPaused.maxProgress}) — čekám na další sektor`;
			PmCb.setTitleCommand(`WAIT:DRZIM_${heldPaused.short}`);
		}
		return;
	}

	if (!PmCb.settings.ignoreLimits) {
		const highPen = targets.find((t) => t.unlocked && t.adjacent && t.penalty > PmCb.settings.maxPenalty);
		if (highPen) {
			PmCb.state.statusText = `🛡️ Čekám: terč ${highPen.short} má postih ${highPen.penalty}% (limit ${PmCb.settings.maxPenalty}%)`;
			PmCb.setTitleCommand(`WAIT:POSTIH_${highPen.penalty}`);
			return;
		}
	}

	const qCamps = Object.keys(PmCb.state.pendingCampPids || {}).length;
	const campTag = PmCb.settings.autoBuildCamps ? (qCamps > 0 ? ` + 🏰 čeká ${qCamps}` : ' + 🏰 po boji') : '';
	PmCb.state.statusText = PmCb.settings.fightUnmarked
		? (PmCb.settings.ignoreLimits
			? `🔍 Hlídám mapu (♾️ vše otevřené${campTag}) — čekám na sousední sektor`
			: `🔍 Hlídám mapu${campTag} — žádný otevřený sektor do ${PmCb.settings.maxPenalty}%`)
		: (PmCb.settings.ignoreLimits
			? `🔍 Hlídám terče 🎯 (♾️ bez limitů${campTag}) — nebo otevři Útok ručně`
			: `🔍 Hlídám terče 🎯 do ${PmCb.settings.maxPenalty}%${campTag} — nebo otevři Útok ručně`);
	PmCb.setTitleCommand('WAIT:ZADNY_TERC');
};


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


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.AUTO_MARK_KEY = 'PmCbStit.AutoMark20.v3';
PmCb.ENEMY_RACE_KEEP_MS = 25000;
PmCb.ENEMY_RACE_ACTIVE_MS = 18000;
PmCb.ENEMY_RACE_STRONG_MS = 15000;
PmCb.ENEMY_RACE_STRONG_MIN_HITS = 2;
PmCb.SIGNAL_TASK_WINDOW_MS = 7500;
PmCb.SELF_SIGNAL_EXPECT_MS = 12000;
PmCb.FOREIGN_SIGNAL_QUIET_MS = 15 * 60 * 1000;
PmCb.MAX_OWN_AUTO_TARGETS = 1;
PmCb.MAX_TOTAL_TARGETS_CAP = 3;

PmCb.ensureAutoMarkContainers = function () {
	const st = PmCb.state;
	if (!st) return null;
	if (!st.autoMarked20Pids || typeof st.autoMarked20Pids !== 'object') st.autoMarked20Pids = {};
	if (!st.autoHoldStopPids || typeof st.autoHoldStopPids !== 'object') st.autoHoldStopPids = {};
	if (!st.officerBlockedHoldStopPids || typeof st.officerBlockedHoldStopPids !== 'object') st.officerBlockedHoldStopPids = {};
	if (!st.markCooldownUntil || typeof st.markCooldownUntil !== 'object') st.markCooldownUntil = {};
	if (!st.recentSelfSignalPlan || typeof st.recentSelfSignalPlan !== 'object') st.recentSelfSignalPlan = {};
	if (!st.recentSelfMarkAt || typeof st.recentSelfMarkAt !== 'object') st.recentSelfMarkAt = {};
	if (!st.recentSelfUnmarkAt || typeof st.recentSelfUnmarkAt !== 'object') st.recentSelfUnmarkAt = {};
	if (!st.recentSelfStopChangeAt || typeof st.recentSelfStopChangeAt !== 'object') st.recentSelfStopChangeAt = {};
	if (typeof st.lastForeignSignalAt !== 'number' || !Number.isFinite(st.lastForeignSignalAt)) st.lastForeignSignalAt = 0;
	if (typeof st.noOfficerRights !== 'boolean') st.noOfficerRights = false;
	if (st.activeSignalTask === undefined) st.activeSignalTask = null;
	return st;
};

PmCb.sanitizePidOwnerMap = function (rawObj) {
	const out = {};
	if (!rawObj || typeof rawObj !== 'object') return out;
	for (const [k, v] of Object.entries(rawObj)) {
		const pid = Number(k);
		const owner = Number(v);
		if (Number.isInteger(pid) && pid >= 0 && pid <= 120 && Number.isFinite(owner)) {
			out[pid] = owner;
		}
	}
	return out;
};

PmCb.loadAutoMarkState = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	try {
		localStorage.removeItem('PmCbStit.AutoMark20.v1');
		localStorage.removeItem('PmCbStit.AutoMark20.v2');
	} catch (_) {}
	try {
		const raw = localStorage.getItem(PmCb.AUTO_MARK_KEY);
		if (!raw) {
			st.autoMarkRoundKey = curRk;
			return;
		}
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || (curRk && parsed.roundKey && parsed.roundKey !== curRk)) {
			st.autoMarkRoundKey = curRk;
			st.autoMarked20Pids = {};
			st.autoHoldStopPids = {};
			st.officerBlockedHoldStopPids = {};
			st.lastForeignSignalAt = 0;
			return;
		}
		st.autoMarkRoundKey = parsed.roundKey || curRk;
		st.autoMarked20Pids = PmCb.sanitizePidOwnerMap(parsed.autoMarked20Pids);
		st.autoHoldStopPids = PmCb.sanitizePidOwnerMap(parsed.autoHoldStopPids);
		st.officerBlockedHoldStopPids = PmCb.sanitizePidOwnerMap(parsed.officerBlockedHoldStopPids);
		st.lastForeignSignalAt = Math.max(0, Number(parsed.lastForeignSignalAt) || 0);
	} catch (_) {
		st.autoMarkRoundKey = curRk;
	}
};

PmCb.saveAutoMarkState = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	if (curRk && st.autoMarkRoundKey && st.autoMarkRoundKey !== curRk) {
		st.autoMarked20Pids = {};
		st.autoHoldStopPids = {};
		st.officerBlockedHoldStopPids = {};
		st.lastForeignSignalAt = 0;
	}
	st.autoMarkRoundKey = curRk;
	try {
		localStorage.setItem(PmCb.AUTO_MARK_KEY, JSON.stringify({
			roundKey: curRk,
			autoMarked20Pids: st.autoMarked20Pids,
			autoHoldStopPids: st.autoHoldStopPids,
			officerBlockedHoldStopPids: st.officerBlockedHoldStopPids,
			lastForeignSignalAt: st.lastForeignSignalAt
		}));
	} catch (_) {}
};

PmCb.clearAutoMarkRoundState = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st) return;
	st.autoMarked20Pids = {};
	st.autoHoldStopPids = {};
	st.officerBlockedHoldStopPids = {};
	st.markCooldownUntil = {};
	st.recentSelfSignalPlan = {};
	st.recentSelfMarkAt = {};
	st.recentSelfUnmarkAt = {};
	st.recentSelfStopChangeAt = {};
	st.lastForeignSignalAt = 0;
	st.activeSignalTask = null;
	PmCb.saveAutoMarkState();
};

PmCb.getForeignSignalPauseRemainingMs = function (nowMs) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || !st.lastForeignSignalAt) return 0;
	const tNow = nowMs || Date.now();
	return Math.max(0, st.lastForeignSignalAt + (PmCb.FOREIGN_SIGNAL_QUIET_MS || 900000) - tNow);
};

PmCb.getEffectiveProvinceSignal = function (provId) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return '';
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return '';
	const direct = st.signals && st.signals[pid];
	if (direct === 'focus' || direct === 'ignore') return direct;

	const nowMs = Date.now();
	const recentCleared = (
		((Number(st.recentSelfUnmarkAt[pid]) || 0) > 0 && (nowMs - st.recentSelfUnmarkAt[pid]) < 4500) ||
		((Number(st.recentSelfStopChangeAt[pid]) || 0) > 0 && (nowMs - st.recentSelfStopChangeAt[pid]) < 4500)
	);
	if (recentCleared) return '';

	try {
		const gf = (typeof GuildFights !== 'undefined') ? GuildFights : window.GuildFights;
		const md = gf && gf.MapData;
		if (md && md.map && (!st.mapId || md.map.id === st.mapId)) {
			const fh = (typeof FH !== 'undefined') ? FH : window.FH;
			const ownPart = Array.isArray(md.battlegroundParticipants)
				? md.battlegroundParticipants.find((p, idx) =>
					p && ((st.ownParticipantId !== null && (p.participantId ?? idx) === st.ownParticipantId) ||
						(p.clan && fh?.Guild?.ID !== undefined && p.clan.id === fh.Guild.ID)))
				: null;
			if (ownPart && Array.isArray(ownPart.signals)) {
				const entry = ownPart.signals.find((s) => s && (Number(s.provinceId) || 0) === pid);
				const norm = entry ? PmCb.normalizeSignalToken(entry.signal) : '';
				if (norm === 'focus' || norm === 'ignore') {
					st.signals[pid] = norm;
					return norm;
				}
			}
		}
	} catch (_) {}
	return '';
};

PmCb.isOwnAutoHoldStop = function (provId) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return false;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return false;
	const prov = st.provinces && st.provinces[pid];
	if (!prov || typeof prov.ownerId !== 'number') return false;
	return PmCb.getEffectiveProvinceSignal(pid) === 'ignore' && st.autoHoldStopPids[pid] === prov.ownerId;
};

PmCb.isAllyParticipant = function (participantId) {
	if (participantId === null || participantId === undefined) return false;
	if (typeof PmCb.ensureAllyRoundValid === 'function') PmCb.ensureAllyRoundValid();
	const sel = PmCb.settings && PmCb.settings.allyGuildIds;
	if (!Array.isArray(sel) || sel.length === 0) return false;
	const partId = Number(participantId);
	if (!Number.isFinite(partId)) return false;
	const guilds = (PmCb.state && Array.isArray(PmCb.state.cbGuilds)) ? PmCb.state.cbGuilds : [];
	for (const g of guilds) {
		if (g && Number(g.participantId) === partId && sel.indexOf(g.guildId) >= 0) {
			return true;
		}
	}
	return false;
};

PmCb.noteProvinceEnemyProgress = function (prevProv, nextConquestProgress, ownerId, isInitialLoad, ownerChanged) {
	if (isInitialLoad || ownerChanged || !prevProv || typeof prevProv !== 'object') {
		return [];
	}
	const nowMs = Date.now();
	const keepCutoff = nowMs - (PmCb.ENEMY_RACE_KEEP_MS || 25000);
	const prevStamps = Array.isArray(prevProv._enemyHitStamps)
		? prevProv._enemyHitStamps.filter((ts) => typeof ts === 'number' && ts >= keepCutoff)
		: [];
	if (!Array.isArray(nextConquestProgress)) {
		return prevStamps;
	}
	const ownId = PmCb.state ? PmCb.state.ownParticipantId : null;
	if (ownId !== null && ownId !== undefined && ownerId === ownId) {
		return [];
	}
	const prevByPart = {};
	const prevList = Array.isArray(prevProv.conquestProgress) ? prevProv.conquestProgress : [];
	for (const item of prevList) {
		if (item && typeof item.participantId === 'number') {
			prevByPart[item.participantId] = Number(item.progress) || 0;
		}
	}
	for (const entry of nextConquestProgress) {
		if (!entry || typeof entry.participantId !== 'number') continue;
		const partId = entry.participantId;
		if (ownId !== null && ownId !== undefined && partId === ownId) continue;
		if (partId === ownerId) continue;
		if (PmCb.isAllyParticipant(partId)) continue;
		const nextProg = Number(entry.progress) || 0;
		const prevProg = Number(prevByPart[partId]) || 0;
		if (nextProg > prevProg) {
			const hits = Math.min(8, Math.max(1, nextProg - prevProg));
			for (let i = 0; i < hits; i++) {
				prevStamps.push(nowMs);
			}
		}
	}
	return prevStamps.length > 60 ? prevStamps.slice(-60) : prevStamps;
};

PmCb.getEnemyRaceMetrics = function (prov, nowMs) {
	if (!prov || typeof prov !== 'object') {
		return { active: false, strongRace: false, hits18s: 0, hits15s: 0, enemyProgress: 0, enemyRatio: 0 };
	}
	const tNow = nowMs || Date.now();
	const ownId = PmCb.state ? PmCb.state.ownParticipantId : null;
	const list = Array.isArray(prov.conquestProgress) ? prov.conquestProgress : [];
	let maxProg = 0;
	let enemyProg = 0;
	for (const entry of list) {
		if (!entry) continue;
		if ((entry.maxProgress || 0) > maxProg) maxProg = entry.maxProgress;
		const partId = entry.participantId;
		if (ownId !== null && ownId !== undefined && partId === ownId) continue;
		if (PmCb.isAllyParticipant(partId)) continue;
		if ((entry.progress || 0) > enemyProg) {
			enemyProg = entry.progress || 0;
		}
	}
	const stamps = Array.isArray(prov._enemyHitStamps) ? prov._enemyHitStamps : [];
	let hits18s = 0;
	let hits15s = 0;
	const activeWin = PmCb.ENEMY_RACE_ACTIVE_MS || 18000;
	const strongWin = PmCb.ENEMY_RACE_STRONG_MS || 15000;
	for (let i = stamps.length - 1; i >= 0; i--) {
		const dt = tNow - stamps[i];
		if (dt <= activeWin) hits18s += 1;
		if (dt <= strongWin) hits15s += 1;
	}
	const minStrong = PmCb.ENEMY_RACE_STRONG_MIN_HITS || 2;
	return {
		active: hits18s >= 1,
		strongRace: hits15s >= minStrong,
		hits18s,
		hits15s,
		enemyProgress: enemyProg,
		enemyRatio: maxProg > 0 ? (enemyProg / maxProg) : 0
	};
};

PmCb.onProvinceOwnerChangedForSignals = function (provId) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid)) return;
	let dirty = false;
	if (pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
	if (pid in st.autoHoldStopPids) { delete st.autoHoldStopPids[pid]; dirty = true; }
	if (pid in st.officerBlockedHoldStopPids) { delete st.officerBlockedHoldStopPids[pid]; dirty = true; }
	delete st.markCooldownUntil[pid];
	delete st.recentSelfSignalPlan[pid];
	delete st.recentSelfMarkAt[pid];
	delete st.recentSelfUnmarkAt[pid];
	delete st.recentSelfStopChangeAt[pid];
	if (st.activeSignalTask && st.activeSignalTask.pid === pid) {
		st.activeSignalTask = null;
	}
	if (dirty) PmCb.saveAutoMarkState();
};

PmCb.hasMatchingSelfSignalExpectation = function (pid, expectedMode, nowMs) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st) return false;
	const winMs = PmCb.SELF_SIGNAL_EXPECT_MS || 12000;
	if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === expectedMode) {
		return true;
	}
	const planned = st.recentSelfSignalPlan && st.recentSelfSignalPlan[pid];
	if (planned && planned.mode === expectedMode && (nowMs - (planned.at || 0)) <= winMs) {
		return true;
	}
	if (expectedMode === 'MARK' && (nowMs - (Number(st.recentSelfMarkAt[pid]) || 0)) <= winMs) return true;
	if (expectedMode === 'UNMARK' && (nowMs - (Number(st.recentSelfUnmarkAt[pid]) || 0)) <= winMs) return true;
	if ((expectedMode === 'HOLD_STOP' || expectedMode === 'UNSTOP') && (nowMs - (Number(st.recentSelfStopChangeAt[pid]) || 0)) <= winMs) {
		return true;
	}
	return false;
};

PmCb.onNetworkSignalChanged = function (provId, prevSig, nextSig, isInitialSnapshot) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return;
	const prov = st.provinces && st.provinces[pid];
	const ownerId = (prov && typeof prov.ownerId === 'number') ? prov.ownerId : -1;
	const nowMs = Date.now();
	let dirty = false;

	if (isInitialSnapshot) {
		if (!nextSig && pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
		if (nextSig !== 'ignore' && pid in st.autoHoldStopPids) { delete st.autoHoldStopPids[pid]; dirty = true; }
		if (dirty) PmCb.saveAutoMarkState();
		return;
	}

	if (nextSig === 'focus') {
		const isSelfMark = (ownerId >= 0 && st.autoMarked20Pids[pid] === ownerId) || PmCb.hasMatchingSelfSignalExpectation(pid, 'MARK', nowMs);
		if (pid in st.autoHoldStopPids) {
			delete st.autoHoldStopPids[pid];
			if (!isSelfMark && ownerId >= 0 && PmCb.settings && PmCb.settings.guardCenterRings) {
				st.officerBlockedHoldStopPids[pid] = ownerId;
			}
			dirty = true;
		}
		if (isSelfMark) {
			if (ownerId >= 0 && st.autoMarked20Pids[pid] !== ownerId) {
				st.autoMarked20Pids[pid] = ownerId;
				dirty = true;
			}
			if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'MARK') {
				st.activeSignalTask = null;
			}
		} else {
			// Jiny velitel dal terc -> 15 minut STOP pro nase automaticke znaceni!
			st.lastForeignSignalAt = nowMs;
			delete st.autoMarked20Pids[pid];
			if (st.activeSignalTask && (st.activeSignalTask.mode === 'MARK' || st.activeSignalTask.mode === 'UNMARK')) {
				st.activeSignalTask = null;
			}
			dirty = true;
		}
	} else if (nextSig === 'ignore') {
		const isSelfStop = (ownerId >= 0 && st.autoHoldStopPids[pid] === ownerId) || PmCb.hasMatchingSelfSignalExpectation(pid, 'HOLD_STOP', nowMs);
		if (pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
		if (isSelfStop) {
			if (ownerId >= 0 && st.autoHoldStopPids[pid] !== ownerId) {
				st.autoHoldStopPids[pid] = ownerId;
				dirty = true;
			}
			if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'HOLD_STOP') {
				st.activeSignalTask = null;
			}
		} else {
			// Jiny velitel dal stopku -> 15 minut STOP pro nase automaticke znaceni!
			st.lastForeignSignalAt = nowMs;
			delete st.autoHoldStopPids[pid];
			if (st.activeSignalTask) st.activeSignalTask = null;
			dirty = true;
		}
	} else if (!nextSig && prevSig === 'focus') {
		// Pokud byla provincie prave dobyta nasim cechem, odznaceni udelal server — neni to zasah velitele
		const conqueredByUs = Boolean(prov && st.ownParticipantId !== null && prov.ownerId === st.ownParticipantId);
		const isSelfUnmark = conqueredByUs || PmCb.hasMatchingSelfSignalExpectation(pid, 'UNMARK', nowMs);
		if (pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
		if (isSelfUnmark) {
			if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNMARK') {
				st.activeSignalTask = null;
			}
		} else {
			// Jiny velitel rucne odskrtl terc -> 15 minut STOP!
			st.lastForeignSignalAt = nowMs;
			if (st.activeSignalTask && (st.activeSignalTask.mode === 'MARK' || st.activeSignalTask.mode === 'UNMARK')) {
				st.activeSignalTask = null;
			}
			dirty = true;
		}
	} else if (!nextSig && prevSig === 'ignore') {
		const conqueredByUs = Boolean(prov && st.ownParticipantId !== null && prov.ownerId === st.ownParticipantId);
		const isSelfUnstop = conqueredByUs || PmCb.hasMatchingSelfSignalExpectation(pid, 'UNSTOP', nowMs);
		if (!isSelfUnstop && ownerId >= 0 && st.autoHoldStopPids[pid] === ownerId && PmCb.settings && PmCb.settings.guardCenterRings) {
			st.officerBlockedHoldStopPids[pid] = ownerId;
		}
		if (pid in st.autoHoldStopPids) { delete st.autoHoldStopPids[pid]; dirty = true; }
		if (isSelfUnstop) {
			if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNSTOP') {
				st.activeSignalTask = null;
			}
		} else {
			st.lastForeignSignalAt = nowMs;
			dirty = true;
		}
	}

	if (dirty) PmCb.saveAutoMarkState();
};

PmCb.reconcileSignalsSnapshot = function (prevMap, nextMap, isInitialSnapshot) {
	const prev = (prevMap && typeof prevMap === 'object') ? prevMap : {};
	const next = (nextMap && typeof nextMap === 'object') ? nextMap : {};
	const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)]);
	for (const rawKey of allKeys) {
		const pid = Number(rawKey);
		if (!Number.isFinite(pid) || pid < 0) continue;
		const pSig = prev[pid] || '';
		const nSig = next[pid] || '';
		if (pSig !== nSig || isInitialSnapshot) {
			PmCb.onNetworkSignalChanged(pid, pSig, nSig, Boolean(isInitialSnapshot));
		}
	}
};

PmCb.cleanupStaleSignalOwners = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || !st.mapId || st.ownParticipantId === null || st.ownParticipantId === undefined) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	if (curRk && st.autoMarkRoundKey && st.autoMarkRoundKey !== curRk) {
		PmCb.clearAutoMarkRoundState();
		return;
	}
	const ownId = st.ownParticipantId;
	let dirty = false;
	for (const [k, savedOwner] of Object.entries(st.autoMarked20Pids)) {
		const pid = Number(k);
		const prov = st.provinces && st.provinces[pid];
		if (!prov || prov.ownerId === ownId || prov.ownerId !== savedOwner) {
			delete st.autoMarked20Pids[pid];
			dirty = true;
		}
	}
	for (const [k, savedOwner] of Object.entries(st.autoHoldStopPids)) {
		const pid = Number(k);
		const prov = st.provinces && st.provinces[pid];
		if (!prov || prov.ownerId === ownId || prov.ownerId !== savedOwner) {
			delete st.autoHoldStopPids[pid];
			dirty = true;
		}
	}
	for (const [k, savedOwner] of Object.entries(st.officerBlockedHoldStopPids)) {
		const pid = Number(k);
		const prov = st.provinces && st.provinces[pid];
		if (!prov || prov.ownerId === ownId || prov.ownerId !== savedOwner) {
			delete st.officerBlockedHoldStopPids[pid];
			dirty = true;
		}
	}
	if (dirty) PmCb.saveAutoMarkState();
};

PmCb.rememberPlannedSignalTask = function (task, nowMs) {
	const st = PmCb.ensureAutoMarkContainers();
	if (st && task && st.armed) {
		st.recentSelfSignalPlan[task.pid] = { mode: task.mode, at: nowMs || Date.now() };
	}
	return task;
};

PmCb.getAutoSignalTask = function (nowMs) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || !PmCb.settings) return null;
	const wantAutoMark20 = Boolean(PmCb.settings.autoMarkTarget20);
	const wantGuardCenter = Boolean(PmCb.settings.guardCenterRings);
	const hasActiveHoldStops = Object.keys(st.autoHoldStopPids || {}).length > 0;
	if (!wantAutoMark20 && !wantGuardCenter && !hasActiveHoldStops) {
		st.activeSignalTask = null;
		return null;
	}
	if (st.noOfficerRights) {
		st.activeSignalTask = null;
		return null;
	}
	const mapId = st.mapId;
	const ownId = st.ownParticipantId;
	if (!mapId || ownId === null || ownId === undefined) return null;
	if (typeof PmCb.getMapCalibration !== 'function' || !PmCb.getMapCalibration(mapId)) return null;

	const tNow = nowMs || Date.now();
	const nowSec = (typeof PmCb.nowSecForAutopilot === 'function') ? PmCb.nowSecForAutopilot() : (tNow / 1000);
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	PmCb.cleanupStaleSignalOwners();

	if (st.activeSignalTask && (tNow - (st.activeSignalTask.startedAt || 0)) >= (PmCb.SIGNAL_TASK_WINDOW_MS || 7500)) {
		st.markCooldownUntil[st.activeSignalTask.pid] = tNow + 7000;
		st.activeSignalTask = null;
	}

	const unstopCands = [];
	const holdStopCands = [];
	let holdMapDirty = false;

	// 1) Ochranna stopka Stredu 1-2 (HOLD_STOP / UNSTOP)
	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		if ((Number(st.markCooldownUntil[pid]) || 0) > tNow) continue;
		const sig = PmCb.getEffectiveProvinceSignal(pid);
		const isOwnHoldStop = (st.autoHoldStopPids[pid] === prov.ownerId);
		const adj = PmCb.isAdjacentToOwn(pid);
		const pen = (typeof prov.gainAttritionChance === 'number') ? prov.gainAttritionChance : 100;
		const hm = (typeof PmCb.getEffectiveStopMargin === 'function')
			? PmCb.getEffectiveStopMargin(pid, mapId)
			: { isAllyHeld: false, isManualHeld: false, isCenterHeld: false, effMargin: 0 };
		const prog = (typeof PmCb.getOwnProgress === 'function') ? PmCb.getOwnProgress(prov) : { progress: 0, maxProgress: 0 };
		const atHoldCap = Boolean(hm.effMargin > 0 && prog.maxProgress > 0 && prog.progress >= Math.max(0, prog.maxProgress - hm.effMargin));
		const atCenterHoldCap = Boolean(hm.isCenterHeld && atHoldCap);
		const unlocked = !prov.lockedUntil || prov.lockedUntil <= (nowSec + earlySec);
		const remSec = prov.lockedUntil ? Math.max(0, prov.lockedUntil - nowSec) : 0;

		if (isOwnHoldStop && sig !== 'ignore') {
			delete st.autoHoldStopPids[pid];
			holdMapDirty = true;
		}
		if (isOwnHoldStop && sig === 'ignore') {
			if (!atCenterHoldCap || !adj || !wantGuardCenter) {
				const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
				if (pos && pos.ok && pos.safe) {
					const why = !adj
						? 'ztracen přístup'
						: (!wantGuardCenter ? 'hlídání středu vypnuto' : 'soupeř vzal okolí — jdu zavřít');
					unstopCands.push({ mode: 'UNSTOP', pid, short: prov.short, penalty: pen, unlocked, remainingSec: remSec, canCloseNow: Boolean(adj && unlocked), why, pos });
				}
			}
			continue;
		}
		if (
			sig !== 'ignore' &&
			wantGuardCenter &&
			unlocked &&
			adj &&
			atCenterHoldCap &&
			!hm.isManualHeld &&
			!hm.isAllyHeld &&
			st.officerBlockedHoldStopPids[pid] !== prov.ownerId
		) {
			const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
			if (pos && pos.ok && pos.safe) {
				holdStopCands.push({ mode: 'HOLD_STOP', pid, short: prov.short, penalty: pen, unlocked: true, remainingSec: 0, why: `${prog.progress}/${prog.maxProgress} — držím Střed 1–2`, pos });
			}
		}
	}
	if (holdMapDirty) PmCb.saveAutoMarkState();

	if (unstopCands.length > 0) {
		unstopCands.sort((a, b) => (a.canCloseNow !== b.canCloseNow) ? (a.canCloseNow ? -1 : 1) : (a.pid - b.pid));
		return PmCb.rememberPlannedSignalTask(unstopCands[0], tNow);
	}
	if (holdStopCands.length > 0) {
		holdStopCands.sort((a, b) => a.pid - b.pid);
		return PmCb.rememberPlannedSignalTask(holdStopCands[0], tNow);
	}

	// 2) Znaceni 20% tercu: max. 1 vlastni auto-terc, STOP na 15 min po zasahu jineho velitele, ZADNE preznacovani!
	if (!wantAutoMark20) {
		st.activeSignalTask = null;
		return null;
	}
	if (PmCb.getForeignSignalPauseRemainingMs(tNow) > 0) {
		st.activeSignalTask = null;
		return null;
	}

	const ownInvalidUnmark = [];
	const markCands = [];
	let totalValidFocusCount = 0;
	let ownAutoFocusCount = 0;
	let hasOpenReachableFocus = false;
	let earliestLockedFocusRemSec = Infinity;

	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		const sig = PmCb.getEffectiveProvinceSignal(pid);
		const adj = PmCb.isAdjacentToOwn(pid);
		const pen = (typeof prov.gainAttritionChance === 'number') ? prov.gainAttritionChance : 100;
		const hm = (typeof PmCb.getEffectiveStopMargin === 'function')
			? PmCb.getEffectiveStopMargin(pid, mapId)
			: { isAllyHeld: false, isManualHeld: false, isCenterHeld: false, effMargin: 0 };
		const prog = (typeof PmCb.getOwnProgress === 'function') ? PmCb.getOwnProgress(prov) : { progress: 0, maxProgress: 0 };
		const atHoldCap = Boolean(hm.effMargin > 0 && prog.maxProgress > 0 && prog.progress >= Math.max(0, prog.maxProgress - hm.effMargin));
		const unlocked = !prov.lockedUntil || prov.lockedUntil <= (nowSec + earlySec);
		const remSec = prov.lockedUntil ? Math.max(0, prov.lockedUntil - nowSec) : 0;
		const onCooldown = (Number(st.markCooldownUntil[pid]) || 0) > tNow;

		if (sig === 'ignore') continue;

		if (sig === 'focus') {
			const isOwnAuto = (st.autoMarked20Pids[pid] === prov.ownerId);
			if (isOwnAuto && (!adj || pen > 20 || hm.isAllyHeld || hm.isManualHeld)) {
				if (!onCooldown) {
					const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
					if (pos && pos.ok && pos.safe) {
						const why = !adj ? 'ztracen přístup' : (pen > 20 ? `postih stoupl na ${pen}%` : 'chráněný sektor');
						ownInvalidUnmark.push({ mode: 'UNMARK', pid, short: prov.short, penalty: pen, unlocked, remainingSec: remSec, why, pos });
					}
				}
				continue;
			}
			// Platny terc na mape (na cizi terce od velitelu NIKDY nesahame!)
			totalValidFocusCount += 1;
			if (isOwnAuto) ownAutoFocusCount += 1;
			if (adj && !hm.isAllyHeld && !hm.isManualHeld && !atHoldCap) {
				if (unlocked) hasOpenReachableFocus = true;
				else if (remSec < earliestLockedFocusRemSec) earliestLockedFocusRemSec = remSec;
			}
			continue;
		}

		// Neoznaceny sektor — kandidat na 1 auto-terc (jen sousedni 20%)
		if (onCooldown || !adj || pen > 20) continue;
		const skipTs = st.skipUntil ? (Number(st.skipUntil[pid]) || 0) : 0;
		if (skipTs > tNow) continue;
		if (hm.isAllyHeld || hm.isManualHeld || atHoldCap) continue;
		const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
		if (!pos || !pos.ok || !pos.safe) continue;
		const progRatio = prog.maxProgress > 0 ? (prog.progress / prog.maxProgress) : 0;
		markCands.push({ mode: 'MARK', pid, short: prov.short, penalty: pen, unlocked, remainingSec: remSec, progRatio, why: '20% postih', pos });
	}

	if (ownInvalidUnmark.length > 0) {
		ownInvalidUnmark.sort((a, b) => a.pid - b.pid);
		return PmCb.rememberPlannedSignalTask(ownInvalidUnmark[0], tNow);
	}

	const maxOwn = Math.max(1, Number(PmCb.MAX_OWN_AUTO_TARGETS) || 1);
	const maxTotal = Math.max(1, Number(PmCb.MAX_TOTAL_TARGETS_CAP) || 3);
	if (ownAutoFocusCount >= maxOwn || totalValidFocusCount >= maxTotal || hasOpenReachableFocus || markCands.length === 0) {
		st.activeSignalTask = null;
		return null;
	}

	markCands.sort((a, b) => {
		if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
		if (!a.unlocked && !b.unlocked && a.remainingSec !== b.remainingSec) return a.remainingSec - b.remainingSec;
		if (a.unlocked && b.unlocked && a.progRatio !== b.progRatio) return b.progRatio - a.progRatio;
		return a.pid - b.pid;
	});

	const best = markCands[0];
	// Pokud na mape visi stary (>15 min) zamceny terc od velitele, oznacime novy 20% sektor jen tehdy,
	// kdyz je otevreny hned nebo se odemyka driv nez ten stary terc velitele.
	if (earliestLockedFocusRemSec < Infinity) {
		const isEarlierThanExisting = best.unlocked || ((best.remainingSec + 15) < earliestLockedFocusRemSec);
		if (!isEarlierThanExisting) {
			st.activeSignalTask = null;
			return null;
		}
	}

	return PmCb.rememberPlannedSignalTask(best, tNow);
};

PmCb.applyAckSignalTask = function (ack) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || !ack || typeof ack !== 'object') return;
	const pid = Number(ack.pid);
	if (!Number.isInteger(pid) || pid < 0) return;
	const mode = String(ack.mode || '').toUpperCase();
	const status = String(ack.status || '').toLowerCase();
	const nowMs = Date.now();
	const prov = st.provinces && st.provinces[pid];
	const ownerId = (prov && typeof prov.ownerId === 'number') ? prov.ownerId : -1;

	if (st.activeSignalTask && st.activeSignalTask.pid === pid) {
		st.activeSignalTask = null;
	}
	delete st.recentSelfSignalPlan[pid];

	if (status === 'no_permission') {
		st.noOfficerRights = true;
		if (PmCb.settings.autoMarkTarget20) {
			PmCb.settings.autoMarkTarget20 = false;
			if (typeof PmCb.saveSettings === 'function') PmCb.saveSettings();
		}
		st.statusText = '⚠️ Nemáš práva velitele CB pro značky — automatické značení na tomto světě přeskočeno';
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		return;
	}

	if (mode === 'HOLD_STOP' && (status === 'clicked' || status === 'already_set')) {
		st.recentSelfStopChangeAt[pid] = nowMs;
		st.signals[pid] = 'ignore';
		delete st.autoMarked20Pids[pid];
		if (ownerId >= 0) st.autoHoldStopPids[pid] = ownerId;
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else if (mode === 'UNSTOP' && (status === 'clicked' || status === 'already_cleared')) {
		st.recentSelfStopChangeAt[pid] = nowMs;
		if (st.signals[pid] === 'ignore') delete st.signals[pid];
		delete st.autoHoldStopPids[pid];
		if (st.skipUntil) delete st.skipUntil[pid];
		st.markCooldownUntil[pid] = nowMs + 2500;
		PmCb.saveAutoMarkState();
	} else if (status === 'blocked_ignore') {
		// Jiny velitel tam dal stopku -> 15 minut STOP pro znaceni!
		st.signals[pid] = 'ignore';
		delete st.autoMarked20Pids[pid];
		st.lastForeignSignalAt = nowMs;
		st.markCooldownUntil[pid] = nowMs + 30000;
		if (!st.skipUntil) st.skipUntil = {};
		st.skipUntil[pid] = Math.max(Number(st.skipUntil[pid]) || 0, nowMs + 600000);
		PmCb.saveAutoMarkState();
	} else if (mode === 'MARK' && status === 'clicked') {
		st.recentSelfMarkAt[pid] = nowMs;
		st.signals[pid] = 'focus';
		if (ownerId >= 0) st.autoMarked20Pids[pid] = ownerId;
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else if (mode === 'MARK' && status === 'already_set') {
		st.signals[pid] = 'focus';
		if (ownerId < 0 || st.autoMarked20Pids[pid] !== ownerId) {
			// Sektor prave oznacil jiny velitel -> 15 minut STOP!
			st.lastForeignSignalAt = nowMs;
		}
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else if (mode === 'UNMARK' && (status === 'clicked' || status === 'already_cleared')) {
		st.recentSelfUnmarkAt[pid] = nowMs;
		delete st.signals[pid];
		delete st.autoMarked20Pids[pid];
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else {
		st.markCooldownUntil[pid] = nowMs + 9000;
	}

	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.toggleAutoMarkTarget20 = function (forceVal, fromBridge) {
	const prevVal = Boolean(PmCb.settings.autoMarkTarget20);
	const nextVal = (typeof forceVal === 'boolean') ? forceVal : !prevVal;
	PmCb.settings.autoMarkTarget20 = nextVal;
	const st = PmCb.ensureAutoMarkContainers();
	if (st) {
		st.markCooldownUntil = {};
		if (nextVal && !prevVal) {
			st.noOfficerRights = false;
			if (!fromBridge) st.lastForeignSignalAt = 0;
		} else if (!nextVal) {
			st.activeSignalTask = null;
		}
		PmCb.saveAutoMarkState();
	}
	if (typeof PmCb.saveSettings === 'function') PmCb.saveSettings();
	if (!fromBridge && typeof PmCb.playTone === 'function') PmCb.playTone('calib');
	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (!fromBridge && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return PmCb.settings.autoMarkTarget20;
};

PmCb.loadAutoMarkState();


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.CB_CHAT_STORE_KEY = 'PmCbStit.CbChatAnnounce.v1';
PmCb.CB_CHAT_LEAD_MAX_SEC = 330;
PmCb.CB_CHAT_LEAD_MIN_SEC = 42;
PmCb.CB_CHAT_AUTO_MIN_GAP_MS = 7 * 60 * 1000;
PmCb.CB_CHAT_SIGNATURE_EMOJI = '\uD83C\uDFF9';
PmCb.CB_CHAT_ATTACK_EMOJI = '\u2694\uFE0F';
PmCb.CB_CHAT_DEFENSE_EMOJI = '\uD83D\uDEE1\uFE0F';

PmCb.ensureCbChatContainers = function () {
	const st = PmCb.state;
	if (!st) return null;
	if (!st.cbChat || typeof st.cbChat !== 'object') {
		st.cbChat = {
			roundKey: '',
			announcedLocks: {},
			lastAutoPostAt: 0,
			cooldownUntil: 0,
			convMetaById: {},
			overviewStamp: 0,
			activeCategory: '',
			visibleCount: 0,
			nonClanCount: 0,
			hasSeparateClanTeaser: false,
			cbTeaserIndex: -1,
			cbRowIndex: -1,
			cbConvId: 0,
			cbTitle: '',
			openConvStamp: 0,
			isCbThreadOpen: false,
			openConvId: 0,
			openConvTitle: '',
			lastSentStamp: 0
		};
	}
	return st.cbChat;
};

PmCb.loadCbChatState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	try {
		const raw = localStorage.getItem(PmCb.CB_CHAT_STORE_KEY);
		if (!raw) {
			cs.roundKey = curRk;
			return;
		}
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || (curRk && parsed.roundKey && parsed.roundKey !== curRk)) {
			cs.roundKey = curRk;
			cs.announcedLocks = {};
			cs.lastAutoPostAt = 0;
			return;
		}
		cs.roundKey = parsed.roundKey || curRk;
		cs.lastAutoPostAt = Number(parsed.lastAutoPostAt) || 0;
		const cleanLocks = {};
		if (parsed.announcedLocks && typeof parsed.announcedLocks === 'object') {
			for (const [k, v] of Object.entries(parsed.announcedLocks)) {
				const pid = Number(k);
				const lockSec = Number(v);
				if (Number.isInteger(pid) && pid >= 0 && pid <= 120 && Number.isFinite(lockSec) && lockSec > 0) {
					cleanLocks[pid] = Math.round(lockSec);
				}
			}
		}
		cs.announcedLocks = cleanLocks;
	} catch (_) {
		cs.roundKey = curRk;
	}
};

PmCb.saveCbChatState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	if (curRk && cs.roundKey && cs.roundKey !== curRk) {
		cs.announcedLocks = {};
		cs.lastAutoPostAt = 0;
	}
	cs.roundKey = curRk;
	try {
		localStorage.setItem(PmCb.CB_CHAT_STORE_KEY, JSON.stringify({
			roundKey: curRk,
			announcedLocks: cs.announcedLocks,
			lastAutoPostAt: cs.lastAutoPostAt
		}));
	} catch (_) {}
};

PmCb.clearCbChatRoundState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	cs.announcedLocks = {};
	cs.lastAutoPostAt = 0;
	cs.cooldownUntil = 0;
	PmCb.saveCbChatState();
};

PmCb.normalizeChatTextPlain = function (raw) {
	return String(raw || '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
};

PmCb.isCbBattleThreadTitle = function (rawTitle) {
	const norm = PmCb.normalizeChatTextPlain(rawTitle);
	return Boolean(norm && /\bcechovni\s+bit(?:vy|ev|va|vach)?\b/.test(norm));
};

PmCb.extractConvCategoryKind = function (rawVal) {
	if (rawVal === null || rawVal === undefined) return '';
	const rawStr = (typeof rawVal === 'object')
		? String(rawVal.value ?? rawVal.type ?? rawVal.category ?? rawVal.name ?? rawVal.id ?? '')
		: String(rawVal);
	const low = rawStr.trim().toLowerCase();
	if (!low) return '';
	if (low === 'guild' || low === 'clan' || low.indexOf('clan') >= 0 || low.indexOf('guild') >= 0) return 'guild';
	if (low === 'social' || low.indexOf('social') >= 0) return 'social';
	if (low === 'official' || low === 'system' || low === 'announcements' || low.indexOf('system') >= 0 || low.indexOf('official') >= 0) {
		return 'official';
	}
	if (low === 'private' || low === 'direct') return 'private';
	return '';
};

PmCb.toTeaserArray = function (rawTeasers) {
	if (!rawTeasers || typeof rawTeasers !== 'object') return [];
	if (Array.isArray(rawTeasers)) {
		return rawTeasers.filter((x) => x && typeof x === 'object' && (x.id !== undefined || x.conversationId !== undefined || x.title !== undefined));
	}
	const keys = Object.keys(rawTeasers).filter((k) => k !== '__class__' && k !== 'length');
	keys.sort((a, b) => {
		const na = Number(a);
		const nb = Number(b);
		if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
		return String(a).localeCompare(String(b));
	});
	const out = [];
	for (const k of keys) {
		const item = rawTeasers[k];
		if (item && typeof item === 'object' && (item.id !== undefined || item.conversationId !== undefined || item.title !== undefined)) {
			out.push(item);
		}
	}
	return out;
};

PmCb.isMainClanHeaderTeaser = function (t, explicitClanId) {
	if (!t || typeof t !== 'object') return false;
	const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
	if (explicitClanId > 0 && cid === explicitClanId) return true;
	const cls = String(t.__class__ || '');
	if (cls === 'ClanConversationTeaser' || cls.indexOf('ClanConversation') >= 0) return true;
	if (t.isClanConversation === true || t.isMainClanConversation === true) return true;
	const tStr = String(t.type?.value ?? t.type ?? '').toLowerCase();
	if (tStr === 'clan_main' || tStr === 'main_clan') return true;
	return false;
};

PmCb.seedCbChatFromForgeHammer = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		const sources = [];
		if (fh && Array.isArray(fh.Main?.Conversations)) sources.push(fh.Main.Conversations);
		if (fh && fh.Storage && typeof fh.Storage.getItem === 'function') {
			const raw = fh.Storage.getItem('ConversationsHeaders');
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) sources.push(parsed);
			}
		}
		for (const list of sources) {
			for (const item of list) {
				if (!item || typeof item !== 'object' || item.id === '__lastCleanup') continue;
				const cid = parseInt(item.id, 10);
				if (!cid || Number.isNaN(cid)) continue;
				const kind = PmCb.extractConvCategoryKind(item.type ?? item.category);
				const title = String(item.title || '').trim();
				const prev = cs.convMetaById[cid] || {};
				cs.convMetaById[cid] = {
					type: kind || prev.type || '',
					title: title || prev.title || ''
				};
				if (!cs.cbConvId && (kind === 'guild' || prev.type === 'guild') && PmCb.isCbBattleThreadTitle(title)) {
					cs.cbConvId = cid;
					cs.cbTitle = title;
				}
			}
		}
		if (fh && fh.Main && fh.Main.OpenConversation && typeof fh.Main.OpenConversation === 'object' && !cs.openConvStamp) {
			PmCb.ingestOpenConversationDto(fh.Main.OpenConversation, false);
		}
	} catch (_) {}
};

PmCb.absorbAnnouncedTargetsFromMessages = function (rawMessages) {
	const cs = PmCb.ensureCbChatContainers();
	const st = PmCb.state;
	if (!cs || !st || !Array.isArray(rawMessages) || rawMessages.length === 0) return false;

	const firstId = parseInt(rawMessages[0]?.id, 10) || 0;
	const lastId = parseInt(rawMessages[rawMessages.length - 1]?.id, 10) || 0;
	const newestFirst = rawMessages.length > 1 && (firstId > lastId || (firstId === 0 && lastId === 0));
	const recent = newestFirst ? rawMessages.slice(0, 10) : rawMessages.slice(-10);
	const nowSec = (typeof PmCb.getAccurateNowSec === 'function') ? PmCb.getAccurateNowSec() : (Date.now() / 1000);
	const lineRe = /\b([01]?\d|2[0-3]):([0-5]\d)\b[^\n\rA-Za-z0-9]{0,16}\b([A-FX][1-5](?::?[A-Z])?)\b/gi;
	const foundEntries = [];

	for (const msg of recent) {
		if (!msg || typeof msg !== 'object') continue;
		const rawTs = Number(msg.createdAt ?? msg.timestamp ?? msg.sentAt ?? msg.date ?? 0);
		if (Number.isFinite(rawTs) && rawTs > 1700000000) {
			const msgSec = rawTs > 1e12 ? (rawTs / 1000) : rawTs;
			if ((nowSec - msgSec) > 3.5 * 3600) continue;
		}
		const txt = String(msg.text ?? '');
		if (!txt) continue;
		lineRe.lastIndex = 0;
		let m;
		while ((m = lineRe.exec(txt)) !== null) {
			const codeNorm = PmCb.normalizeSectorTokenForChat(m[3]);
			if (codeNorm) foundEntries.push({ mins: (Number(m[1]) || 0) * 60 + (Number(m[2]) || 0), codeNorm });
		}
	}
	if (foundEntries.length === 0) return false;

	let dirty = false;
	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || !prov.lockedUntil || prov.lockedUntil <= nowSec) continue;
		const parts = PmCb.formatProvinceUnlockHhMm(prov.lockedUntil).split(':');
		if (parts.length !== 2) continue;
		const pMins = (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
		for (const item of foundEntries) {
			if (!PmCb.doesChatTokenMatchProvince(item.codeNorm, prov)) continue;
			let diff = Math.abs(pMins - item.mins);
			if (diff > 720) diff = 1440 - diff;
			if (diff <= 3 && Math.abs((Number(cs.announcedLocks[prov.id]) || 0) - prov.lockedUntil) > 30) {
				cs.announcedLocks[prov.id] = Math.round(prov.lockedUntil);
				dirty = true;
				break;
			}
		}
	}
	if (dirty) PmCb.saveCbChatState();
	return dirty;
};

PmCb.ingestGuildCategorySnapshot = function (catKind, rawTeasers, rawClanTeaser) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const list = PmCb.toTeaserArray(rawTeasers);
	const clanObj = (rawClanTeaser && typeof rawClanTeaser === 'object') ? rawClanTeaser : null;
	const explicitClanId = clanObj ? (parseInt(clanObj.id ?? clanObj.conversationId, 10) || 0) : 0;

	for (const t of list) {
		const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
		const tKind = PmCb.extractConvCategoryKind(t.type ?? t.category) || catKind || 'guild';
		const title = String(t.title || '').trim();
		if (cid > 0) cs.convMetaById[cid] = { type: tKind, title: title || (cs.convMetaById[cid]?.title || '') };
	}
	if (catKind && catKind !== 'guild') {
		cs.overviewStamp = Date.now();
		cs.activeCategory = catKind;
		cs.visibleCount = list.length;
		cs.nonClanCount = list.length;
		cs.hasSeparateClanTeaser = false;
		cs.cbTeaserIndex = -1;
		cs.cbRowIndex = -1;
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		return;
	}

	const nonClan = [];
	let clanInsideList = false;
	for (const t of list) {
		if (PmCb.isMainClanHeaderTeaser(t, explicitClanId)) {
			clanInsideList = true;
			continue;
		}
		nonClan.push(t);
	}

	const hasSeparateClan = Boolean(clanObj && !clanInsideList) || Boolean(!clanInsideList && nonClan.length > 0 && nonClan.length <= 4);
	let foundTeaserIdx = -1;
	let foundCid = 0;
	let foundTitle = '';

	for (let idx = 0; idx < nonClan.length; idx++) {
		const t = nonClan[idx];
		const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
		const title = String(t.title || cs.convMetaById[cid]?.title || '').trim();
		if (PmCb.isCbBattleThreadTitle(title)) {
			foundTeaserIdx = idx;
			foundCid = cid;
			foundTitle = title;
			break;
		}
	}

	cs.overviewStamp = Date.now();
	cs.activeCategory = 'guild';
	cs.visibleCount = list.length;
	cs.nonClanCount = nonClan.length;
	cs.hasSeparateClanTeaser = Boolean(clanObj || clanInsideList || hasSeparateClan);
	cs.cbTeaserIndex = foundTeaserIdx;
	cs.cbRowIndex = foundTeaserIdx >= 0 ? (cs.hasSeparateClanTeaser ? (foundTeaserIdx + 1) : foundTeaserIdx) : -1;
	if (foundCid > 0) cs.cbConvId = foundCid;
	if (foundTitle) cs.cbTitle = foundTitle;
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.ingestOpenConversationDto = function (resp, doSync) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs || !resp || typeof resp !== 'object') return;
	const cid = parseInt(resp.id, 10) || 0;
	const meta = cs.convMetaById[cid] || {};
	const title = String(resp.title || meta.title || '').trim();
	const directKind = PmCb.extractConvCategoryKind(resp.category ?? resp.categoryType ?? resp.type) || meta.type;
	const isPrivate = Boolean(resp.isDirect || resp.isPrivate || resp.type === 1 || (Array.isArray(resp.adminIds) && resp.adminIds.length === 0));
	const isGuild = !isPrivate && (
		directKind === 'guild' || cid === cs.cbConvId || resp.type === 3 || resp.type === 7 ||
		resp.isClanConversation === true || resp.isGuildConversation === true || resp.clanOnly === true ||
		(resp.clanId !== undefined && resp.clanId !== null && parseInt(resp.clanId, 10) > 0) ||
		(cs.activeCategory !== 'social' && cs.activeCategory !== 'official' && directKind !== 'social' && directKind !== 'official')
	);
	if (cid > 0 && title && isGuild) {
		cs.convMetaById[cid] = { type: 'guild', title };
	}
	cs.openConvStamp = Date.now();
	cs.openConvId = cid;
	cs.openConvTitle = title;
	cs.isCbThreadOpen = Boolean(isGuild && PmCb.isCbBattleThreadTitle(title));
	if (cs.isCbThreadOpen) {
		if (cid > 0) cs.cbConvId = cid;
		if (title) cs.cbTitle = title;
		if (Array.isArray(resp.messages)) {
			PmCb.absorbAnnouncedTargetsFromMessages(resp.messages);
		}
	}
	if (doSync !== false && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.handleConversationServiceEvent = function (data, postData, isWs) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs || !data) return;
	PmCb.seedCbChatFromForgeHammer();

	const m = String(data.requestMethod || '');
	const resp = (data.responseData !== undefined) ? data.responseData : (isWs ? data : null);
	if (!m) return;

	let reqArgs = Array.isArray(data.requestData) ? data.requestData : null;
	if (!reqArgs && postData) {
		const reqList = Array.isArray(postData) ? postData : [postData];
		const match = reqList.find((r) => r && r.requestClass === 'ConversationService' && r.requestMethod === m);
		if (match && Array.isArray(match.requestData)) reqArgs = match.requestData;
	}

	if (m === 'getConversation') {
		PmCb.ingestOpenConversationDto(resp, true);
		return;
	}

	if (m === 'sendMessage') {
		const reqText = (reqArgs && typeof reqArgs[1] === 'string')
			? reqArgs[1]
			: ((reqArgs && reqArgs[0] && typeof reqArgs[0].text === 'string') ? reqArgs[0].text : '');
		const sentTxt = String((resp && typeof resp.text === 'string') ? resp.text : reqText);
		if (cs.isCbThreadOpen && sentTxt) {
			cs.lastSentStamp = Date.now();
			PmCb.absorbAnnouncedTargetsFromMessages([{ text: sentTxt, createdAt: Date.now() / 1000 }]);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
		return;
	}

	if (m === 'getNewMessage') {
		const msg = Array.isArray(resp) ? (typeof resp[1] === 'object' ? resp[1] : resp[0]) : (resp?.message || resp);
		const msgCid = parseInt(msg?.conversationId ?? msg?.conversation_id ?? (Array.isArray(resp) ? resp[0] : 0), 10) || 0;
		if (msg && ((cs.cbConvId > 0 && msgCid === cs.cbConvId) || (cs.isCbThreadOpen && (!msgCid || msgCid === cs.openConvId)))) {
			PmCb.absorbAnnouncedTargetsFromMessages([msg]);
		}
		return;
	}

	if (m === 'markMessageRead') {
		cs.isCbThreadOpen = false;
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		return;
	}

	if (!resp || typeof resp !== 'object') return;
	const reqKind = PmCb.extractConvCategoryKind(reqArgs && reqArgs[0]);
	const topClanTeaser = resp.clanTeaser || resp.guildTeaser || resp.category?.clanTeaser || resp.category?.guildTeaser || null;

	if (resp.category && typeof resp.category === 'object' && resp.category.teasers !== undefined) {
		const ck = PmCb.extractConvCategoryKind(resp.category.type ?? resp.category.category) || reqKind || 'guild';
		PmCb.ingestGuildCategorySnapshot(ck, resp.category.teasers, topClanTeaser);
		return;
	}
	if (resp.categories && typeof resp.categories === 'object') {
		const catEntries = Array.isArray(resp.categories) ? resp.categories : Object.values(resp.categories);
		let guildCat = null;
		for (const cObj of catEntries) {
			if (!cObj || typeof cObj !== 'object') continue;
			const ck = PmCb.extractConvCategoryKind(cObj.type ?? cObj.category ?? cObj.id);
			if (ck === 'guild') guildCat = cObj;
			else if (ck && cObj.teasers) {
				for (const t of PmCb.toTeaserArray(cObj.teasers)) {
					const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
					if (cid > 0) cs.convMetaById[cid] = { type: ck, title: String(t.title || '').trim() };
				}
			}
		}
		if (guildCat && guildCat.teasers !== undefined) {
			PmCb.ingestGuildCategorySnapshot('guild', guildCat.teasers, guildCat.clanTeaser || topClanTeaser);
			return;
		}
	}
	if (resp.clanTeasers !== undefined || resp.guildTeasers !== undefined) {
		PmCb.ingestGuildCategorySnapshot('guild', resp.clanTeasers ?? resp.guildTeasers, topClanTeaser);
		return;
	}
	if (resp.clan && typeof resp.clan === 'object' && resp.clan.teasers !== undefined) {
		PmCb.ingestGuildCategorySnapshot('guild', resp.clan.teasers, resp.clan.clanTeaser || topClanTeaser);
		return;
	}
	if (resp.teasers !== undefined) {
		const ck = PmCb.extractConvCategoryKind(resp.type ?? resp.category ?? resp.activeCategory) || reqKind || 'guild';
		PmCb.ingestGuildCategorySnapshot(ck, resp.teasers, topClanTeaser);
	}
};

PmCb.loadCbChatState();


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb._fhChatPassthroughTimer = null;

PmCb.formatProvinceUnlockHhMm = function (lockedUntilSec) {
	const ts = Number(lockedUntilSec) || 0;
	if (ts <= 0) return '';
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		const gf = (typeof GuildFights !== 'undefined') ? GuildFights : window.GuildFights;
		if (fh && fh.GameTime && typeof fh.GameTime.moment === 'function') {
			let offsetSec = 0;
			if (fh.Storage && typeof fh.Storage.getItem === 'function') {
				const lfsRaw = fh.Storage.getItem('LiveFightSettings');
				if (lfsRaw) {
					const lfs = JSON.parse(lfsRaw);
					if (lfs && lfs.showServerTime && gf && Number.isFinite(Number(gf.serverOffset))) {
						offsetSec = 60 * Number(gf.serverOffset);
					}
				}
			}
			const mObj = fh.GameTime.moment(ts - offsetSec);
			if (mObj && typeof mObj.format === 'function') return String(mObj.format('HH:mm'));
		}
	} catch (_) {}
	if (typeof PmCb.getPragueTimeParts === 'function') {
		const p = PmCb.getPragueTimeParts(ts);
		return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
	}
	const d = new Date(ts * 1000);
	return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

PmCb.normalizeSectorTokenForChat = function (code) {
	return String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
};

PmCb.doesChatTokenMatchProvince = function (chatCodeNorm, prov) {
	if (!chatCodeNorm || !prov) return false;
	const tNorm = PmCb.normalizeSectorTokenForChat(prov.title);
	const sNorm = PmCb.normalizeSectorTokenForChat(prov.short);
	if (chatCodeNorm === tNorm || chatCodeNorm === sNorm) return true;
	if (sNorm.length === 3 && (sNorm.endsWith('A') || sNorm.endsWith('X')) && chatCodeNorm === sNorm.slice(0, 2)) {
		return true;
	}
	return false;
};

PmCb.setTempHideFhBoxesForChat = function (durationSec) {
	const sec = Number(durationSec) || 0;
	if (PmCb._fhChatPassthroughTimer) {
		clearTimeout(PmCb._fhChatPassthroughTimer);
		PmCb._fhChatPassthroughTimer = null;
	}
	let styleEl = document.getElementById('pmcb-fh-chat-passthrough-style');
	if (sec <= 0) {
		if (styleEl) styleEl.remove();
		return;
	}
	if (!styleEl) {
		styleEl = document.createElement('style');
		styleEl.id = 'pmcb-fh-chat-passthrough-style';
		styleEl.textContent = '.window-box, .window-closed { opacity: 0.03 !important; pointer-events: none !important; }';
		(document.head || document.documentElement).appendChild(styleEl);
	}
	PmCb._fhChatPassthroughTimer = setTimeout(() => {
		PmCb._fhChatPassthroughTimer = null;
		const el = document.getElementById('pmcb-fh-chat-passthrough-style');
		if (el) el.remove();
	}, Math.min(20000, Math.max(1500, Math.round(sec * 1000))));
};

PmCb.collectLockedFocus20Targets = function (nowSec) {
	const st = PmCb.state;
	if (!st || !st.mapId || st.ownParticipantId === null || st.ownParticipantId === undefined) return [];
	const ownId = st.ownParticipantId;
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	const list = [];

	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		const effSig = (typeof PmCb.getEffectiveProvinceSignal === 'function')
			? PmCb.getEffectiveProvinceSignal(pid)
			: (st.signals[pid] || '');
		if (effSig !== 'focus') continue;
		const pen = (typeof prov.gainAttritionChance === 'number') ? prov.gainAttritionChance : 100;
		if (pen > 20) continue;
		if (typeof PmCb.isAdjacentToOwn === 'function' && !PmCb.isAdjacentToOwn(pid)) continue;
		const hm = (typeof PmCb.getEffectiveStopMargin === 'function')
			? PmCb.getEffectiveStopMargin(pid, st.mapId)
			: { isAllyHeld: false, isManualHeld: false };
		if (hm.isAllyHeld || hm.isManualHeld) continue;
		if (!prov.lockedUntil || prov.lockedUntil <= (nowSec + Math.max(15, earlySec))) continue;

		const remSec = Math.max(0, prov.lockedUntil - nowSec);
		const hhmm = PmCb.formatProvinceUnlockHhMm(prov.lockedUntil);
		if (!hhmm) continue;
		list.push({
			pid,
			title: String(prov.title || prov.short || ('S' + pid)),
			short: String(prov.short || prov.title || ('S' + pid)),
			lockedUntil: Math.round(prov.lockedUntil),
			remainingSec: remSec,
			hhmm,
			isAttack: Boolean(prov.isAttackBattleType)
		});
	}

	list.sort((a, b) => (a.lockedUntil !== b.lockedUntil) ? (a.lockedUntil - b.lockedUntil) : (a.pid - b.pid));
	return list;
};

PmCb.formatCbChatMessage = function (items) {
	if (!Array.isArray(items) || items.length === 0) return '';
	const lines = items.map((it) => {
		const icon = it.isAttack ? PmCb.CB_CHAT_ATTACK_EMOJI : PmCb.CB_CHAT_DEFENSE_EMOJI;
		return `${it.hhmm} ${icon} ${it.title}`;
	});
	const sig = PmCb.CB_CHAT_SIGNATURE_EMOJI;
	lines[0] = `${sig} ${lines[0]}`;
	lines[lines.length - 1] = `${lines[lines.length - 1]} ${sig}`;
	return lines.join('\n');
};

PmCb.buildCbChatAnnouncePlan = function (nowMs) {
	const cs = PmCb.ensureCbChatContainers();
	const st = PmCb.state;
	if (!cs || !st || !PmCb.settings) return null;

	const tNow = nowMs || Date.now();
	if (!PmCb.settings.autoAnnounceCbChat || !st.armed) return null;
	if (cs.cooldownUntil > tNow) return null;

	const busyPhase = (st.phase === 'FIGHT' || st.phase === 'OPEN' || st.phase === 'PREP' || st.phase === 'BUILD' || st.phase === 'SIGNAL');
	if (busyPhase) return null;
	if (typeof PmCb.getAutoSignalTask === 'function' && PmCb.getAutoSignalTask(tNow) !== null) {
		return null;
	}

	const nowSec = (typeof PmCb.nowSecForAutopilot === 'function') ? PmCb.nowSecForAutopilot() : (tNow / 1000);
	const allFocus20 = PmCb.collectLockedFocus20Targets(nowSec);
	if (allFocus20.length === 0) return null;

	const unannounced = allFocus20.filter((it) => Math.abs((Number(cs.announcedLocks[it.pid]) || 0) - it.lockedUntil) > 60);
	if (unannounced.length === 0) {
		if (cs.isCbThreadOpen) {
			return {
				wantSend: true,
				alreadyInThread: true,
				taskId: 'already_in_thread',
				text: '',
				count: 0,
				pids: allFocus20.map((it) => it.pid),
				locks: allFocus20.map((it) => it.lockedUntil)
			};
		}
		return null;
	}

	if (!cs.isCbThreadOpen) {
		if ((tNow - (cs.lastAutoPostAt || 0)) < (PmCb.CB_CHAT_AUTO_MIN_GAP_MS || 420000)) return null;
		const earliest = unannounced[0];
		if (earliest.remainingSec > (PmCb.CB_CHAT_LEAD_MAX_SEC || 310) || earliest.remainingSec < (PmCb.CB_CHAT_LEAD_MIN_SEC || 42)) {
			return null;
		}
		if (typeof PmCb.getWatchedTargets === 'function') {
			const watched = PmCb.getWatchedTargets();
			const hasImminentFight = watched.some((t) =>
				t.eligibleNow ||
				(!t.unlocked && !t.atHoldCap && t.adjacent && (t.isFocus || PmCb.settings.fightUnmarked) &&
					(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty) &&
					t.remainingSec > 0 && t.remainingSec < 40)
			);
			if (hasImminentFight) return null;
		}
	}

	const text = PmCb.formatCbChatMessage(unannounced);
	const taskId = unannounced.map((it) => `${it.pid}:${it.lockedUntil}`).join(',');

	return {
		wantSend: Boolean(text),
		alreadyInThread: false,
		taskId,
		text,
		count: unannounced.length,
		pids: unannounced.map((it) => it.pid),
		locks: unannounced.map((it) => it.lockedUntil)
	};
};

PmCb.buildCbChatTelemetry = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return null;
	const plan = PmCb.buildCbChatAnnouncePlan(Date.now());
	return {
		wantSend: Boolean(plan && plan.wantSend),
		alreadyInThread: Boolean(plan && plan.alreadyInThread),
		taskId: plan ? plan.taskId : '',
		text: plan ? plan.text : '',
		count: plan ? (plan.count || 0) : 0,
		pids: plan ? plan.pids : [],
		locks: plan ? plan.locks : [],
		overviewStamp: Number(cs.overviewStamp) || 0,
		activeCategory: String(cs.activeCategory || ''),
		visibleCount: Number(cs.visibleCount) || 0,
		nonClanCount: Number(cs.nonClanCount) || 0,
		hasSeparateClanTeaser: Boolean(cs.hasSeparateClanTeaser),
		cbTeaserIndex: (typeof cs.cbTeaserIndex === 'number') ? cs.cbTeaserIndex : -1,
		cbRowIndex: (typeof cs.cbRowIndex === 'number') ? cs.cbRowIndex : -1,
		cbTitle: String(cs.cbTitle || ''),
		openConvStamp: Number(cs.openConvStamp) || 0,
		isCbThreadOpen: Boolean(cs.isCbThreadOpen),
		openConvTitle: String(cs.openConvTitle || ''),
		lastSentStamp: Number(cs.lastSentStamp) || 0
	};
};

PmCb.applyAckChatTask = function (ack) {
	const cs = PmCb.ensureCbChatContainers();
	PmCb.setTempHideFhBoxesForChat(0);
	if (!cs || !ack || typeof ack !== 'object') return;
	const status = String(ack.status || '').toLowerCase();
	const nowMs = Date.now();

	if (status === 'sent' || status === 'already_announced') {
		const pids = Array.isArray(ack.pids) ? ack.pids : [];
		const locks = Array.isArray(ack.locks) ? ack.locks : [];
		for (let i = 0; i < pids.length; i++) {
			const pid = Number(pids[i]);
			const lk = Number(locks[i]);
			if (Number.isInteger(pid) && pid >= 0 && Number.isFinite(lk) && lk > 0) {
				cs.announcedLocks[pid] = Math.round(lk);
			}
		}
		if (status === 'sent') {
			cs.lastAutoPostAt = nowMs;
		}
		cs.cooldownUntil = nowMs + 15000;
		PmCb.saveCbChatState();
		PmCb.state.statusText = status === 'sent'
			? '📢 Časy 🎯 20% bojů zapsány do vlákna Cechovní bitvy'
			: '📢 Časy 🎯 20% bojů už byly ve vláknu Cechovní bitvy vypsané';
	} else if (status === 'thread_not_found') {
		cs.cooldownUntil = nowMs + 180000;
		PmCb.state.statusText = '⚠️ Vlákno „Cechovní bitvy“ nebylo v Centru zpráv nalezeno';
	} else {
		cs.cooldownUntil = nowMs + 45000;
	}
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.toggleAutoAnnounceCbChat = function (forceVal, fromBridge) {
	PmCb.settings.autoAnnounceCbChat = (typeof forceVal === 'boolean')
		? forceVal
		: !Boolean(PmCb.settings.autoAnnounceCbChat);
	const cs = PmCb.ensureCbChatContainers();
	if (cs) cs.cooldownUntil = 0;
	if (typeof PmCb.saveSettings === 'function') PmCb.saveSettings();
	if (!fromBridge && typeof PmCb.playTone === 'function') PmCb.playTone('calib');
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (!fromBridge && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return PmCb.settings.autoAnnounceCbChat;
};


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.PANEL_AUTO_MIN_MS = 5000;
PmCb.PANEL_KEY_GRACE_MS = 8000;

PmCb.fineTuneTargetId = null;
PmCb.lastPointerInPanel = false;
PmCb._ctrlClickStart = null;
PmCb._panelDragging = false;
PmCb.lastPanelHoverOrClickAt = Date.now();
PmCb.lastPanelKeyAt = 0;

PmCb.CALIB_STEPS_META = {
	1: { title: 'Krok 1/6 — Horní-levý doraz (LT, bod 1)', hint: 'Dispečer srovná mapu na horní-levý doraz (LT). Najeď myší přesně na štítek sektoru níže a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	2: { title: 'Krok 2/6 — Horní-levý doraz (LT, bod 2)', hint: 'Nech mapu v dorazu LT! Najeď na 2. zvýrazněný sektor vpravo nahoře a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	3: { title: 'Krok 3/6 — Horní-pravý doraz (RT)', hint: 'Dispečer přetáhne mapu na horní-pravý doraz (RT). Najeď na zvýrazněný sektor a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	4: { title: 'Krok 4/6 — Dolní-pravý doraz (RB, bod 1)', hint: 'Dispečer přetáhne mapu na dolní-pravý doraz (RB). Najeď na 1. zvýrazněný sektor vpravo dole a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	5: { title: 'Krok 5/6 — Dolní-pravý doraz (RB, bod 2)', hint: 'Nech mapu v dorazu RB! Najeď na 2. zvýrazněný sektor blíže středu a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	6: { title: 'Krok 6/6 — Dolní-levý doraz (LB)', hint: 'Dispečer přetáhne mapu na dolní-levý doraz (LB). Najeď na zvýrazněný sektor vlevo dole a stiskni MEZERNÍK (nebo Ctrl + klik):' }
};

PmCb.formatCalibTargetBanner = function (mapId, sectorId) {
	const meta = PmCb.getSectorMeta(mapId, sectorId);
	if (!meta) return `🎯 Sektor ID ${sectorId}`;
	const subName = meta.name.split(': ')[1] || meta.name;
	if (mapId === 'volcano_archipelago' && meta.short.length === 3) {
		const badgeOnMap = `${meta.short.slice(0, 2)}: ${meta.short.slice(2)}`;
		return `🎯 Najeď na štítek: ${badgeOnMap}  (${subName})`;
	}
	return `🎯 Najeď na štítek: ${meta.short}  (${subName})`;
};

PmCb.touchPanelActivity = function (isKey) {
	const now = Date.now();
	PmCb.lastPanelHoverOrClickAt = now;
	if (isKey) PmCb.lastPanelKeyAt = now;
};

PmCb.shouldShowBrowserPanel = function () {
	if (PmCb.state.activeMap !== 'gg') return false;
	if ((PmCb.state.calibWizard && PmCb.state.calibWizard.active) || PmCb.fineTuneTargetId !== null) {
		return true;
	}
	if (PmCb.state.mapId && typeof PmCb.getMapCalibration === 'function' && !PmCb.getMapCalibration(PmCb.state.mapId)) {
		return true;
	}
	return !Boolean(PmCb.settings.panelHidden);
};

PmCb.setPanelHidden = function (hiddenState, saveToStorage) {
	const nextHidden = Boolean(hiddenState);
	const panel = document.getElementById('pm-cb-panel');
	if (nextHidden && panel && document.activeElement && panel.contains(document.activeElement)) {
		try { document.activeElement.blur(); } catch (_) {}
	}
	PmCb.settings.panelHidden = nextHidden;
	if (!nextHidden) {
		PmCb.settings.panelMinimized = false;
		if (panel) panel.classList.remove('pmcb-minimized');
		PmCb.touchPanelActivity(false);
	}
	if (saveToStorage !== false) PmCb.saveSettings();
	PmCb.updatePanelVisibility();
	if (!nextHidden) PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.setPanelMinimized = function (minState, saveToStorage) {
	const nextMin = Boolean(minState);
	const panel = document.getElementById('pm-cb-panel');
	if (nextMin && panel && document.activeElement && panel.contains(document.activeElement)) {
		try { document.activeElement.blur(); } catch (_) {}
	}
	PmCb.settings.panelMinimized = nextMin;
	if (panel) panel.classList.toggle('pmcb-minimized', nextMin);
	if (!nextMin) PmCb.touchPanelActivity(false);
	if (saveToStorage !== false) PmCb.saveSettings();
	PmCb.renderPanel(true);
};

PmCb.checkPanelAutoMinimize = function () {
	if (PmCb.settings.panelMinimized || PmCb.state.activeMap !== 'gg') return;
	if (PmCb.state.calibWizard.active || PmCb.fineTuneTargetId !== null || PmCb._panelDragging) {
		PmCb.touchPanelActivity(false);
		return;
	}
	if (PmCb.lastPointerInPanel) {
		PmCb.lastPanelHoverOrClickAt = Date.now();
		return;
	}
	const now = Date.now();
	const panel = document.getElementById('pm-cb-panel');
	const activeEl = document.activeElement;
	const hasFocusedField = Boolean(
		panel &&
		activeEl &&
		panel.contains(activeEl) &&
		/^(INPUT|SELECT|TEXTAREA)$/.test(activeEl.tagName || '')
	);
	const graceMs = (hasFocusedField && activeEl.tagName === 'SELECT') ? 25000 : PmCb.PANEL_KEY_GRACE_MS;
	if (hasFocusedField && (now - PmCb.lastPanelKeyAt) < graceMs) return;
	if ((now - PmCb.lastPanelHoverOrClickAt) >= PmCb.PANEL_AUTO_MIN_MS) {
		PmCb.setPanelMinimized(true, true);
	}
};

PmCb.buildSectorOptionsHtml = function (mapId, selectedId) {
	const list = PmCb.getMapMeta(mapId) || [];
	return list.map((s) => `<option value="${s.id}"${s.id === Number(selectedId) ? ' selected' : ''}>${s.short} (${s.name.split(': ')[1] || s.name})</option>`).join('');
};

PmCb.startCalibWizard = function () {
	const mapId = PmCb.state.mapId;
	if (!mapId) return;
	if (PmCb.settings.panelMinimized) PmCb.setPanelMinimized(false, true);
	if (typeof PmCb.checkViewportReadyForCalib === 'function') {
		const vpChk = PmCb.checkViewportReadyForCalib();
		if (!vpChk.ok) {
			PmCb.state.statusText = '⚠️ ' + vpChk.error;
			PmCb.playTone('loss');
			PmCb.renderPanel(true);
			return;
		}
	}
	const defs = PmCb.getDefaultCalibSectors(mapId);
	PmCb.fineTuneTargetId = null;
	PmCb._ctrlClickStart = null;
	PmCb.state.armed = false;
	PmCb.state.calibWizard = {
		active: true, step: 1, mapId: mapId, errorMsg: '',
		p1Id: defs.p1Id, p2Id: defs.p2Id, p3Id: defs.p3Id,
		p4Id: defs.p4Id, p5Id: defs.p5Id, p6Id: defs.p6Id,
		pt1: null, pt2: null, pt3: null, pt4: null, pt5: null, pt6: null
	};
	PmCb.touchPanelActivity(false);
	PmCb.setTitleCommand('CALIB:1:LT');
	PmCb.renderPanel(true);
};

PmCb.cancelCalibWizard = function () {
	PmCb.state.calibWizard.active = false;
	PmCb._ctrlClickStart = null;
	PmCb.touchPanelActivity(false);
	if (!PmCb.state.userPaused && PmCb.state.phase !== 'STOPPED') PmCb.state.armed = true;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel(true);
};

PmCb.handleCopyCalib = async function () {
	const json = PmCb.exportCalibJson();
	let copied = false;
	try {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			await navigator.clipboard.writeText(json);
			copied = true;
		}
	} catch (_) {}
	if (!copied) {
		try {
			const ta = document.createElement('textarea');
			ta.value = json;
			ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
			document.body.appendChild(ta);
			ta.select();
			copied = document.execCommand('copy');
			ta.remove();
		} catch (_) {}
	}
	if (!copied) window.prompt('Zkopíruj kalibraci (Ctrl+C) pro vložení na jiném světě:', json);
	PmCb.touchPanelActivity(false);
	PmCb.playTone('calib');
	PmCb.state.statusText = '📋 Kalibrace zkopírována — na jiném světě klikni na 📥';
	PmCb.renderPanel(false);
};

PmCb.handlePasteCalib = async function () {
	let raw = '';
	try {
		if (navigator.clipboard && navigator.clipboard.readText) raw = await navigator.clipboard.readText();
	} catch (_) {}
	if (!raw || raw.indexOf('pmCbCalibV1') < 0) {
		raw = window.prompt('Vlož zkopírovanou kalibraci ze Světa H (Ctrl+V):', '') || '';
	}
	PmCb.touchPanelActivity(false);
	if (!raw.trim()) return;
	const res = PmCb.importCalibJson(raw);
	if (!res.ok) {
		PmCb.state.statusText = '❌ ' + res.error;
		PmCb.renderPanel(true);
		return;
	}
	PmCb.playTone('start');
	PmCb.state.statusText = `✅ Načtena kalibrace (${res.count} map)`;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel(true);
};

PmCb.triggerSectorTestMove = function (provId) {
	const mapId = PmCb.state.mapId;
	if (!mapId) return;
	const pos = PmCb.resolveSectorScreenTarget(mapId, provId);
	if (!pos.ok) {
		PmCb.state.statusText = 'Nelze otestovat — nejprve nakalibruj aktuální mapu!';
		PmCb.renderPanel();
		return;
	}
	const meta = PmCb.getSectorMeta(mapId, provId);
	const label = meta ? meta.short : ('ID ' + provId);
	PmCb.state.testOverride = { cmd: `TEST:${provId}:${pos.stopCode}:${pos.screenX}:${pos.screenY}`, expiresAt: Date.now() + 3600 };
	PmCb.state.statusText = `🔍 Test přesunu na ${label} (${pos.stopCode} → ${pos.screenX}, ${pos.screenY})`;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel();
};

PmCb.startFineTuneSector = function (provId) {
	const mapId = PmCb.state.mapId;
	if (!mapId || !PmCb.getMapCalibration(mapId)) {
		PmCb.state.statusText = 'Nejprve nakalibruj mapu (6 bodů), pak lze doladit sektor.';
		PmCb.renderPanel();
		return;
	}
	PmCb.triggerSectorTestMove(provId);
	PmCb.fineTuneTargetId = Number(provId) || 0;
	PmCb.touchPanelActivity(false);
	const meta = PmCb.getSectorMeta(mapId, PmCb.fineTuneTargetId);
	PmCb.state.statusText = `📌 Po přesunu najeď na štítek ${meta ? meta.short : provId} a stiskni MEZERNÍK (nebo Ctrl+klik)`;
	PmCb.renderPanel();
};

PmCb.recordCalibrationOrTunePoint = function (pt) {
	if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;

	if (PmCb.fineTuneTargetId !== null && PmCb.state.mapId) {
		const pid = PmCb.fineTuneTargetId;
		PmCb.fineTuneTargetId = null;
		PmCb.touchPanelActivity(false);
		const oldOff = PmCb.getSectorOffset(PmCb.state.mapId, pid);
		PmCb.setSectorOffset(PmCb.state.mapId, pid, 0, 0);
		const basePos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, pid);
		if (basePos.ok) {
			const dx = Math.round(pt.x) - basePos.screenX;
			const dy = Math.round(pt.y) - basePos.screenY;
			if (Math.abs(dx) < 260 && Math.abs(dy) < 260) {
				PmCb.setSectorOffset(PmCb.state.mapId, pid, dx, dy);
				PmCb.playTone('calib');
				PmCb.state.statusText = `✅ Korekce uložena (${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy} px)`;
			} else {
				PmCb.setSectorOffset(PmCb.state.mapId, pid, oldOff.dx, oldOff.dy);
				PmCb.state.statusText = '⚠️ Bod byl příliš daleko — korekce zrušena';
			}
		}
		PmCb.renderPanel(true);
		return;
	}

	const wiz = PmCb.state.calibWizard;
	if (!wiz.active) return;
	const cleanPt = { x: Math.round(pt.x), y: Math.round(pt.y) };
	PmCb.touchPanelActivity(false);
	PmCb.playTone('calib');

	const nextCmdByStep = {
		1: 'CALIB:2:ESC',
		2: 'CALIB:3:RT',
		3: 'CALIB:4:RB',
		4: 'CALIB:5:ESC',
		5: 'CALIB:6:LB'
	};

	if (wiz.step >= 1 && wiz.step <= 5) {
		wiz.errorMsg = '';
		wiz['pt' + wiz.step] = cleanPt;
		const nextCmd = nextCmdByStep[wiz.step];
		wiz.step += 1;
		PmCb.setTitleCommand(nextCmd);
		PmCb.renderPanel(true);
		return;
	}

	if (wiz.step === 6) {
		wiz.pt6 = cleanPt;
		const res = PmCb.computeCalibrationFrom6Points(
			wiz.mapId,
			wiz.p1Id, wiz.pt1,
			wiz.p2Id, wiz.pt2,
			wiz.p3Id, wiz.pt3,
			wiz.p4Id, wiz.pt4,
			wiz.p5Id, wiz.pt5,
			wiz.p6Id, wiz.pt6
		);
		if (!res.ok) {
			wiz.errorMsg = res.error;
			PmCb.state.statusText = '❌ ' + res.error;
			PmCb.playTone('loss');
			wiz.step = 1;
			PmCb.setTitleCommand('CALIB:1:LT');
			PmCb.renderPanel(true);
			return;
		}
		wiz.errorMsg = '';
		wiz.active = false;
		PmCb.touchPanelActivity(false);
		PmCb.playTone('start');
		PmCb.setTitleCommand('CALIB:DONE');
		PmCb.state.statusText = `✅ 6bodová kalibrace uložena pro ${PmCb.MAP_LABELS[wiz.mapId] || wiz.mapId}`;
		setTimeout(() => {
			if (!PmCb.state.userPaused) PmCb.state.armed = true;
			PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
		}, 700);
		PmCb.renderPanel(true);
	}
};

PmCb.onGlobalPointerMove = function (e) {
	if (Number.isFinite(e.screenX) && Number.isFinite(e.screenY) && (e.screenX !== 0 || e.screenY !== 0 || e.clientX === 0)) {
		PmCb.state.lastMouseScreen = { x: Math.round(e.screenX), y: Math.round(e.screenY) };
	}
	const panel = document.getElementById('pm-cb-panel');
	let inPanel = false;
	if (panel && panel.offsetParent !== null && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
		const r = panel.getBoundingClientRect();
		inPanel = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
	}
	PmCb.lastPointerInPanel = inPanel;
	if (inPanel && !PmCb.settings.panelMinimized) {
		PmCb.lastPanelHoverOrClickAt = Date.now();
	}
};

PmCb.onGlobalPointerDown = function (e) {
	PmCb.onGlobalPointerMove(e);
	const panel = document.getElementById('pm-cb-panel');
	if (panel && panel.contains(e.target)) {
		PmCb.touchPanelActivity(false);
		PmCb._ctrlClickStart = null;
		return;
	}
	if (e.button === 0 && e.ctrlKey && (PmCb.state.calibWizard.active || PmCb.fineTuneTargetId !== null)) {
		PmCb._ctrlClickStart = { cx: e.clientX, cy: e.clientY, sx: Math.round(e.screenX), sy: Math.round(e.screenY) };
	} else {
		PmCb._ctrlClickStart = null;
	}
};

PmCb.onGlobalPointerUp = function (e) {
	PmCb.onGlobalPointerMove(e);
	const start = PmCb._ctrlClickStart;
	PmCb._ctrlClickStart = null;
	if (!start || e.button !== 0) return;
	if (Math.hypot(e.clientX - start.cx, e.clientY - start.cy) < 6) {
		PmCb.recordCalibrationOrTunePoint({ x: Math.round(e.screenX), y: Math.round(e.screenY) });
	}
};

PmCb.onGlobalKeyDown = function (e) {
	if (e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat && String(e.code || '') === 'KeyS') {
		e.preventDefault();
		e.stopPropagation();
		PmCb.setPanelHidden(!Boolean(PmCb.settings.panelHidden), true);
		return;
	}
	const panel = document.getElementById('pm-cb-panel');
	if (panel && document.activeElement && panel.contains(document.activeElement)) {
		PmCb.touchPanelActivity(true);
		if (e.key === 'Enter' && document.activeElement.tagName === 'INPUT') {
			try { document.activeElement.blur(); } catch (_) {}
		}
	}
	if (PmCb.state.activeMap !== 'gg') return;
	if (!PmCb.state.calibWizard.active && PmCb.fineTuneTargetId === null) return;
	if ((e.code !== 'Space' && e.key !== ' ') || e.repeat) return;
	const tag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
	if (tag === 'INPUT' || tag === 'TEXTAREA') return;
	e.preventDefault();
	e.stopPropagation();
	if (PmCb.lastPointerInPanel) {
		PmCb.state.statusText = '⚠️ Najeď kurzorem mimo panel na štítek sektoru a stiskni Mezerník';
		PmCb.renderPanel(false);
		return;
	}
	PmCb.recordCalibrationOrTunePoint(PmCb.state.lastMouseScreen);
};

PmCb.ensurePanelDom = function () {
	let panel = document.getElementById('pm-cb-panel');
	if (panel) return panel;
	PmCb.injectStyles();
	panel = document.createElement('div');
	panel.id = 'pm-cb-panel';
	if (PmCb.settings.panelMinimized) panel.classList.add('pmcb-minimized');
	else PmCb.touchPanelActivity(false);

	const maxLeft = Math.max(10, (window.innerWidth || 1920) - 328);
	const maxTop = Math.max(10, (window.innerHeight || 945) - 120);
	panel.style.left = Math.max(6, Math.min(maxLeft, PmCb.settings.panelPos.left)) + 'px';
	panel.style.top = Math.max(6, Math.min(maxTop, PmCb.settings.panelPos.top)) + 'px';
	panel.innerHTML = `
		<div class="pmcb-head" id="pmcb-drag-handle" title="Přetáhni myší (v minimalizovaném stavu kliknutím rozbalíš)">
			<div class="pmcb-head-left"><span class="pmcb-dot" id="pmcb-dot"></span><span id="pmcb-head-title">🛡️ PM CB Štít</span></div>
			<div>
				<button class="pmcb-icon-btn" id="pmcb-btn-sound" title="Zvuky zap/vyp">🔊</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-min" title="Minimalizovat / Rozbalit">—</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-hide" title="Úplně skrýt panel ve hře (zobrazit zpět: Alt+S nebo z Dispečera)">✕</button>
			</div>
		</div>
		<div class="pmcb-body" id="pmcb-body"></div>`;
	document.body.appendChild(panel);

	panel.addEventListener('focusin', () => PmCb.touchPanelActivity(true));
	panel.addEventListener('input', () => PmCb.touchPanelActivity(true));

	const handle = document.getElementById('pmcb-drag-handle');
	let drag = null;
	handle.addEventListener('mousedown', (ev) => {
		if (ev.target.closest('button')) return;
		const rect = panel.getBoundingClientRect();
		drag = { startX: ev.clientX, startY: ev.clientY, origL: rect.left, origT: rect.top, moved: false };
		PmCb._panelDragging = true;
		PmCb.touchPanelActivity(false);
		ev.preventDefault();
	});
	window.addEventListener('mousemove', (ev) => {
		if (!drag) return;
		if (Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) >= 4) drag.moved = true;
		if (!drag.moved) return;
		const nl = Math.max(4, Math.min((window.innerWidth || 1920) - 80, drag.origL + (ev.clientX - drag.startX)));
		const nt = Math.max(4, Math.min((window.innerHeight || 945) - 44, drag.origT + (ev.clientY - drag.startY)));
		panel.style.left = Math.round(nl) + 'px';
		panel.style.top = Math.round(nt) + 'px';
	});
	window.addEventListener('mouseup', () => {
		if (!drag) return;
		const wasMoved = drag.moved;
		drag = null;
		PmCb._panelDragging = false;
		if (wasMoved) {
			PmCb.settings.panelPos = { left: parseInt(panel.style.left, 10) || 16, top: parseInt(panel.style.top, 10) || 68 };
			PmCb.saveSettings();
			PmCb.touchPanelActivity(false);
		} else if (PmCb.settings.panelMinimized) {
			PmCb.setPanelMinimized(false, true);
		}
	});
	document.getElementById('pmcb-btn-sound').onclick = () => {
		PmCb.settings.soundEnabled = !PmCb.settings.soundEnabled;
		PmCb.touchPanelActivity(false);
		PmCb.saveSettings();
		PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-btn-min').onclick = () => {
		PmCb.setPanelMinimized(!PmCb.settings.panelMinimized, true);
	};
	document.getElementById('pmcb-btn-hide').onclick = () => {
		PmCb.setPanelHidden(true, true);
	};
	return panel;
};

PmCb.updatePanelVisibility = function () {
	const panel = PmCb.ensurePanelDom();
	const show = PmCb.shouldShowBrowserPanel();
	panel.style.display = show ? 'block' : 'none';
	if (show && !PmCb.settings.panelMinimized) PmCb.touchPanelActivity(false);
};

PmCb.lastStructSig = '';

PmCb.getAttBadgeProps = function () {
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	if (PmCb.settings.ignoreLimits) return { text: `Oslabení: ${attTxt} / ∞`, cls: 'pmcb-badge inf' };
	const isOver = (PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition);
	if (isOver && PmCb.settings.autoBuildCamps) {
		return { text: `Oslabení: ${attTxt} / ${PmCb.settings.maxAttrition} (🏰)`, cls: 'pmcb-badge warn' };
	}
	return { text: `Oslabení: ${attTxt} / ${PmCb.settings.maxAttrition}`, cls: 'pmcb-badge ' + (isOver ? 'err' : 'ok') };
};

PmCb.getSeasonBadgeProps = function () {
	const info = PmCb.state.seasonTiming || ((typeof PmCb.getSeasonTimingInfo === 'function') ? PmCb.getSeasonTimingInfo() : null);
	if (!info || !info.remainingSec) return { text: '', cls: 'pmcb-badge' };
	const txt = (typeof PmCb.formatSeasonRemaining === 'function') ? PmCb.formatSeasonRemaining(info.remainingSec) : '';
	if (!txt) return { text: '', cls: 'pmcb-badge' };
	return {
		text: `🏁 ${txt}`,
		cls: 'pmcb-badge ' + (info.inLast12h ? 'warn' : 'ok')
	};
};

PmCb.renderPanel = function (forceRebuild) {
	if (PmCb.state.activeMap !== 'gg') return;
	const panel = PmCb.ensurePanelDom();
	if (!PmCb.shouldShowBrowserPanel()) {
		panel.style.display = 'none';
		return;
	}
	panel.style.display = 'block';

	const dot = document.getElementById('pmcb-dot');
	const sndBtn = document.getElementById('pmcb-btn-sound');
	const minBtn = document.getElementById('pmcb-btn-min');
	if (sndBtn) sndBtn.textContent = PmCb.settings.soundEnabled ? '🔊' : '🔇';
	if (minBtn) minBtn.textContent = PmCb.settings.panelMinimized ? '▢' : '—';

	const isActivePhase = (PmCb.state.phase === 'FIGHT' || PmCb.state.phase === 'OPEN' || PmCb.state.phase === 'PREP' || PmCb.state.phase === 'BUILD' || PmCb.state.phase === 'SIGNAL');
	let dotCls = 'pmcb-dot';
	if (PmCb.state.phase === 'STOPPED') dotCls += ' err';
	else if (PmCb.state.armed && PmCb.settings.ignoreLimits && isActivePhase) dotCls += ' inf';
	else if (PmCb.state.armed && isActivePhase) dotCls += ' ok';
	else if (PmCb.state.armed) dotCls += ' warn';
	if (dot) dot.className = dotCls;

	const headTitle = document.getElementById('pmcb-head-title');
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	const hasNextTrial = (
		PmCb.state.activeTrial !== null &&
		PmCb.state.selectedTrial !== null &&
		PmCb.state.selectedTrial !== PmCb.state.activeTrial
	);
	const trialTxt = PmCb.state.activeTrial !== null
		? (hasNextTrial ? ` • Zk. ${PmCb.state.activeTrial}→${PmCb.state.selectedTrial}` : ` • Zk. ${PmCb.state.activeTrial}`)
		: '';
	const limShort = PmCb.settings.ignoreLimits ? '∞' : PmCb.settings.maxAttrition;
	const campMini = PmCb.settings.autoBuildCamps ? ' 🏰' : '';
	if (headTitle) {
		headTitle.textContent = PmCb.settings.panelMinimized
			? `🛡️ ${PmCb.worldInfo.letter} • Osl. ${attTxt}/${limShort}${campMini}`
			: `🛡️ PM CB Štít (${PmCb.worldInfo.label}${trialTxt})`;
	}
	if (PmCb.settings.panelMinimized) return;

	const body = document.getElementById('pmcb-body');
	const wiz = PmCb.state.calibWizard;
	const mapId = PmCb.state.mapId;
	const mapName = PmCb.MAP_LABELS[mapId] || (mapId || 'Načítám mapu...');
	const hasCalib = Boolean(PmCb.getMapCalibration(mapId));
	const targets = PmCb.getWatchedTargets().slice(0, 6);
	const unl = PmCb.settings.ignoreLimits;
	const allOpen = PmCb.settings.fightUnmarked;
	const guardCenter = Boolean(PmCb.settings.guardCenterRings);
	const autoMark20 = Boolean(PmCb.settings.autoMarkTarget20);
	const autoChatCb = Boolean(PmCb.settings.autoAnnounceCbChat);
	const autoCamps = Boolean(PmCb.settings.autoBuildCamps);
	const campMode = (typeof PmCb.normalizeCampBuildMode === 'function')
		? PmCb.normalizeCampBuildMode(PmCb.settings.campBuildMode)
		: 'classic';
	const seasonInfo = PmCb.state.seasonTiming || ((typeof PmCb.getSeasonTimingInfo === 'function') ? PmCb.getSeasonTimingInfo() : null);
	const inLast12h = Boolean(PmCb.state.campCutoffActive || (seasonInfo && seasonInfo.inLast12h));
	const sb = PmCb.getSeasonBadgeProps();
	const effHoldMapId = (typeof PmCb.getEffectiveHoldMapId === 'function') ? PmCb.getEffectiveHoldMapId(mapId) : (mapId || 'volcano_archipelago');
	const heldIds = (typeof PmCb.getHeldSectorIds === 'function') ? PmCb.getHeldSectorIds(effHoldMapId) : [];
	const holdMarginVal = Math.max(1, Number(PmCb.settings.holdStopMargin) || 5);
	if (typeof PmCb.ensureAllyRoundValid === 'function') PmCb.ensureAllyRoundValid();
	const cbGuilds = Array.isArray(PmCb.state.cbGuilds) ? PmCb.state.cbGuilds : [];
	const allyGuildIds = Array.isArray(PmCb.settings.allyGuildIds) ? PmCb.settings.allyGuildIds : [];

	const structSig = JSON.stringify({
		w: wiz.active ? wiz.step : 0, wErr: wiz.errorMsg || '',
		p1: wiz.p1Id, p2: wiz.p2Id, p3: wiz.p3Id, p4: wiz.p4Id, p5: wiz.p5Id, p6: wiz.p6Id,
		m: mapId, hm: effHoldMapId, hIds: heldIds, hM: holdMarginVal,
		alG: cbGuilds.map((g) => `${g.guildId}:${g.spawnShort}`), alSel: allyGuildIds,
		c: hasCalib, a: PmCb.state.armed, ph: PmCb.state.phase,
		act: PmCb.state.activeTargetId, bAct: PmCb.state.activeBuildTargetId, ft: PmCb.fineTuneTargetId,
		unl: unl, ao: allOpen, gc: guardCenter, am20: autoMark20, chCb: autoChatCb, ac: autoCamps, cm: campMode, l12: inLast12h, hasSb: Boolean(sb.text),
		tr: PmCb.state.activeTrial, str: PmCb.state.selectedTrial,
		tIds: targets.map((t) => `${t.id}:${t.isFocus}:${t.isManualHeld}:${t.isAllyHeld}:${t.isCenterHeld}:${t.atHoldCap}:${t.eligibleNow}:${t.penalty}:${t.unlocked}:${t.enemyRacing}`)
	});

	if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
	const campsTxt = (PmCb.state.sessionCampsBuilt || 0) > 0 ? ` • 🏰 ${PmCb.state.sessionCampsBuilt}` : '';
	const seasonCntTxt = (typeof PmCb.state.seasonFights === 'number' && PmCb.state.seasonFights >= 0)
		? ` • Kolo: ${PmCb.state.seasonFights}`
		: '';
	const fightsLabel = (PmCb.state.sessionLosses > 0
		? `Dnes: ${PmCb.state.sessionFights}${seasonCntTxt} (prohry ${PmCb.state.consecutiveLosses}/${PmCb.settings.maxConsecutiveLosses})`
		: `Dnes: ${PmCb.state.sessionFights}${seasonCntTxt}`) + campsTxt;

	const activeBodyField = Boolean(
		!forceRebuild &&
		body &&
		document.activeElement &&
		body.contains(document.activeElement) &&
		/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName || '')
	);

	if ((!forceRebuild && structSig === PmCb.lastStructSig) || activeBodyField) {
		const stEl = document.getElementById('pmcb-live-status');
		if (stEl) stEl.textContent = PmCb.state.statusText;
		const attEl = document.getElementById('pmcb-att-badge');
		if (attEl) { const bp = PmCb.getAttBadgeProps(); attEl.textContent = bp.text; attEl.className = bp.cls; }
		const sbEl = document.getElementById('pmcb-season-badge');
		if (sbEl && sb.text) { sbEl.textContent = sb.text; sbEl.className = sb.cls; }
		const fEl = document.getElementById('pmcb-fights-cnt');
		if (fEl) fEl.textContent = fightsLabel;
		for (const t of targets) {
			const cdEl = document.getElementById(`pmcb-cd-${t.id}`);
			if (cdEl) cdEl.textContent = t.unlocked ? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO') : PmCb.formatCountdown(t.remainingSec);
		}
		for (const hid of heldIds) {
			const hProgEl = document.getElementById(`pmcb-hprog-${hid}`);
			if (hProgEl && PmCb.state.provinces && PmCb.state.provinces[hid] && effHoldMapId === mapId) {
				const hp = PmCb.getOwnProgress(PmCb.state.provinces[hid]);
				hProgEl.textContent = hp.maxProgress > 0 ? ` (${hp.progress}/${hp.maxProgress})` : '';
			}
		}
		return;
	}
	PmCb.lastStructSig = structSig;

	if (wiz.active) {
		const stepNum = Math.max(1, Math.min(6, Number(wiz.step) || 1));
		const metaStep = PmCb.CALIB_STEPS_META[stepNum] || PmCb.CALIB_STEPS_META[1];
		const propKey = 'p' + stepNum + 'Id';
		const selId = 'pmcb-cal-s' + stepNum;
		const curSectorId = wiz[propKey];
		const targetBanner = PmCb.formatCalibTargetBanner(mapId, curSectorId);
		const errHtml = wiz.errorMsg ? `<div class="pmcb-calib-err">❌ ${wiz.errorMsg}</div>` : '';

		body.innerHTML = `
			<div class="pmcb-card">
				<div class="pmcb-status">${metaStep.title}</div>
				${errHtml}
				<div class="pmcb-sub">${metaStep.hint}</div>
				<div class="pmcb-calib-target">${targetBanner}</div>
				<select class="pmcb-select" id="${selId}">${PmCb.buildSectorOptionsHtml(mapId, curSectorId)}</select>
			</div>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-cal-cancel">✖ Zrušit kalibraci</button>
			<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;
		const sel = document.getElementById(selId);
		if (sel) {
			sel.onchange = () => {
				wiz[propKey] = Number(sel.value) || 0;
				sel.blur();
				PmCb.renderPanel(true);
			};
		}
		document.getElementById('pmcb-cal-cancel').onclick = () => PmCb.cancelCalibWizard();
		return;
	}

	const bp = PmCb.getAttBadgeProps();
	const calCls = hasCalib ? 'ok' : 'err';
	const dimCls = unl ? ' pmcb-dim' : '';
	const emptyMsg = allOpen ? 'Žádný otevřený sektor ani terč v limitu.' : 'Žádný aktivní terč 🎯 na mapě (lze otevřít Útok ručně).';

	const targetsHtml = targets.length === 0
		? `<div class="pmcb-sub">${emptyMsg}</div>`
		: targets.map((t) => {
			const pCls = unl ? 'inf' : (t.penalty <= PmCb.settings.maxPenalty ? 'ok' : (t.penalty < 100 ? 'warn' : 'err'));
			const timeOrProg = t.unlocked ? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO') : PmCb.formatCountdown(t.remainingSec);
			const icon = t.isFocus ? '🎯' : '⚔️';
			const raceBadge = (unl && t.enemyRacing) ? ' 🔥' : '';
			const holdBadge = t.isManualHeld ? ' ✋' : (t.isAllyHeld ? ' 🤝' : (t.isCenterHeld ? ' 🛡️' : ''));
			const rowCls = `pmcb-trow${PmCb.state.activeTargetId === t.id ? ' active' : ''}${t.isHeld ? ' held' : ''}`;
			const holdBtnCls = `pmcb-icon-btn pmcb-hold-btn${t.isManualHeld ? ' held-on' : ''}`;
			const holdBtnTitle = t.isManualHeld
				? `Zrušit trvalé držení před koncem u ${t.short}`
				: `Trvale držet ${t.short} před zavřením v každé točce tohoto CB`;
			return `
				<div class="${rowCls}">
					<span><b>${icon} ${t.short}${raceBadge}${holdBadge}</b>${!t.adjacent ? ' <small>(nesousedí)</small>' : ''}</span>
					<span>
						<span class="pmcb-badge ${pCls}">${t.penalty}%</span>
						<b id="pmcb-cd-${t.id}" style="margin:0 3px;">${timeOrProg}</b>
						<button class="${holdBtnCls}" data-id="${t.id}" title="${holdBtnTitle}">✋</button>
						<button class="pmcb-icon-btn pmcb-test-btn" data-id="${t.id}" title="Otestovat přesun myši na ${t.short}">🔍</button>
						<button class="pmcb-icon-btn pmcb-tune-btn" data-id="${t.id}" title="Doladit pozici ${t.short} (Mezerník / Ctrl+klik)">📌</button>
					</span>
				</div>`;
		}).join('');

	const holdMapList = PmCb.getMapMeta(effHoldMapId) || [];
	const heldSet = {};
	for (const hid of heldIds) heldSet[hid] = true;
	const availHoldOpts = holdMapList
		.filter((s) => !heldSet[s.id])
		.map((s) => `<option value="${s.id}">${s.short} (${s.name.split(': ')[1] || s.name})</option>`)
		.join('');
	const holdChipsHtml = heldIds.length === 0
		? `<div class="pmcb-sub">Žádný vybraný sektor — zavírá všechny do konce.</div>`
		: `<div class="pmcb-hold-chips">${heldIds.map((hid) => {
			const sm = PmCb.getSectorMeta(effHoldMapId, hid);
			const sShort = sm ? sm.short : ('ID ' + hid);
			let progPart = '';
			if (effHoldMapId === mapId && PmCb.state.provinces && PmCb.state.provinces[hid]) {
				const hp = PmCb.getOwnProgress(PmCb.state.provinces[hid]);
				if (hp.maxProgress > 0) progPart = ` (${hp.progress}/${hp.maxProgress})`;
			}
			return `<span class="pmcb-hold-chip" title="${sm ? sm.name : sShort} — nezavírat (stop ${holdMarginVal} před koncem)">✋ ${sShort}<small id="pmcb-hprog-${hid}">${progPart}</small><button class="pmcb-hold-chip-x" data-id="${hid}" title="Odebrat ${sShort} ze seznamu nezavíraných">✖</button></span>`;
		}).join('')}</div>`;
	const holdMapSwitchHtml = !mapId
		? `<button class="pmcb-btn-sec" id="pmcb-btn-hold-map" style="padding:1px 6px;font-size:10.5px;" title="Přepnout mapu pro předběžný výběr sektorů">${effHoldMapId === 'waterfall_archipelago' ? 'Vodopád ⇄' : 'Sopka ⇄'}</button>`
		: '';
	const allyChipsHtml = cbGuilds.length === 0
		? `<div class="pmcb-sub">Cechy se načtou po vstupu do mapy CB (platí jen pro toto kolo CB).</div>`
		: `<div class="pmcb-hold-chips">${cbGuilds.map((g) => {
			const isAl = allyGuildIds.indexOf(g.guildId) >= 0;
			const nTxt = (Array.isArray(g.neighborShorts) && g.neighborShorts.length > 0) ? ` (${g.neighborShorts.join(', ')})` : '';
			const activeStyle = isAl
				? 'border-color:#10b981;background:rgba(16,185,129,0.24);color:#d1fae5;cursor:pointer;'
				: 'opacity:0.82;cursor:pointer;';
			return `<button type="button" class="pmcb-hold-chip pmcb-ally-btn" data-gid="${g.guildId}" style="${activeStyle}" title="Nezavírat okolí domečku ${g.spawnShort || ''} cechu ${g.name}${nTxt} (jen toto kolo CB)">${isAl ? '🤝 ' : '⚪ '}${g.name}${nTxt}</button>`;
		}).join('')}</div>`;

	const campStyle = autoCamps ? 'border-color:#f59e0b;color:#fde68a;background:rgba(217,119,6,0.22);' : '';
	const campModeShort = campMode === 'vp'
		? 'MAX BODY (až 3)'
		: (campMode === 'goods' ? 'ŠETŘIT SURKY (max 2)' : '2× POLNÍ TÁBOR');
	const campBtnText = autoCamps
		? (inLast12h ? `🏰 Oblehy: ${campModeShort} (< 12h)` : `🏰 Oblehy ZAP: ${campModeShort}`)
		: (inLast12h ? '🏰 Oblehy: VYPNUTO (konec CB < 12h)' : '🏰 Oblehy: VYPNUTO (nestaví budovy)');
	const campModeBtnLabel = (typeof PmCb.getCampBuildModeLabel === 'function')
		? PmCb.getCampBuildModeLabel(campMode)
		: '🏰 Klasika (2× Polní tábor)';
	const seasonBadgeHtml = sb.text
		? `<span class="${sb.cls}" id="pmcb-season-badge" title="Zbývající čas do konce aktuálního 11denního kola CB (12h před koncem se oblehy samy vypnou)" style="margin-right:4px;">${sb.text}</span>`
		: '';

	body.innerHTML = `
		<div class="pmcb-row">
			<span class="${bp.cls}" id="pmcb-att-badge" style="cursor:pointer" title="Klikni pro ruční úpravu oslabení">${bp.text}</span>
			<span class="pmcb-sub" id="pmcb-fights-cnt" style="cursor:pointer" title="Klikni pro ruční úpravu dnešních bojů">${fightsLabel}</span>
		</div>
		<div class="pmcb-row">
			<span class="pmcb-sub"><b>${mapName}</b></span>
			<span>
				${seasonBadgeHtml}<span class="pmcb-badge ${calCls}">${hasCalib ? 'Kal. OK' : 'Chybí kal.'}</span>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-copy" title="Zkopírovat kalibraci pro jiný svět">📋</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-paste" title="Vložit kalibraci ze Světa H">📥</button>
			</span>
		</div>
		<div class="pmcb-card"><div class="pmcb-status" id="pmcb-live-status">${PmCb.state.statusText}</div></div>
		<button class="pmcb-btn pmcb-btn-mode${allOpen ? ' active' : ''}" id="pmcb-btn-mode" title="Přepíná mezi bojem na všech otevřených sektorech (terč 🎯 má vždy přednost) a čekáním pouze na terče 🎯">
			${allOpen ? '🗺️ Cíl: VŠECHNY OTEVŘENÉ (🎯 má přednost)' : '🎯 Cíl: JEN TERČE (+ ručně otevřený Útok)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${guardCenter ? ' active' : ''}" id="pmcb-btn-guard-center" title="V oblastech 1 a 2 (užší střed) nezavře sektor, pokud už je celé jeho okolí naše — jakmile soupeř zabere sousední sektor, okamžitě tento sektor doklepne a zavře">
			${guardCenter ? '🛡️ Střed 1–2: HLÍDAT (zavře po útoku soupeře vedle)' : '🛡️ Střed 1–2: NEHLÍDAT (zavírá normálně)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${autoMark20 ? ' active' : ''}" id="pmcb-btn-mark20" title="Označí vždy jen 1 nejdřívější sousední 20% sektor (pouze po 15 minutách bez cizího terče nebo stopky od jiného velitele; nikdy nepřeznačuje cizí značky, ale pokud je cizí terč starší než 15 min a otevře se dřívější 20% sektor, označí ho)">
			${autoMark20 ? (((typeof PmCb.getForeignSignalPauseRemainingMs === 'function' ? PmCb.getForeignSignalPauseRemainingMs() : 0) > 0) ? `🎯 Značit 20%: ČEKÁ 15m (${Math.ceil(PmCb.getForeignSignalPauseRemainingMs() / 60000)}m po veliteli)` : '🎯 Značit 20% (1 terč • 15m klid): ZAP') : '🎯 Značit 20% sektory: VYPNUTO'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${autoChatCb ? ' active' : ''}" id="pmcb-btn-chat-cb" title="5 minut před prvním bojem otevře Centrum zpráv (C) → Cechovní bitvy a vypíše časy zamčených 🎯 20% sektorů (⚔️ červená / 🛡️ modrá, s podpisem 🏹)">
			${autoChatCb ? '📢 Chat CB (5m • 🏹): ZAPNUTO' : '📢 Chat CB (5m před 🎯 20%): VYP'}
		</button>
		<button class="pmcb-btn pmcb-btn-unl${unl ? ' active' : ''}" id="pmcb-btn-unl" title="Vypne kontrolu % postihu sektoru i limitu oslabení (pro nízkou zkoušku)">
			${unl ? '♾️ BEZ LIMITŮ ZAPNUTO (nekonečné boje)' : '♾️ Zapnout BEZ LIMITŮ (nízká zkouška)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${autoCamps ? ' active' : ''}" id="pmcb-btn-camps" style="${campStyle}" title="Automatická stavba oblehů po bojích (pokladna musí mít >= 80 000 u každé surky; 12h před koncem CB se automaticky vypne)">
			${campBtnText}
		</button>
		<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-camp-mode" title="Přepnout režim výběru budov oblehů (u všech platí stop pod 80 000 surek v pokladně a vypnutí 12 h před koncem CB)">
			⚙️ Režim oblehů: ${campModeBtnLabel}
		</button>
		<div class="pmcb-card">
			<div class="pmcb-row${dimCls}"><span>Max. postih sektoru (%):</span><input type="number" class="pmcb-input" id="pmcb-in-pen" min="0" max="100" step="5" value="${PmCb.settings.maxPenalty}"></div>
			<div class="pmcb-row${dimCls}"><span>Stop při oslabení:</span><input type="number" class="pmcb-input" id="pmcb-in-att" min="1" max="5000" step="5" value="${PmCb.settings.maxAttrition}"></div>
			<div class="pmcb-row"><span>Rezerva před zavřením (vše):</span><input type="number" class="pmcb-input" id="pmcb-in-margin" min="0" max="50" step="1" value="${PmCb.settings.stopMargin}"></div>
			<div class="pmcb-row"><span>Stop po prohrách v řadě:</span><input type="number" class="pmcb-input" id="pmcb-in-loss" min="1" max="15" step="1" value="${PmCb.settings.maxConsecutiveLosses}"></div>
		</div>
		<div class="pmcb-card">
			<div class="pmcb-row"><span title="Zaškrtni spojenecký cech — autopilot nebude zavírat sektory přímo kolem jeho základního domečku (samo skončí s koncem kola CB)"><b>🤝 Spojenci v tomto CB (okolí domečku):</b></span></div>
			${allyChipsHtml}
		</div>
		<div class="pmcb-card">
			<div class="pmcb-row">
				<span><b>✋ Nezavírat v CB:</b> ${holdMapSwitchHtml}</span>
				<span class="pmcb-sub" title="Kolik bojů před koncem zastavit u vybraných sektorů níže">před koncem: <input type="number" class="pmcb-input" id="pmcb-in-hold-margin" min="1" max="100" step="1" value="${holdMarginVal}" style="width:44px;"></span>
			</div>
			<select class="pmcb-select" id="pmcb-hold-add-sel" style="width:100%;">
				<option value="">+ Vyber sektor ze seznamu...</option>
				${availHoldOpts}
			</select>
			${holdChipsHtml}
		</div>
		<div class="pmcb-targets">${targetsHtml}</div>
		<div class="pmcb-row">
			<button class="pmcb-btn ${PmCb.state.armed ? 'pmcb-btn-arm armed' : 'pmcb-btn-arm'}" id="pmcb-btn-toggle" style="flex:1">${PmCb.state.armed ? '⏸ Pozastavit hlídače' : '▶ Zapnout hlídače (pro F9)'}</button>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-calib" title="6bodová kalibrace aktuální mapy přes všechny 4 rohy">🎯 Kalibrovat</button>
		</div>
		<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;

	document.getElementById('pmcb-att-badge').onclick = () => {
		PmCb.touchPanelActivity(false);
		const val = window.prompt('Zadej své aktuální oslabení v CB:', PmCb.state.attrition !== null ? String(PmCb.state.attrition) : '0');
		PmCb.touchPanelActivity(false);
		if (val !== null && val.trim() !== '' && Number.isFinite(Number(val))) {
			PmCb.state.attrition = Math.max(0, Math.round(Number(val)));
			PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
		}
	};
	document.getElementById('pmcb-fights-cnt').onclick = () => {
		PmCb.touchPanelActivity(false);
		if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
		const val = window.prompt('Zadej dnešní počet bojů v CB:', String(PmCb.state.sessionFights || 0));
		PmCb.touchPanelActivity(false);
		if (val !== null && val.trim() !== '' && Number.isFinite(Number(val))) {
			const cleanVal = Math.max(0, Math.round(Number(val)));
			PmCb.state.sessionFights = cleanVal;
			if (typeof PmCb.state.seasonFights === 'number' && Number.isFinite(PmCb.state.seasonFights)) {
				if (PmCb.state.seasonFights < cleanVal) {
					PmCb.state.seasonFights = cleanVal;
				}
				PmCb.state.dayStartSeasonFights = PmCb.state.seasonFights - cleanVal;
			}
			PmCb.state.manualFightsStamp = Date.now();
			if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
			PmCb.renderPanel(true);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
	};
	document.getElementById('pmcb-btn-cal-copy').onclick = () => { PmCb.touchPanelActivity(false); PmCb.handleCopyCalib(); };
	document.getElementById('pmcb-btn-cal-paste').onclick = () => { PmCb.touchPanelActivity(false); PmCb.handlePasteCalib(); };
	document.getElementById('pmcb-btn-mode').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleFightUnmarked(); };
	const guardCenterBtn = document.getElementById('pmcb-btn-guard-center');
	if (guardCenterBtn) {
		guardCenterBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleGuardCenterRings === 'function') PmCb.toggleGuardCenterRings();
		};
	}
	const mark20Btn = document.getElementById('pmcb-btn-mark20');
	if (mark20Btn) {
		mark20Btn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAutoMarkTarget20 === 'function') PmCb.toggleAutoMarkTarget20();
		};
	}
	const chatCbBtn = document.getElementById('pmcb-btn-chat-cb');
	if (chatCbBtn) {
		chatCbBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAutoAnnounceCbChat === 'function') PmCb.toggleAutoAnnounceCbChat();
		};
	}
	document.getElementById('pmcb-btn-unl').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleIgnoreLimits(); };
	document.getElementById('pmcb-btn-camps').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleAutoBuildCamps(); };
	const campModeBtn = document.getElementById('pmcb-btn-camp-mode');
	if (campModeBtn) {
		campModeBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.cycleCampBuildMode === 'function') PmCb.cycleCampBuildMode();
		};
	}

	document.getElementById('pmcb-in-pen').onchange = (e) => {
		PmCb.settings.maxPenalty = Math.max(0, Math.min(100, Number(e.target.value) || 20));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-att').onchange = (e) => {
		PmCb.settings.maxAttrition = Math.max(1, Math.min(5000, Number(e.target.value) || 40));
		if (
			PmCb.state.phase === 'STOPPED' &&
			String(PmCb.state.stopReason).startsWith('OSLABENI') &&
			(PmCb.state.attrition === null || PmCb.state.attrition < PmCb.settings.maxAttrition || PmCb.settings.autoBuildCamps)
		) {
			PmCb.state.armed = true;
			PmCb.state.userPaused = false;
			PmCb.state.stopReason = '';
			PmCb.state.phase = 'SCANNING';
		}
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-margin').onchange = (e) => {
		PmCb.settings.stopMargin = Math.max(0, Math.min(100, Number(e.target.value) || 0));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-loss').onchange = (e) => {
		PmCb.settings.maxConsecutiveLosses = Math.max(1, Math.min(15, Math.round(Number(e.target.value) || 3)));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	const holdMarginIn = document.getElementById('pmcb-in-hold-margin');
	if (holdMarginIn) {
		holdMarginIn.onchange = (e) => {
			PmCb.settings.holdStopMargin = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 5)));
			PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		};
	}
	const holdAddSel = document.getElementById('pmcb-hold-add-sel');
	if (holdAddSel) {
		holdAddSel.onmousedown = () => PmCb.touchPanelActivity(true);
		holdAddSel.onchange = (e) => {
			const val = e.target.value;
			e.target.value = '';
			try { e.target.blur(); } catch (_) {}
			PmCb.touchPanelActivity(false);
			if (val !== '' && Number.isFinite(Number(val))) {
				PmCb.addHeldSector(Number(val), effHoldMapId);
			}
		};
	}
	const holdMapBtn = document.getElementById('pmcb-btn-hold-map');
	if (holdMapBtn) {
		holdMapBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.settings.holdPreviewMapId = (effHoldMapId === 'volcano_archipelago')
				? 'waterfall_archipelago'
				: 'volcano_archipelago';
			PmCb.saveSettings();
			PmCb.renderPanel(true);
		};
	}
	body.querySelectorAll('.pmcb-hold-chip-x').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.removeHeldSector(Number(b.dataset.id) || 0, effHoldMapId);
		};
	});
	body.querySelectorAll('.pmcb-ally-btn').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAllyGuild === 'function') {
				PmCb.toggleAllyGuild(Number(b.dataset.gid) || 0);
			}
		};
	});
	body.querySelectorAll('.pmcb-hold-btn').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.toggleHeldSector(Number(b.dataset.id) || 0, effHoldMapId);
		};
	});
	document.getElementById('pmcb-btn-toggle').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleArmed(); };
	document.getElementById('pmcb-btn-calib').onclick = () => { PmCb.touchPanelActivity(false); PmCb.startCalibWizard(); };

	body.querySelectorAll('.pmcb-test-btn').forEach((b) => { b.onclick = () => { PmCb.touchPanelActivity(false); PmCb.triggerSectorTestMove(Number(b.dataset.id) || 0); }; });
	body.querySelectorAll('.pmcb-tune-btn').forEach((b) => { b.onclick = () => { PmCb.touchPanelActivity(false); PmCb.startFineTuneSector(Number(b.dataset.id) || 0); }; });
};

PmCb.boot = function () {
	if (PmCb._booted) return;
	PmCb._booted = true;
	window.addEventListener('pointermove', PmCb.onGlobalPointerMove, { capture: true, passive: true });
	window.addEventListener('pointerdown', PmCb.onGlobalPointerDown, { capture: true, passive: true });
	window.addEventListener('pointerup', PmCb.onGlobalPointerUp, { capture: true, passive: true });
	window.addEventListener('keydown', PmCb.onGlobalKeyDown, { capture: true });
	window.addEventListener('mouseout', (ev) => {
		if (!ev.relatedTarget) PmCb.lastPointerInPanel = false;
	}, { passive: true });
	window.addEventListener('blur', () => {
		PmCb.lastPointerInPanel = false;
		PmCb._panelDragging = false;
	}, { passive: true });

	const hookTimer = setInterval(() => { if (PmCb.attachProxyHooks()) clearInterval(hookTimer); }, 120);
	PmCb.attachProxyHooks();

	setInterval(() => {
		if (!PmCb._hooksAttached) PmCb.attachProxyHooks();
		PmCb.syncFromForgeHammerGlobals();
		if (PmCb.state.activeMap === 'gg') {
			PmCb.evaluateAutopilot();
			PmCb.checkPanelAutoMinimize();
			PmCb.renderPanel(false);
		}
	}, 100);
};

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', () => PmCb.boot());
} else {
	PmCb.boot();
}


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.suppressHammerBoxesUntilMs = Number(PmCb.suppressHammerBoxesUntilMs) || 0;
PmCb._lastCloseFhStamp = Number(PmCb._lastCloseFhStamp) || 0;
PmCb._hammerBoxGuardTimer = PmCb._hammerBoxGuardTimer || null;

PmCb.isHammerBoxSuppressionActive = function () {
	if (PmCb.state && PmCb.state.activeMap === 'gg') {
		PmCb.suppressHammerBoxesUntilMs = 0;
		return false;
	}
	return Date.now() < (Number(PmCb.suppressHammerBoxesUntilMs) || 0);
};

PmCb.disarmHammerBoxSuppression = function () {
	PmCb.suppressHammerBoxesUntilMs = 0;
	if (PmCb._hammerBoxGuardTimer) {
		clearInterval(PmCb._hammerBoxGuardTimer);
		PmCb._hammerBoxGuardTimer = null;
	}
};

PmCb.cancelHammerGbgRankingTimer = function () {
	try {
		if (typeof GuildFights !== 'undefined' && GuildFights && GuildFights.GlobalRankingTimeout) {
			clearTimeout(GuildFights.GlobalRankingTimeout);
			GuildFights.GlobalRankingTimeout = null;
		}
	} catch (_) {}
};

PmCb.countBlockingHammerBoxes = function () {
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
	let count = 0;
	const nodes = document.querySelectorAll('.window-box:not(.popped-out), .helper-blocker, #GBGSeasonOverflow');
	for (const el of nodes) {
		if (!el) continue;
		const id = String(el.id || '');
		if (id === 'TooltipContainer' || id === 'pm-cb-panel') continue;
		const style = (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function')
			? window.getComputedStyle(el)
			: null;
		if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
		count += 1;
	}
	return count;
};

PmCb.closeBlockingHammerBoxes = function () {
	PmCb.cancelHammerGbgRankingTimer();
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
	let closed = 0;
	const boxes = document.querySelectorAll('.window-box:not(.popped-out)');
	for (const el of boxes) {
		if (!el) continue;
		const id = String(el.id || '');
		if (id === 'TooltipContainer' || id === 'pm-cb-panel') continue;
		try {
			if (id && globalThis.FH?.HTML && typeof globalThis.FH.HTML.CloseOpenBox === 'function') {
				globalThis.FH.HTML.CloseOpenBox(id);
			}
		} catch (_) {}
		if (el.isConnected && typeof el.remove === 'function') {
			el.remove();
		}
		closed += 1;
	}

	const extras = document.querySelectorAll('.helper-blocker, #GBGSeasonOverflow, .jq-toast-wrap');
	for (const ex of extras) {
		if (ex && typeof ex.remove === 'function') {
			ex.remove();
			closed += 1;
		}
	}
	return closed;
};

PmCb.armHammerBoxSuppression = function (durationSec, stamp) {
	const numStamp = Number(stamp) || 0;
	if (numStamp > (PmCb._lastCloseFhStamp || 0)) {
		PmCb._lastCloseFhStamp = numStamp;
	}
	const rawSec = Number(durationSec);
	if (Number.isFinite(rawSec) && rawSec <= 0) {
		PmCb.disarmHammerBoxSuppression();
		return;
	}
	if (PmCb.state && PmCb.state.activeMap === 'gg') {
		PmCb.disarmHammerBoxSuppression();
		return;
	}
	const sec = Math.max(2, Math.min(25, Number.isFinite(rawSec) ? rawSec : 7));
	PmCb.suppressHammerBoxesUntilMs = Date.now() + sec * 1000;
	PmCb.closeBlockingHammerBoxes();

	if (!PmCb._hammerBoxGuardTimer) {
		PmCb._hammerBoxGuardTimer = setInterval(() => {
			if (!PmCb.isHammerBoxSuppressionActive()) {
				PmCb.disarmHammerBoxSuppression();
				return;
			}
			PmCb.cancelHammerGbgRankingTimer();
			if (PmCb.countBlockingHammerBoxes() > 0) {
				PmCb.closeBlockingHammerBoxes();
			}
		}, 240);
	}
};

PmCb.onGbgStatePacketGuard = function (dto) {
	if (!dto || typeof dto !== 'object') return;
	if (PmCb.state && typeof dto.stateId === 'string') {
		PmCb.state.lastGbgStateId = dto.stateId;
	}
	if (!PmCb.isHammerBoxSuppressionActive()) return;

	PmCb.cancelHammerGbgRankingTimer();
	if (dto.stateId !== 'participating') {
		PmCb.closeBlockingHammerBoxes();
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 70);
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 560);
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 980);
	}
};


var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.BRIDGE_PORT = 17580;
PmCb.BRIDGE_BASE_URL = `http://127.0.0.1:${PmCb.BRIDGE_PORT}`;
PmCb.bridgeState = {
	connected: false,
	inFlight: false,
	pendingUrgent: false,
	failCount: 0,
	useJsonpFallback: false,
	lastSentCmd: '',
	lastSyncAt: 0,
	lastOkAt: 0,
	pcAutoToggle: false
};

if (typeof PmCb.setTitleCommand === 'function' && !PmCb._titleHookedForBridge) {
	PmCb._titleHookedForBridge = true;
	const origSetTitleCmd = PmCb.setTitleCommand;
	PmCb.setTitleCommand = function (cmdStr) {
		const prevCmd = PmCb.state ? PmCb.state.lastTitleCmd : '';
		if (PmCb.state) PmCb.state.lastTitleCmd = String(cmdStr || '');
		const out = origSetTitleCmd.apply(this, arguments);
		if (cmdStr && cmdStr !== prevCmd && typeof PmCb.syncLocalDispecer === 'function') {
			PmCb.syncLocalDispecer(true);
		}
		return out;
	};
}

if (typeof PmCb.restoreCleanTitle === 'function' && !PmCb._cleanTitleHookedForBridge) {
	PmCb._cleanTitleHookedForBridge = true;
	const origRestoreTitle = PmCb.restoreCleanTitle;
	PmCb.restoreCleanTitle = function () {
		if (PmCb.state) PmCb.state.lastTitleCmd = 'WAIT:MIMO_CB';
		return origRestoreTitle.apply(this, arguments);
	};
}

PmCb.readCurrentBridgeCmd = function () {
	const rawCmd = String((PmCb.state && (PmCb.state.titleCmd || PmCb.state.lastTitleCmd)) || '').trim();
	if (PmCb.state && PmCb.state.activeMap !== 'gg') {
		if (/^(ENTER_CB:|CALIB:|TEST:|STOP:)/.test(rawCmd)) return rawCmd;
		return 'WAIT:MIMO_CB';
	}
	if (rawCmd) return rawCmd;
	const m = String(document.title || '').match(/\[CB:([^\]]+)\]/);
	return (m && m[1]) ? m[1] : 'IDLE';
};

PmCb.buildDispecerPayload = function () {
	if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
	if (typeof PmCb.ensureAllyRoundValid === 'function') PmCb.ensureAllyRoundValid();
	const st = PmCb.state || {};
	const cfg = PmCb.settings || {};
	const cmd = PmCb.readCurrentBridgeCmd();

	let watched = [];
	const hasKnownCbMap = Boolean(st.mapId && st.provinces && Object.keys(st.provinces).length > 0);
	if ((st.activeMap === 'gg' || hasKnownCbMap) && typeof PmCb.getWatchedTargets === 'function') {
		try {
			watched = PmCb.getWatchedTargets();
		} catch (_) {
			watched = [];
		}
	}

	let nextUnlockEpochSec = 0;
	const soonestLocked = watched.find((t) =>
		!t.unlocked &&
		!t.atHoldCap &&
		t.adjacent &&
		(t.isFocus || cfg.fightUnmarked) &&
		(cfg.ignoreLimits || t.penalty <= cfg.maxPenalty) &&
		t.remainingSec > 0
	);
	if (soonestLocked) {
		nextUnlockEpochSec = (Date.now() / 1000) + Number(soonestLocked.remainingSec);
	}

	let seasonRemainingTxt = '';
	if (typeof PmCb.getSeasonTimingInfo === 'function' && typeof PmCb.formatSeasonRemaining === 'function') {
		const sInfo = st.seasonTiming || PmCb.getSeasonTimingInfo();
		if (sInfo && sInfo.remainingSec) {
			seasonRemainingTxt = PmCb.formatSeasonRemaining(sInfo.remainingSec);
		}
	}

	const topTargets = watched.slice(0, 6).map((t) => ({
		id: t.id,
		short: t.short,
		isFocus: Boolean(t.isFocus),
		isHeld: Boolean(t.isHeld),
		atHoldCap: Boolean(t.atHoldCap),
		enemyRacing: Boolean(t.enemyRacing),
		penalty: t.penalty,
		unlocked: Boolean(t.unlocked),
		eligible: Boolean(t.eligibleNow),
		reason: String(t.reason || ''),
		label: t.unlocked
			? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO')
			: ((typeof PmCb.formatCountdown === 'function') ? PmCb.formatCountdown(t.remainingSec) : `${Math.ceil(t.remainingSec)}s`)
	}));

	const cPid = (st.activeBuildTargetId !== undefined && st.activeBuildTargetId !== null)
		? st.activeBuildTargetId
		: ((st.lastCampBuildPid !== undefined && st.lastCampBuildPid !== null) ? st.lastCampBuildPid : null);
	const cProv = (cPid !== null && st.provinces) ? st.provinces[cPid] : null;
	const slotCap = (typeof PmCb.getMaxCampSlots === 'function') ? PmCb.getMaxCampSlots() : (PmCb.CAMP_MAX_SLOTS || 2);
	const campPlan = (cPid !== null && typeof PmCb.computeCampPlanForProvince === 'function')
		? PmCb.computeCampPlanForProvince(cPid)
		: null;

	return {
		cmd,
		tabId: PmCb.TAB_ID || '',
		tabVisible: (typeof document !== 'undefined' && document.visibilityState === 'visible'),
		fightsPersisted: true,
		fightsDayKey: st.statsDayKey || ((typeof PmCb.getTodayDayKey === 'function') ? PmCb.getTodayDayKey() : ''),
		statsRoundKey: st.statsRoundKey || ((typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : ''),
		armed: Boolean(st.armed),
		userArmSeq: Number(st.userArmSeq) || 0,
		pendingCampsCount: Object.keys(st.pendingCampPids || {}).length,
		phase: st.phase || 'IDLE',
		activeMap: st.activeMap || 'main',
		mapId: st.mapId || '',
		gbgStateId: String(st.lastGbgStateId || ''),
		openHammerBoxes: (typeof PmCb.countBlockingHammerBoxes === 'function') ? PmCb.countBlockingHammerBoxes() : 0,
		worldLetter: PmCb.worldInfo?.letter || '',
		worldLabel: PmCb.worldInfo?.label || '',
		worldUrl: `${location.origin}${location.pathname}`,
		attrition: st.attrition,
		activeTrial: st.activeTrial,
		selectedTrial: st.selectedTrial,
		nextDayTrial: (
			typeof st.activeTrial === 'number' &&
			typeof st.selectedTrial === 'number' &&
			st.selectedTrial >= 1 &&
			st.selectedTrial !== st.activeTrial
		) ? st.selectedTrial : null,
		nextDayTrialKnown: (typeof st.activeTrial === 'number' && typeof st.selectedTrial === 'number'),
		maxAttrition: cfg.maxAttrition,
		maxPenalty: cfg.maxPenalty,
		stopMargin: cfg.stopMargin,
		holdStopMargin: Math.max(1, Number(cfg.holdStopMargin) || 5),
		heldSectors: (typeof PmCb.getHeldSectorIds === 'function' && st.mapId)
			? PmCb.getHeldSectorIds(st.mapId).map((hid) => {
				const sm = (typeof PmCb.getSectorMeta === 'function') ? PmCb.getSectorMeta(st.mapId, hid) : null;
				return sm ? sm.short : String(hid);
			})
			: [],
		allyRoundKey: String(cfg.allyRoundKey || ((typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '')),
		allyGuildIds: Array.isArray(cfg.allyGuildIds) ? cfg.allyGuildIds : [],
		allyEditStamp: Number(st.allyEditStamp) || 0,
		cbGuilds: Array.isArray(st.cbGuilds)
			? st.cbGuilds.map((g) => ({
				guildId: g.guildId,
				participantId: g.participantId,
				name: g.name,
				spawnShort: g.spawnShort || '',
				neighborShorts: Array.isArray(g.neighborShorts) ? g.neighborShorts : []
			}))
			: [],
		maxConsecutiveLosses: cfg.maxConsecutiveLosses,
		fightUnmarked: Boolean(cfg.fightUnmarked),
		guardCenterRings: Boolean(cfg.guardCenterRings),
		autoMarkTarget20: Boolean(cfg.autoMarkTarget20),
		autoAnnounceCbChat: Boolean(cfg.autoAnnounceCbChat),
		chatAnnounce: (typeof PmCb.buildCbChatTelemetry === 'function') ? PmCb.buildCbChatTelemetry() : null,
		ignoreLimits: Boolean(cfg.ignoreLimits),
		autoBuildCamps: Boolean(cfg.autoBuildCamps),
		campBuildMode: (typeof PmCb.normalizeCampBuildMode === 'function') ? PmCb.normalizeCampBuildMode(cfg.campBuildMode) : 'classic',
		campMinTreasury: (typeof PmCb.getMinTreasuryThreshold === 'function') ? PmCb.getMinTreasuryThreshold() : 80000,
		hqVpPct: (typeof PmCb.getEffectiveHqVpPct === 'function') ? PmCb.getEffectiveHqVpPct() : 0,
		panelHidden: Boolean(cfg.panelHidden),
		campCutoffActive: Boolean(st.campCutoffActive),
		seasonRemainingTxt,
		sessionFights: st.sessionFights || 0,
		seasonFights: (typeof st.seasonFights === 'number' && Number.isFinite(st.seasonFights)) ? st.seasonFights : null,
		dayStartSeasonFights: (typeof st.dayStartSeasonFights === 'number' && Number.isFinite(st.dayStartSeasonFights)) ? st.dayStartSeasonFights : null,
		manualFightsStamp: Number(st.manualFightsStamp) || 0,
		playerRank: (typeof st.playerRank === 'number' && Number.isFinite(st.playerRank)) ? st.playerRank : null,
		sessionLosses: st.sessionLosses || 0,
		sessionCampsBuilt: st.sessionCampsBuilt || 0,
		statusText: st.statusText || '',
		nextUnlockEpochSec,
		campPid: cProv ? cPid : -1,
		campUsed: cProv ? (Number(cProv.usedBuildingSlots) || 0) : 0,
		campWant: cProv ? Math.min(slotCap, Number(cProv.totalBuildingSlots) || 0) : 0,
		campUsedSrc: cProv ? String(cProv._slotsSrc || 'odhad') : '',
		campShort: cProv ? String(cProv.short || '') : '',
		campPlan,
		targets: topTargets
	};
};

PmCb.applyDispecerPatch = function (patch) {
	if (!patch || typeof patch !== 'object') return;
	if (typeof patch.pcAutoToggle === 'boolean') {
		PmCb.bridgeState.pcAutoToggle = patch.pcAutoToggle;
	}

	const hasNewFhStamp = typeof patch.closeFhStamp === 'number' &&
		Number.isFinite(patch.closeFhStamp) &&
		patch.closeFhStamp > (PmCb._lastCloseFhStamp || 0);
	const hasFhDisarm = typeof patch.suppressFhBoxesSec === 'number' &&
		Number.isFinite(patch.suppressFhBoxesSec) &&
		patch.suppressFhBoxesSec <= 0;
	const hasFhSuppress = typeof patch.suppressFhBoxesSec === 'number' &&
		Number.isFinite(patch.suppressFhBoxesSec) &&
		patch.suppressFhBoxesSec > 0;
	if (hasFhDisarm) {
		if (hasNewFhStamp) {
			PmCb._lastCloseFhStamp = patch.closeFhStamp;
		}
		if (typeof PmCb.disarmHammerBoxSuppression === 'function') {
			PmCb.disarmHammerBoxSuppression();
		}
	} else if (hasNewFhStamp || hasFhSuppress) {
		if (typeof PmCb.armHammerBoxSuppression === 'function') {
			PmCb.armHammerBoxSuppression(hasFhSuppress ? patch.suppressFhBoxesSec : 7, hasNewFhStamp ? patch.closeFhStamp : 0);
		} else if (typeof PmCb.closeBlockingHammerBoxes === 'function') {
			PmCb.closeBlockingHammerBoxes();
		}
	}

	if (typeof patch.resetSeasonRoundKey === 'string' && patch.resetSeasonRoundKey) {
		if (PmCb.state.statsRoundKey !== patch.resetSeasonRoundKey) {
			PmCb.state.statsRoundKey = patch.resetSeasonRoundKey;
			PmCb.state.seasonFights = null;
			PmCb.state.dayStartSeasonFights = null;
			PmCb.state.playerRank = null;
			PmCb.state.statsSeasonEndSec = 0;
			if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
		}
	}

	if (
		patch.syncDayKey === ((typeof PmCb.getTodayDayKey === 'function') ? PmCb.getTodayDayKey() : '') &&
		(typeof patch.syncTodayFights === 'number' || typeof patch.syncTodayCamps === 'number')
	) {
		let statsDirty = false;
		if (
			typeof patch.syncDayStartSeason === 'number' &&
			Number.isFinite(patch.syncDayStartSeason) &&
			patch.syncDayStartSeason >= 0 &&
			PmCb.state.dayStartSeasonFights !== Math.round(patch.syncDayStartSeason)
		) {
			PmCb.state.dayStartSeasonFights = Math.round(patch.syncDayStartSeason);
			statsDirty = true;
		}
		if (typeof patch.syncTodayFights === 'number' && Number.isFinite(patch.syncTodayFights)) {
			const syncedFights = Math.max(0, Math.round(patch.syncTodayFights));
			if (syncedFights > (Number(PmCb.state.sessionFights) || 0)) {
				PmCb.state.sessionFights = syncedFights;
				statsDirty = true;
			}
		}
		if (typeof patch.syncTodayCamps === 'number' && Number.isFinite(patch.syncTodayCamps)) {
			const syncedCamps = Math.max(0, Math.round(patch.syncTodayCamps));
			if (syncedCamps > (Number(PmCb.state.sessionCampsBuilt) || 0)) {
				PmCb.state.sessionCampsBuilt = syncedCamps;
				statsDirty = true;
			}
		}
		if (statsDirty) {
			if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		}
	}

	if (patch.ackSignalTask && typeof patch.ackSignalTask === 'object' && typeof PmCb.applyAckSignalTask === 'function') {
		PmCb.applyAckSignalTask(patch.ackSignalTask);
	}
	if (patch.ackChatTask && typeof patch.ackChatTask === 'object' && typeof PmCb.applyAckChatTask === 'function') {
		PmCb.applyAckChatTask(patch.ackChatTask);
	}
	if (typeof patch.hideFhForChatSec === 'number' && Number.isFinite(patch.hideFhForChatSec) && typeof PmCb.setTempHideFhBoxesForChat === 'function') {
		PmCb.setTempHideFhBoxesForChat(patch.hideFhForChatSec);
	}

	let dirty = false;

	if (typeof patch.skipProvinceId === 'number' && Number.isFinite(patch.skipProvinceId) && patch.skipProvinceId >= 0) {
		const spid = patch.skipProvinceId;
		const skipSec = Math.max(30, Math.min(3600, Number(patch.skipSec) || 600));
		if (!PmCb.state.skipUntil) PmCb.state.skipUntil = {};
		PmCb.state.skipUntil[spid] = Date.now() + skipSec * 1000;
		const sLbl = (PmCb.state.provinces && PmCb.state.provinces[spid] && PmCb.state.provinces[spid].short) || ('ID ' + spid);
		if (PmCb.state.activeTargetId === spid && PmCb.state.armed && typeof PmCb.triggerCloseAndNext === 'function') {
			PmCb.triggerCloseAndNext(`STOPKA_${sLbl}`);
		} else if (typeof PmCb.evaluateAutopilot === 'function') {
			PmCb.evaluateAutopilot();
		}
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	}

	if (typeof patch.maxPenalty === 'number' && Number.isFinite(patch.maxPenalty)) {
		PmCb.settings.maxPenalty = Math.max(0, Math.min(100, Math.round(patch.maxPenalty)));
		dirty = true;
	}
	if (typeof patch.maxAttrition === 'number' && Number.isFinite(patch.maxAttrition)) {
		PmCb.settings.maxAttrition = Math.max(1, Math.min(5000, Math.round(patch.maxAttrition)));
		if (
			PmCb.state.phase === 'STOPPED' &&
			String(PmCb.state.stopReason || '').startsWith('OSLABENI') &&
			(PmCb.state.attrition === null || PmCb.state.attrition < PmCb.settings.maxAttrition)
		) {
			PmCb.state.armed = true;
			PmCb.state.userPaused = false;
			PmCb.state.stopReason = '';
			PmCb.state.phase = 'SCANNING';
		}
		dirty = true;
	}
	if (typeof patch.stopMargin === 'number' && Number.isFinite(patch.stopMargin)) {
		PmCb.settings.stopMargin = Math.max(0, Math.min(100, Math.round(patch.stopMargin)));
		dirty = true;
	}
	if (typeof patch.holdStopMargin === 'number' && Number.isFinite(patch.holdStopMargin)) {
		PmCb.settings.holdStopMargin = Math.max(1, Math.min(100, Math.round(patch.holdStopMargin)));
		dirty = true;
	}
	if (typeof patch.toggleHoldSectorId === 'number' && Number.isInteger(patch.toggleHoldSectorId) && typeof PmCb.toggleHeldSector === 'function') {
		PmCb.toggleHeldSector(patch.toggleHoldSectorId, PmCb.state.mapId);
	}
	if (Array.isArray(patch.allyGuildIds) && typeof PmCb.setAllyGuilds === 'function') {
		PmCb.setAllyGuilds(patch.allyGuildIds, patch.allyRoundKey || '', true);
	}

	if (typeof patch.fightUnmarked === 'boolean' && patch.fightUnmarked !== Boolean(PmCb.settings.fightUnmarked)) {
		if (typeof PmCb.toggleFightUnmarked === 'function') PmCb.toggleFightUnmarked();
		else { PmCb.settings.fightUnmarked = patch.fightUnmarked; dirty = true; }
	}
	if (typeof patch.guardCenterRings === 'boolean' && patch.guardCenterRings !== Boolean(PmCb.settings.guardCenterRings)) {
		if (typeof PmCb.toggleGuardCenterRings === 'function') PmCb.toggleGuardCenterRings(patch.guardCenterRings);
		else { PmCb.settings.guardCenterRings = patch.guardCenterRings; dirty = true; }
	}
	if (typeof patch.autoMarkTarget20 === 'boolean' && patch.autoMarkTarget20 !== Boolean(PmCb.settings.autoMarkTarget20)) {
		if (typeof PmCb.toggleAutoMarkTarget20 === 'function') PmCb.toggleAutoMarkTarget20(patch.autoMarkTarget20, true);
		else { PmCb.settings.autoMarkTarget20 = patch.autoMarkTarget20; dirty = true; }
	}
	if (typeof patch.autoAnnounceCbChat === 'boolean' && patch.autoAnnounceCbChat !== Boolean(PmCb.settings.autoAnnounceCbChat)) {
		if (typeof PmCb.toggleAutoAnnounceCbChat === 'function') PmCb.toggleAutoAnnounceCbChat(patch.autoAnnounceCbChat, true);
		else { PmCb.settings.autoAnnounceCbChat = patch.autoAnnounceCbChat; dirty = true; }
	}
	if (typeof patch.ignoreLimits === 'boolean' && patch.ignoreLimits !== Boolean(PmCb.settings.ignoreLimits)) {
		if (typeof PmCb.toggleIgnoreLimits === 'function') PmCb.toggleIgnoreLimits();
		else { PmCb.settings.ignoreLimits = patch.ignoreLimits; dirty = true; }
	}
	if (typeof patch.autoBuildCamps === 'boolean' && patch.autoBuildCamps !== Boolean(PmCb.settings.autoBuildCamps)) {
		if (typeof PmCb.toggleAutoBuildCamps === 'function') PmCb.toggleAutoBuildCamps();
		else { PmCb.settings.autoBuildCamps = patch.autoBuildCamps; dirty = true; }
	}
	if (typeof patch.campBuildMode === 'string' && patch.campBuildMode.trim()) {
		const nextMode = (typeof PmCb.normalizeCampBuildMode === 'function')
			? PmCb.normalizeCampBuildMode(patch.campBuildMode)
			: 'classic';
		if (nextMode !== PmCb.settings.campBuildMode) {
			if (typeof PmCb.setCampBuildMode === 'function') PmCb.setCampBuildMode(nextMode, false);
			else PmCb.settings.campBuildMode = nextMode;
			dirty = true;
		}
	}
	if (typeof patch.campMinTreasury === 'number' && Number.isFinite(patch.campMinTreasury)) {
		const cleanMin = Math.max(0, Math.min(10000000, Math.round(patch.campMinTreasury)));
		if (cleanMin !== PmCb.settings.campMinTreasury) {
			PmCb.settings.campMinTreasury = cleanMin;
			dirty = true;
		}
	}
	if (typeof patch.panelHidden === 'boolean' && patch.panelHidden !== Boolean(PmCb.settings.panelHidden)) {
		if (typeof PmCb.setPanelHidden === 'function') PmCb.setPanelHidden(patch.panelHidden, true);
		else { PmCb.settings.panelHidden = patch.panelHidden; dirty = true; }
	}
	if (typeof patch.armed === 'boolean' && patch.armed !== Boolean(PmCb.state.armed)) {
		if (typeof PmCb.toggleArmed === 'function') PmCb.toggleArmed(patch.armed, true);
	}

	if (dirty) {
		if (typeof PmCb.saveSettings === 'function') PmCb.saveSettings();
		if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	}
};

PmCb.encodeBase64UrlUtf8 = function (str) {
	const bytes = new TextEncoder().encode(str);
	let bin = '';
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

PmCb.sendTelemetryViaJsonp = function (payload) {
	return new Promise((resolve, reject) => {
		const cbName = '__PmCbBridgeJsonpCb';
		let done = false;
		const script = document.createElement('script');
		const timer = setTimeout(() => {
			if (done) return;
			done = true;
			script.remove();
			reject(new Error('timeout'));
		}, 1200);

		window[cbName] = (res) => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			script.remove();
			resolve(res);
		};

		const b64 = PmCb.encodeBase64UrlUtf8(JSON.stringify(payload));
		script.src = `${PmCb.BRIDGE_BASE_URL}/api/ping?d=${b64}&cb=${cbName}&t=${Date.now()}`;
		script.onerror = () => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			script.remove();
			reject(new Error('jsonp_err'));
		};
		(document.head || document.documentElement).appendChild(script);
	});
};

PmCb.syncLocalDispecer = async function (urgent) {
	const bs = PmCb.bridgeState;
	if (bs.inFlight) {
		if (urgent) bs.pendingUrgent = true;
		return;
	}
	const now = Date.now();
	if (!urgent && bs.failCount >= 5 && (now - bs.lastSyncAt) < 2200) return;

	bs.inFlight = true;
	bs.lastSyncAt = now;
	const payload = PmCb.buildDispecerPayload();
	bs.lastSentCmd = payload.cmd;

	try {
		let data = null;
		if (!bs.useJsonpFallback) {
			const ctrl = new AbortController();
			const tId = setTimeout(() => ctrl.abort(), 1100);
			try {
				const resp = await fetch(`${PmCb.BRIDGE_BASE_URL}/api/telemetry`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(payload),
					mode: 'cors',
					cache: 'no-store',
					signal: ctrl.signal
				});
				data = await resp.json();
			} finally {
				clearTimeout(tId);
			}
		} else {
			data = await PmCb.sendTelemetryViaJsonp(payload);
			if (bs.failCount === 0 && Math.random() < 0.08) bs.useJsonpFallback = false;
		}

		bs.connected = true;
		bs.lastOkAt = Date.now();
		bs.failCount = 0;
		if (typeof PmCb.refreshDocumentTitleForBridge === 'function') {
			PmCb.refreshDocumentTitleForBridge();
		}
		if (data && data.patch) PmCb.applyDispecerPatch(data.patch);
	} catch (_) {
		bs.connected = false;
		bs.failCount += 1;
		if (bs.failCount >= 4 && typeof PmCb.refreshDocumentTitleForBridge === 'function') {
			PmCb.refreshDocumentTitleForBridge();
		}
		if (bs.failCount === 2) {
			bs.useJsonpFallback = !bs.useJsonpFallback;
		}
	} finally {
		bs.inFlight = false;
		if (bs.pendingUrgent && bs.failCount < 3) {
			bs.pendingUrgent = false;
			setTimeout(() => PmCb.syncLocalDispecer(true), 0);
		}
	}
};

PmCb.runBackgroundTick = function () {
	if (typeof document !== 'undefined' && document.visibilityState !== 'hidden') return;
	if (!PmCb._hooksAttached && typeof PmCb.attachProxyHooks === 'function') PmCb.attachProxyHooks();
	if (typeof PmCb.syncFromForgeHammerGlobals === 'function') PmCb.syncFromForgeHammerGlobals();
	if (PmCb.state && typeof PmCb.evaluateAutopilot === 'function') {
		PmCb.evaluateAutopilot();
	}
	const curCmd = PmCb.readCurrentBridgeCmd();
	const urgent = curCmd !== PmCb.bridgeState.lastSentCmd;
	PmCb.syncLocalDispecer(urgent);
};

PmCb.startAntiThrottleWorker = function () {
	if (PmCb._bgWorkerStarted) return;
	PmCb._bgWorkerStarted = true;
	try {
		if (
			typeof Worker === 'function' &&
			typeof Blob === 'function' &&
			typeof URL !== 'undefined' &&
			typeof URL.createObjectURL === 'function'
		) {
			const blob = new Blob(
				['setInterval(function(){postMessage(1);},480);'],
				{ type: 'application/javascript' }
			);
			const wUrl = URL.createObjectURL(blob);
			const worker = new Worker(wUrl);
			worker.onmessage = () => {
				try { PmCb.runBackgroundTick(); } catch (_) {}
			};
			PmCb._bgWorker = worker;
		}
	} catch (_) {}
};

PmCb.bootLocalBridge = function () {
	if (PmCb._bridgeBooted) return;
	PmCb._bridgeBooted = true;
	setInterval(() => {
		const curCmd = PmCb.readCurrentBridgeCmd();
		const urgent = curCmd !== PmCb.bridgeState.lastSentCmd;
		PmCb.syncLocalDispecer(urgent);
	}, 380);
	PmCb.startAntiThrottleWorker();
	if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
		document.addEventListener('visibilitychange', () => {
			if (PmCb.state && typeof PmCb.evaluateAutopilot === 'function') {
				PmCb.evaluateAutopilot();
			}
			PmCb.syncLocalDispecer(true);
		});
	}
	setTimeout(() => PmCb.syncLocalDispecer(true), 300);
};

PmCb.bootLocalBridge();
})();
