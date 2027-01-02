// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
