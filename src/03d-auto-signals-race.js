// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.AUTO_MARK_KEY = 'PmCbStit.AutoMark20.v2';
PmCb.ENEMY_RACE_KEEP_MS = 25000;
PmCb.ENEMY_RACE_ACTIVE_MS = 18000;
PmCb.ENEMY_RACE_STRONG_MS = 15000;
PmCb.ENEMY_RACE_STRONG_MIN_HITS = 2;
PmCb.SIGNAL_TASK_WINDOW_MS = 7500;
PmCb.MAX_AUTO_MARK_AHEAD = 4;

PmCb.ensureAutoMarkContainers = function () {
	const st = PmCb.state;
	if (!st) return null;
	if (!st.autoMarked20Pids || typeof st.autoMarked20Pids !== 'object') st.autoMarked20Pids = {};
	if (!st.autoHoldStopPids || typeof st.autoHoldStopPids !== 'object') st.autoHoldStopPids = {};
	if (!st.knownAdj20Pids || typeof st.knownAdj20Pids !== 'object') st.knownAdj20Pids = {};
	if (!st.officerBlockedMarkPids || typeof st.officerBlockedMarkPids !== 'object') st.officerBlockedMarkPids = {};
	if (!st.officerBlockedHoldStopPids || typeof st.officerBlockedHoldStopPids !== 'object') st.officerBlockedHoldStopPids = {};
	if (!st.markCooldownUntil || typeof st.markCooldownUntil !== 'object') st.markCooldownUntil = {};
	if (!st.recentSelfUnmarkAt || typeof st.recentSelfUnmarkAt !== 'object') st.recentSelfUnmarkAt = {};
	if (!st.recentSelfStopChangeAt || typeof st.recentSelfStopChangeAt !== 'object') st.recentSelfStopChangeAt = {};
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
			st.knownAdj20Pids = {};
			st.officerBlockedMarkPids = {};
			st.officerBlockedHoldStopPids = {};
			return;
		}
		st.autoMarkRoundKey = parsed.roundKey || curRk;
		st.autoMarked20Pids = PmCb.sanitizePidOwnerMap(parsed.autoMarked20Pids);
		st.autoHoldStopPids = PmCb.sanitizePidOwnerMap(parsed.autoHoldStopPids);
		st.knownAdj20Pids = PmCb.sanitizePidOwnerMap(parsed.knownAdj20Pids);
		st.officerBlockedMarkPids = PmCb.sanitizePidOwnerMap(parsed.officerBlockedMarkPids);
		st.officerBlockedHoldStopPids = PmCb.sanitizePidOwnerMap(parsed.officerBlockedHoldStopPids);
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
		st.knownAdj20Pids = {};
		st.officerBlockedMarkPids = {};
		st.officerBlockedHoldStopPids = {};
	}
	st.autoMarkRoundKey = curRk;
	try {
		localStorage.setItem(PmCb.AUTO_MARK_KEY, JSON.stringify({
			roundKey: curRk,
			autoMarked20Pids: st.autoMarked20Pids,
			autoHoldStopPids: st.autoHoldStopPids,
			knownAdj20Pids: st.knownAdj20Pids,
			officerBlockedMarkPids: st.officerBlockedMarkPids,
			officerBlockedHoldStopPids: st.officerBlockedHoldStopPids
		}));
	} catch (_) {}
};

PmCb.clearAutoMarkRoundState = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st) return;
	st.autoMarked20Pids = {};
	st.autoHoldStopPids = {};
	st.knownAdj20Pids = {};
	st.officerBlockedMarkPids = {};
	st.officerBlockedHoldStopPids = {};
	st.markCooldownUntil = {};
	st.recentSelfUnmarkAt = {};
	st.recentSelfStopChangeAt = {};
	st.activeSignalTask = null;
	PmCb.saveAutoMarkState();
};

PmCb.isOwnAutoHoldStop = function (provId) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return false;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return false;
	const prov = st.provinces && st.provinces[pid];
	if (!prov || typeof prov.ownerId !== 'number') return false;
	return st.signals[pid] === 'ignore' && st.autoHoldStopPids[pid] === prov.ownerId;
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
	if (pid in st.knownAdj20Pids) { delete st.knownAdj20Pids[pid]; dirty = true; }
	if (pid in st.officerBlockedMarkPids) { delete st.officerBlockedMarkPids[pid]; dirty = true; }
	if (pid in st.officerBlockedHoldStopPids) { delete st.officerBlockedHoldStopPids[pid]; dirty = true; }
	delete st.markCooldownUntil[pid];
	delete st.recentSelfUnmarkAt[pid];
	delete st.recentSelfStopChangeAt[pid];
	if (st.activeSignalTask && st.activeSignalTask.pid === pid) {
		st.activeSignalTask = null;
	}
	if (dirty) PmCb.saveAutoMarkState();
};

PmCb.onNetworkSignalChanged = function (provId, prevSig, nextSig) {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || provId === null || provId === undefined) return;
	const pid = Number(provId);
	if (!Number.isFinite(pid) || pid < 0) return;
	const prov = st.provinces && st.provinces[pid];
	const ownerId = (prov && typeof prov.ownerId === 'number') ? prov.ownerId : -1;
	const nowMs = Date.now();
	const selfStopTs = Number(st.recentSelfStopChangeAt[pid]) || 0;
	let dirty = false;

	if (nextSig === 'ignore') {
		const isSelfHoldStop = (
			(ownerId >= 0 && st.autoHoldStopPids[pid] === ownerId) ||
			(selfStopTs > 0 && (nowMs - selfStopTs) <= 9500) ||
			Boolean(st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'HOLD_STOP')
		);
		if (pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
		if (isSelfHoldStop) {
			if (ownerId >= 0 && st.autoHoldStopPids[pid] !== ownerId) {
				st.autoHoldStopPids[pid] = ownerId;
				dirty = true;
			}
			if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'HOLD_STOP') {
				st.activeSignalTask = null;
			}
		} else {
			const hadOwnAutoMark = (ownerId >= 0 && st.autoMarked20Pids[pid] === ownerId);
			if (pid in st.autoMarked20Pids) { delete st.autoMarked20Pids[pid]; dirty = true; }
			if (pid in st.autoHoldStopPids) { delete st.autoHoldStopPids[pid]; dirty = true; }
			if (hadOwnAutoMark && PmCb.settings && PmCb.settings.autoMarkTarget20 && st.officerBlockedMarkPids[pid] !== ownerId) {
				st.officerBlockedMarkPids[pid] = ownerId;
				dirty = true;
			}
			if (st.activeSignalTask && st.activeSignalTask.pid === pid) {
				st.activeSignalTask = null;
			}
		}
	} else if (!nextSig && prevSig === 'ignore') {
		const isSelfUnstop = (
			(selfStopTs > 0 && (nowMs - selfStopTs) <= 9500) ||
			Boolean(st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNSTOP')
		);
		if (!isSelfUnstop && ownerId >= 0 && st.autoHoldStopPids[pid] === ownerId) {
			delete st.autoHoldStopPids[pid];
			if (PmCb.settings && PmCb.settings.guardCenterRings) {
				st.officerBlockedHoldStopPids[pid] = ownerId;
			}
			dirty = true;
		} else if (pid in st.autoHoldStopPids) {
			delete st.autoHoldStopPids[pid];
			dirty = true;
		}
		if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNSTOP') {
			st.activeSignalTask = null;
		}
	} else if (!nextSig && prevSig === 'focus') {
		const selfUnmarkTs = Number(st.recentSelfUnmarkAt[pid]) || 0;
		const isSelfUnmark = (
			(selfUnmarkTs > 0 && (nowMs - selfUnmarkTs) <= 9500) ||
			Boolean(st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNMARK')
		);
		if (!isSelfUnmark && ownerId >= 0 && st.autoMarked20Pids[pid] === ownerId) {
			delete st.autoMarked20Pids[pid];
			if (PmCb.settings && PmCb.settings.autoMarkTarget20) {
				st.officerBlockedMarkPids[pid] = ownerId;
			}
			dirty = true;
		} else if (pid in st.autoMarked20Pids) {
			delete st.autoMarked20Pids[pid];
			dirty = true;
		}
		if (st.activeSignalTask && st.activeSignalTask.pid === pid && st.activeSignalTask.mode === 'UNMARK') {
			st.activeSignalTask = null;
		}
	} else if (nextSig === 'focus') {
		if (ownerId >= 0 && st.autoHoldStopPids[pid] === ownerId) {
			delete st.autoHoldStopPids[pid];
			if (PmCb.settings && PmCb.settings.guardCenterRings) {
				st.officerBlockedHoldStopPids[pid] = ownerId;
			}
			dirty = true;
		}
		if (
			st.activeSignalTask &&
			st.activeSignalTask.pid === pid &&
			st.activeSignalTask.mode === 'MARK'
		) {
			if (ownerId >= 0) {
				st.autoMarked20Pids[pid] = ownerId;
				dirty = true;
			}
			st.activeSignalTask = null;
		}
	}

	if (dirty) PmCb.saveAutoMarkState();
};

PmCb.reconcileSignalsSnapshot = function (prevMap, nextMap) {
	const prev = (prevMap && typeof prevMap === 'object') ? prevMap : {};
	const next = (nextMap && typeof nextMap === 'object') ? nextMap : {};
	const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)]);
	for (const rawKey of allKeys) {
		const pid = Number(rawKey);
		if (!Number.isFinite(pid) || pid < 0) continue;
		const pSig = prev[pid] || '';
		const nSig = next[pid] || '';
		if (pSig !== nSig) {
			PmCb.onNetworkSignalChanged(pid, pSig, nSig);
		}
	}
};

PmCb.refreshKnownAdj20Sectors = function () {
	const st = PmCb.ensureAutoMarkContainers();
	if (!st || !st.mapId || st.ownParticipantId === null || st.ownParticipantId === undefined) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	if (curRk && st.autoMarkRoundKey && st.autoMarkRoundKey !== curRk) {
		PmCb.clearAutoMarkRoundState();
	}
	const ownId = st.ownParticipantId;
	let dirty = false;
	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		if (st.autoMarked20Pids[pid] !== undefined && st.autoMarked20Pids[pid] !== prov.ownerId) {
			delete st.autoMarked20Pids[pid];
			dirty = true;
		}
		if (st.autoHoldStopPids[pid] !== undefined && st.autoHoldStopPids[pid] !== prov.ownerId) {
			delete st.autoHoldStopPids[pid];
			dirty = true;
		}
		if (st.knownAdj20Pids[pid] !== undefined && st.knownAdj20Pids[pid] !== prov.ownerId) {
			delete st.knownAdj20Pids[pid];
			dirty = true;
		}
		if (st.officerBlockedMarkPids[pid] !== undefined && st.officerBlockedMarkPids[pid] !== prov.ownerId) {
			delete st.officerBlockedMarkPids[pid];
			dirty = true;
		}
		if (st.officerBlockedHoldStopPids[pid] !== undefined && st.officerBlockedHoldStopPids[pid] !== prov.ownerId) {
			delete st.officerBlockedHoldStopPids[pid];
			dirty = true;
		}
		if (
			typeof prov.gainAttritionChance === 'number' &&
			prov.gainAttritionChance <= 20 &&
			typeof PmCb.isAdjacentToOwn === 'function' &&
			PmCb.isAdjacentToOwn(pid)
		) {
			if (st.knownAdj20Pids[pid] !== prov.ownerId) {
				st.knownAdj20Pids[pid] = prov.ownerId;
				dirty = true;
			}
		}
	}
	if (dirty) PmCb.saveAutoMarkState();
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
	PmCb.refreshKnownAdj20Sectors();

	if (st.activeSignalTask && (tNow - (st.activeSignalTask.startedAt || 0)) >= (PmCb.SIGNAL_TASK_WINDOW_MS || 7500)) {
		st.markCooldownUntil[st.activeSignalTask.pid] = tNow + 7000;
		st.activeSignalTask = null;
	}

	const unstopCands = [];
	const holdStopCands = [];
	const unmarkCands = [];
	const markCands = [];
	let holdMapDirty = false;

	const maxAhead = Math.max(1, Number(PmCb.MAX_AUTO_MARK_AHEAD) || 4);
	const aheadWindowPool = [];
	if (wantAutoMark20) {
		for (const prov of Object.values(st.provinces || {})) {
			if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
			const pid = prov.id;
			const sig = st.signals[pid] || '';
			if (sig === 'ignore') continue;
			if (!PmCb.isAdjacentToOwn(pid)) continue;

			const pen = (typeof prov.gainAttritionChance === 'number') ? prov.gainAttritionChance : 100;
			const hm = (typeof PmCb.getEffectiveStopMargin === 'function')
				? PmCb.getEffectiveStopMargin(pid, mapId)
				: { isAllyHeld: false, isManualHeld: false, isCenterHeld: false, effMargin: 0 };
			const prog = (typeof PmCb.getOwnProgress === 'function') ? PmCb.getOwnProgress(prov) : { progress: 0, maxProgress: 0 };
			const atHoldCap = Boolean(hm.effMargin > 0 && prog.maxProgress > 0 && prog.progress >= Math.max(0, prog.maxProgress - hm.effMargin));
			if (hm.isAllyHeld || hm.isManualHeld || atHoldCap) continue;

			const unlocked = !prov.lockedUntil || prov.lockedUntil <= (nowSec + earlySec);
			const remSec = prov.lockedUntil ? Math.max(0, prov.lockedUntil - nowSec) : 0;
			const progRatio = prog.maxProgress > 0 ? (prog.progress / prog.maxProgress) : 0;

			if (sig === 'focus') {
				const tracked20 = (st.autoMarked20Pids[pid] === prov.ownerId) || (st.knownAdj20Pids[pid] === prov.ownerId);
				if (tracked20 && pen > 20) continue;
				aheadWindowPool.push({ pid, unlocked, remainingSec: remSec, progRatio, hasFocus: true });
			} else if (!sig) {
				if (pen > 20) continue;
				if (st.officerBlockedMarkPids[pid] === prov.ownerId) continue;
				const skipTs = st.skipUntil ? (Number(st.skipUntil[pid]) || 0) : 0;
				if (skipTs > tNow) continue;
				const posChk = PmCb.resolveSectorScreenTarget(mapId, pid);
				if (!posChk || !posChk.ok || !posChk.safe) continue;
				aheadWindowPool.push({ pid, unlocked, remainingSec: remSec, progRatio, hasFocus: false });
			}
		}
		aheadWindowPool.sort((a, b) => {
			if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
			if (!a.unlocked && !b.unlocked && a.remainingSec !== b.remainingSec) return a.remainingSec - b.remainingSec;
			if (a.unlocked && b.unlocked && a.progRatio !== b.progRatio) return b.progRatio - a.progRatio;
			if (a.hasFocus !== b.hasFocus) return a.hasFocus ? -1 : 1;
			return a.pid - b.pid;
		});
	}
	const allowedAheadSet = {};
	for (let i = 0; i < Math.min(maxAhead, aheadWindowPool.length); i++) {
		allowedAheadSet[aheadWindowPool[i].pid] = true;
	}

	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		const coolUntil = Number(st.markCooldownUntil[pid]) || 0;
		if (coolUntil > tNow) continue;

		const sig = st.signals[pid] || '';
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
					unstopCands.push({
						mode: 'UNSTOP',
						pid,
						short: prov.short,
						penalty: pen,
						unlocked,
						remainingSec: remSec,
						canCloseNow: Boolean(adj && unlocked),
						why,
						pos
					});
				}
			}
			continue;
		}

		if (sig === 'ignore') continue;

		if (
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
				holdStopCands.push({
					mode: 'HOLD_STOP',
					pid,
					short: prov.short,
					penalty: pen,
					unlocked: true,
					remainingSec: 0,
					why: `${prog.progress}/${prog.maxProgress} — držím Střed 1–2`,
					pos
				});
			}
			continue;
		}

		if (!wantAutoMark20) continue;

		if (sig === 'focus') {
			const isAutoMarkedHere = (st.autoMarked20Pids[pid] === prov.ownerId);
			const tracked20 = isAutoMarkedHere || (st.knownAdj20Pids[pid] === prov.ownerId);
			const lostAccess = !adj;
			const penaltyRose = tracked20 && pen > 20;
			const protectedHold = isAutoMarkedHere && (hm.isAllyHeld || hm.isManualHeld);
			const exceededAheadLimit = isAutoMarkedHere && !allowedAheadSet[pid];
			if (lostAccess || penaltyRose || protectedHold || exceededAheadLimit) {
				const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
				if (pos && pos.ok && pos.safe) {
					const why = lostAccess
						? 'ztracen přístup'
						: (penaltyRose
							? `postih stoupl na ${pen}%`
							: (protectedHold ? 'chráněný sektor' : `nad limit ${maxAhead} nejdřívějších`));
					unmarkCands.push({
						mode: 'UNMARK',
						pid,
						short: prov.short,
						penalty: pen,
						unlocked,
						remainingSec: remSec,
						isExcessOnly: Boolean(exceededAheadLimit && !lostAccess && !penaltyRose && !protectedHold),
						why,
						pos
					});
				}
			}
			continue;
		}

		if (!sig) {
			if (!allowedAheadSet[pid]) continue;
			if (!adj || pen > 20) continue;
			if (st.officerBlockedMarkPids[pid] === prov.ownerId) continue;
			const skipTs = st.skipUntil ? (Number(st.skipUntil[pid]) || 0) : 0;
			if (skipTs > tNow) continue;
			if (hm.isAllyHeld || hm.isManualHeld || atHoldCap) continue;

			const pos = PmCb.resolveSectorScreenTarget(mapId, pid);
			if (!pos || !pos.ok || !pos.safe) continue;

			markCands.push({
				mode: 'MARK',
				pid,
				short: prov.short,
				penalty: pen,
				unlocked,
				remainingSec: remSec,
				why: '20% postih',
				pos
			});
		}
	}

	if (holdMapDirty) PmCb.saveAutoMarkState();

	if (unstopCands.length > 0) {
		unstopCands.sort((a, b) => {
			if (a.canCloseNow !== b.canCloseNow) return a.canCloseNow ? -1 : 1;
			return a.pid - b.pid;
		});
		return unstopCands[0];
	}

	if (holdStopCands.length > 0) {
		holdStopCands.sort((a, b) => a.pid - b.pid);
		return holdStopCands[0];
	}

	if (unmarkCands.length > 0) {
		unmarkCands.sort((a, b) => {
			if (a.isExcessOnly !== b.isExcessOnly) return a.isExcessOnly ? 1 : -1;
			if (a.isExcessOnly && b.isExcessOnly && a.remainingSec !== b.remainingSec) return b.remainingSec - a.remainingSec;
			if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
			return a.pid - b.pid;
		});
		return unmarkCands[0];
	}

	if (markCands.length > 0) {
		markCands.sort((a, b) => {
			if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
			if (!a.unlocked && !b.unlocked && a.remainingSec !== b.remainingSec) return a.remainingSec - b.remainingSec;
			return a.pid - b.pid;
		});
		return markCands[0];
	}

	st.activeSignalTask = null;
	return null;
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
		st.signals[pid] = 'ignore';
		delete st.autoMarked20Pids[pid];
		if (ownerId >= 0) st.officerBlockedMarkPids[pid] = ownerId;
		st.markCooldownUntil[pid] = nowMs + 30000;
		if (!st.skipUntil) st.skipUntil = {};
		st.skipUntil[pid] = Math.max(Number(st.skipUntil[pid]) || 0, nowMs + 600000);
		PmCb.saveAutoMarkState();
	} else if (mode === 'MARK' && (status === 'clicked' || status === 'already_set')) {
		st.signals[pid] = 'focus';
		if (status === 'clicked' && ownerId >= 0) {
			st.autoMarked20Pids[pid] = ownerId;
		}
		if (ownerId >= 0) st.knownAdj20Pids[pid] = ownerId;
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else if (mode === 'UNMARK' && (status === 'clicked' || status === 'already_cleared')) {
		st.recentSelfUnmarkAt[pid] = nowMs;
		delete st.signals[pid];
		delete st.autoMarked20Pids[pid];
		delete st.knownAdj20Pids[pid];
		st.markCooldownUntil[pid] = nowMs + 6500;
		PmCb.saveAutoMarkState();
	} else {
		st.markCooldownUntil[pid] = nowMs + 9000;
	}

	if (typeof PmCb.evaluateAutopilot === 'function') PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.toggleAutoMarkTarget20 = function (forceVal, fromBridge) {
	PmCb.settings.autoMarkTarget20 = (typeof forceVal === 'boolean')
		? forceVal
		: !Boolean(PmCb.settings.autoMarkTarget20);
	const st = PmCb.ensureAutoMarkContainers();
	if (st) {
		st.markCooldownUntil = {};
		st.officerBlockedMarkPids = {};
		if (PmCb.settings.autoMarkTarget20) {
			st.noOfficerRights = false;
		} else {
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
