// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
