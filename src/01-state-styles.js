// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
