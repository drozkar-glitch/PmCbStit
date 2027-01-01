// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
	if (
		typeof patch.forceChatAnnounceStamp === 'number' &&
		Number.isFinite(patch.forceChatAnnounceStamp) &&
		patch.forceChatAnnounceStamp > (PmCb._lastForceChatStamp || 0)
	) {
		PmCb._lastForceChatStamp = patch.forceChatAnnounceStamp;
		if (typeof PmCb.triggerManualCbChatAnnounce === 'function') {
			PmCb.triggerManualCbChatAnnounce(true);
		}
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
