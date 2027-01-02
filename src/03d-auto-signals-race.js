// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
