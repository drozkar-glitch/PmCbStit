// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.normalizeProvince = function (raw, mapId, existing) {
	if (!raw || typeof raw !== 'object') return existing || null;
	const pid = Number(raw.id) || 0;
	const meta = PmCb.getSectorMeta(mapId || PmCb.state.mapId, pid);
	const prev = existing || {};

	const ownerId = ('ownerId' in raw) ? raw.ownerId : prev.ownerId;
	const isFullDto = raw.__class__ === 'GuildBattlegroundProvince';

	let lockedUntil;
	if ('lockedUntil' in raw) {
		lockedUntil = raw.lockedUntil;
	} else if (isFullDto) {
		lockedUntil = undefined;
	} else {
		lockedUntil = prev.lockedUntil;
	}

	let conquestProgress;
	if (Array.isArray(raw.conquestProgress)) {
		conquestProgress = raw.conquestProgress;
	} else if (isFullDto) {
		conquestProgress = [];
	} else {
		conquestProgress = prev.conquestProgress || [];
	}

	let gainAttritionChance;
	if (typeof raw.gainAttritionChance === 'number') {
		gainAttritionChance = raw.gainAttritionChance;
	} else if (ownerId !== undefined && ownerId === PmCb.state.ownParticipantId) {
		gainAttritionChance = 0;
	} else if (!isFullDto && typeof prev.gainAttritionChance === 'number') {
		gainAttritionChance = prev.gainAttritionChance;
	} else {
		gainAttritionChance = 100;
	}

	return {
		id: pid,
		short: meta ? meta.short : (raw.title || ('S' + pid)),
		name: meta ? meta.name : (raw.name || raw.title || ('Sektor ' + pid)),
		ownerId: ownerId,
		lockedUntil: lockedUntil,
		gainAttritionChance: gainAttritionChance,
		conquestProgress: conquestProgress,
		isSpawnSpot: Boolean(raw.isSpawnSpot ?? prev.isSpawnSpot),
		totalBuildingSlots: raw.totalBuildingSlots ?? prev.totalBuildingSlots ?? 0,
		usedBuildingSlots: raw.usedBuildingSlots ?? prev.usedBuildingSlots ?? 0
	};
};

PmCb.ingestBattleground = function (bg) {
	if (!bg || !bg.map) return;
	const mapId = bg.map.id || PmCb.state.mapId;
	PmCb.state.mapId = mapId;
	PmCb.state.activeMap = 'gg';

	const fh = (typeof FH !== 'undefined') ? FH : window.FH;
	let ownPid = bg.currentParticipantId;
	if (ownPid === undefined && Array.isArray(bg.battlegroundParticipants)) {
		const ownEntry = bg.battlegroundParticipants.find((p) => p && p.clan && p.clan.id === fh?.Guild?.ID);
		if (ownEntry) ownPid = ownEntry.participantId;
	}
	if (ownPid !== undefined) {
		PmCb.state.ownParticipantId = ownPid;
	}

	const nextProvs = {};
	const rawProvs = Array.isArray(bg.map.provinces) ? bg.map.provinces : [];
	for (let i = 0; i < rawProvs.length; i++) {
		const rp = rawProvs[i];
		if (!rp) continue;
		const pid = (rp.id !== undefined) ? (Number(rp.id) || 0) : i;
		const withId = (rp.id !== undefined) ? rp : Object.assign({ id: pid }, rp);
		nextProvs[pid] = PmCb.normalizeProvince(withId, mapId, PmCb.state.provinces[pid]);
	}
	PmCb.state.provinces = nextProvs;

	const nextSignals = {};
	if (Array.isArray(bg.battlegroundParticipants)) {
		const ownPart = bg.battlegroundParticipants.find((p) => p && p.participantId === PmCb.state.ownParticipantId);
		if (ownPart && Array.isArray(ownPart.signals)) {
			for (const sig of ownPart.signals) {
				if (!sig) continue;
				const spid = Number(sig.provinceId) || 0;
				if ((sig.signal === 'focus' || sig.signal === 'ignore') && nextProvs[spid]?.ownerId !== PmCb.state.ownParticipantId) {
					nextSignals[spid] = sig.signal;
				}
			}
		}
	}
	for (const rp of rawProvs) {
		if (rp && (rp.signal === 'focus' || rp.signal === 'ignore')) {
			const spid = Number(rp.id) || 0;
			if (nextProvs[spid]?.ownerId !== PmCb.state.ownParticipantId) {
				nextSignals[spid] = rp.signal;
			}
		}
	}
	PmCb.state.signals = nextSignals;

	if (bg.playerParticipant) {
		PmCb.ingestPlayerParticipant(bg.playerParticipant);
	} else if (bg.currentPlayerParticipant) {
		PmCb.ingestPlayerParticipant(bg.currentPlayerParticipant);
	}

	if (PmCb.state.phase !== 'STOPPED' && !PmCb.state.userPaused) {
		PmCb.state.armed = true;
	}
	PmCb.evaluateAutopilot();
	if (typeof PmCb.updatePanelVisibility === 'function') PmCb.updatePanelVisibility();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.ingestPlayerParticipant = function (pp) {
	if (!pp || typeof pp !== 'object') return;
	let changed = false;
	if (typeof pp.activeTrial === 'number' && pp.activeTrial !== PmCb.state.activeTrial) {
		PmCb.state.activeTrial = pp.activeTrial;
		changed = true;
	}
	let level = null;
	if (typeof pp.attrition === 'number') {
		level = pp.attrition;
	} else if (pp.attrition && typeof pp.attrition.level === 'number') {
		level = pp.attrition.level;
	}
	if (level !== null && Number.isFinite(level)) {
		PmCb.state.attrition = level;
		changed = true;
	}
	if (changed) {
		PmCb.evaluateAutopilot();
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
	}
};

PmCb.ingestProvincesArray = function (arr) {
	if (!Array.isArray(arr) || arr.length === 0) return;
	const mapId = PmCb.state.mapId;
	for (const item of arr) {
		if (!item || typeof item !== 'object') continue;
		const pid = Number(item.id) || 0;
		const updated = PmCb.normalizeProvince(item, mapId, PmCb.state.provinces[pid]);
		PmCb.state.provinces[pid] = updated;
		if (updated.ownerId !== undefined && updated.ownerId === PmCb.state.ownParticipantId) {
			delete PmCb.state.signals[pid];
		}
	}
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.ingestSignalUpdate = function (sigData) {
	if (!sigData || typeof sigData !== 'object') return;
	if (sigData.action === 'province_conquered') {
		for (const [k, prov] of Object.entries(PmCb.state.provinces)) {
			if (prov && prov.ownerId === PmCb.state.ownParticipantId) {
				delete PmCb.state.signals[Number(k) || 0];
			}
		}
	} else if ('signal' in sigData || 'provinceId' in sigData) {
		const pid = Number(sigData.provinceId) || 0;
		if (sigData.signal === 'focus' || sigData.signal === 'ignore') {
			PmCb.state.signals[pid] = sigData.signal;
		} else {
			delete PmCb.state.signals[pid];
		}
	}
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.syncFromForgeHammerGlobals = function () {
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		if (fh && fh.ActiveMap) {
			PmCb.state.activeMap = fh.ActiveMap;
		}
		const gf = (typeof GuildFights !== 'undefined') ? GuildFights : window.GuildFights;
		if (gf && gf.MapData && gf.MapData.map && !PmCb.state.mapId) {
			PmCb.ingestBattleground(gf.MapData);
		}
	} catch (_) {}
};

PmCb.attachProxyHooks = function () {
	if (PmCb._hooksAttached) return true;
	const fh = (typeof FH !== 'undefined') ? FH : window.FH;
	if (!fh || !fh.proxy || typeof fh.proxy.addHandler !== 'function') return false;
	PmCb._hooksAttached = true;

	fh.proxy.addCustomHandler('ActiveMapUpdated', () => {
		PmCb.state.activeMap = fh.ActiveMap || 'main';
		if (PmCb.state.activeMap !== 'gg') {
			PmCb.state.phase = 'IDLE';
			PmCb.state.activeTargetId = null;
			PmCb.restoreCleanTitle();
		} else {
			if (!PmCb.state.userPaused && PmCb.state.phase !== 'STOPPED') {
				PmCb.state.armed = true;
			}
			PmCb.evaluateAutopilot();
		}
		if (typeof PmCb.updatePanelVisibility === 'function') PmCb.updatePanelVisibility();
	});

	fh.proxy.addHandler('GuildBattlegroundService', 'all', (data) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData;
		if (mth === 'getBattleground') {
			PmCb.ingestBattleground(rd);
		} else if (mth === 'getPlayerParticipant') {
			PmCb.ingestPlayerParticipant(rd);
		} else if (mth === 'getProvinces' || Array.isArray(rd)) {
			PmCb.ingestProvincesArray(rd);
		} else if (rd && (rd.attrition || typeof rd.activeTrial === 'number')) {
			PmCb.ingestPlayerParticipant(rd);
		}
	});

	fh.proxy.addWsHandler('GuildBattlegroundService', 'all', (data) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData;
		if (mth === 'getProvinces' || (Array.isArray(rd) && rd[0]?.__class__ === 'GuildBattlegroundProvince')) {
			PmCb.ingestProvincesArray(rd);
		} else if (mth === 'getAction' && rd?.action === 'province_conquered') {
			PmCb.ingestSignalUpdate(rd);
		} else if (rd && (rd.attrition || typeof rd.activeTrial === 'number')) {
			PmCb.ingestPlayerParticipant(rd);
		}
	});

	fh.proxy.addWsHandler('GuildBattlegroundSignalsService', 'updateSignal', (data) => {
		if (data && data.responseData) PmCb.ingestSignalUpdate(data.responseData);
	});

	fh.proxy.addHandler('GuildBattlegroundSignalsService', 'all', (data, postData) => {
		if (data && data.responseData && typeof data.responseData === 'object' && 'signal' in data.responseData) {
			PmCb.ingestSignalUpdate(data.responseData);
			return;
		}
		const req = Array.isArray(postData) ? postData[0] : postData;
		if (req && Array.isArray(req.requestData)) {
			const [provId, sig] = req.requestData;
			PmCb.ingestSignalUpdate({ provinceId: provId || 0, signal: sig || '' });
		}
	});

	fh.proxy.addHandler('BattlefieldService', 'all', (data) => {
		if (!data) return;
		const mth = data.requestMethod;
		const rd = data.responseData || {};

		if (mth === 'getArmyPreview') {
			if (PmCb.state.armed && PmCb.state.phase === 'OPEN' && PmCb.state.activeTargetId !== null) {
				const check = PmCb.checkProvinceEligibility(PmCb.state.activeTargetId);
				if (!check.ok) {
					PmCb.triggerCloseAndNext(check.code);
					return;
				}
				if (!PmCb.settings.ignoreLimits && PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition) {
					PmCb.disarmWithStop(`OSLABENI_${PmCb.state.attrition}`);
					return;
				}
				PmCb.state.phase = 'FIGHT';
				PmCb.state.engagedProvinceId = PmCb.state.activeTargetId;
				PmCb.state.fightEnteredAt = Date.now();
				PmCb.state.lastBattleAt = Date.now();
				PmCb.evaluateAutopilot();
				if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
			}
			return;
		}

		if (mth === 'startByBattleType') {
			if ([901, 902].includes(rd.error_code)) {
				if (PmCb.state.armed) PmCb.triggerCloseAndNext('SEKTOR_ZAVREN');
				return;
			}
			if (rd.battleType?.type === 'battleground' || PmCb.state.activeMap === 'gg') {
				PmCb.state.sessionFights += 1;
				PmCb.state.lastBattleAt = Date.now();

				if (rd.isAutoBattle === false || rd.state?.winnerBit === 2) {
					PmCb.state.sessionLosses += 1;
					PmCb.state.consecutiveLosses += 1;
					const maxLoss = Math.max(1, Number(PmCb.settings.maxConsecutiveLosses) || 3);

					if (PmCb.state.armed) {
						if (PmCb.state.consecutiveLosses >= maxLoss) {
							PmCb.disarmWithStop(
								`PROHRA_${PmCb.state.consecutiveLosses}X`,
								`STOP: ${PmCb.state.consecutiveLosses} prohry v řadě — zkontroluj armádu!`
							);
						} else {
							PmCb.triggerRecoverAfterLoss(PmCb.state.consecutiveLosses, maxLoss);
						}
					}
					return;
				}

				PmCb.state.consecutiveLosses = 0;

				if (PmCb.state.armed && rd.battleType && ('provinceId' in rd.battleType)) {
					const foughtPid = Number(rd.battleType.provinceId) || 0;
					if (PmCb.state.activeTargetId !== null && foughtPid !== PmCb.state.activeTargetId) {
						const checkFought = PmCb.checkProvinceEligibility(foughtPid);
						if (!checkFought.ok) {
							PmCb.disarmWithStop(`SPATNY_SEKTOR_${foughtPid}`, `STOP: Otevřel se jiný sektor (ID ${foughtPid}) — uprav kalibraci!`);
							return;
						}
						PmCb.state.activeTargetId = foughtPid;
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
