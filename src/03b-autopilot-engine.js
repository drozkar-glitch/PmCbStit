// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.UNLOCK_EARLY_MS = 220;
PmCb.PREP_LEAD_SEC = 6.5;
PmCb.CLOSE_COOLDOWN_MS = 140;
PmCb.LOSS_COOLDOWN_MS = 650;
PmCb.FIGHT_IDLE_RESET_MS = 9500;
PmCb.FIGHT_PRE_FIRST_BATTLE_MS = 25000;

PmCb.nowSecForAutopilot = function () {
	return (typeof PmCb.getAccurateNowSec === 'function') ? PmCb.getAccurateNowSec() : PmCb.getGameNowSec();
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
	if (PmCb.settings.respectIgnore && sig === 'ignore') {
		return { ok: false, code: 'STOP_ZNACKA', unlocked: false };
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
	if (PmCb.settings.stopMargin > 0 && prog.maxProgress > 0 && prog.progress >= (prog.maxProgress - PmCb.settings.stopMargin)) {
		return { ok: false, code: `REZERVA_${prog.progress}_${prog.maxProgress}`, unlocked: true };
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
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	const ownId = PmCb.state.ownParticipantId;
	const items = [];

	for (const prov of Object.values(PmCb.state.provinces)) {
		if (!prov || prov.isSpawnSpot || (ownId !== null && prov.ownerId === ownId)) continue;
		const sig = PmCb.state.signals[prov.id] || null;
		if (PmCb.settings.respectIgnore && sig === 'ignore') continue;

		const adj = PmCb.isAdjacentToOwn(prov.id);
		const remSec = prov.lockedUntil ? Math.max(0, prov.lockedUntil - now) : 0;
		const unlocked = !prov.lockedUntil || prov.lockedUntil <= (now + earlySec);
		const penOk = PmCb.settings.ignoreLimits || prov.gainAttritionChance <= PmCb.settings.maxPenalty;
		const isManual = PmCb.state.manualProvinceId === prov.id;

		if (sig !== 'focus' && !isManual) {
			if (!PmCb.settings.fightUnmarked || !adj) continue;
			if (!unlocked && !(remSec <= 900 && penOk)) continue;
			if (unlocked && !penOk) continue;
		}

		const check = PmCb.checkProvinceEligibility(prov.id, now, { allowWithoutFocus: isManual || PmCb.settings.fightUnmarked });
		const prog = PmCb.getOwnProgress(prov);
		items.push({
			id: prov.id,
			short: prov.short,
			name: prov.name,
			signal: sig,
			isFocus: sig === 'focus',
			adjacent: adj,
			penalty: prov.gainAttritionChance,
			remainingSec: remSec,
			unlocked: unlocked,
			progress: prog.progress,
			maxProgress: prog.maxProgress,
			eligibleNow: check.ok,
			reason: check.code
		});
	}

	items.sort((a, b) => {
		if (a.eligibleNow !== b.eligibleNow) return a.eligibleNow ? -1 : 1;
		if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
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

PmCb.triggerCloseAndNext = function (reason) {
	const closedPid = PmCb.state.activeTargetId ?? PmCb.state.engagedProvinceId ?? PmCb.state.manualProvinceId;
	if (closedPid !== null && closedPid !== undefined) {
		PmCb.state.lastClosedPid = closedPid;
		PmCb.state.lastClosedAt = Date.now();
	}
	PmCb.state.activeTargetId = null;
	PmCb.state.engagedProvinceId = null;
	PmCb.state.manualProvinceId = null;
	PmCb.state.pendingManualDetect = false;
	PmCb.state.lastAutoActionAt = Date.now();
	PmCb.playTone('next');

	const hasCalib = Boolean(PmCb.getMapCalibration(PmCb.state.mapId));
	const watched = hasCalib ? PmCb.getWatchedTargets() : [];
	const immediateNext = watched.find((t) =>
		t.eligibleNow ||
		(!t.unlocked &&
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
	PmCb.state.nextCooldownUntil = Date.now() + PmCb.CLOSE_COOLDOWN_MS;
	const modeNote = PmCb.settings.fightUnmarked ? 'další terč / otevřený sektor' : 'další terč 🎯';
	PmCb.state.statusText = `Sektor ukončen (${reason}) — zavírám okna a hledám ${modeNote}`;
	PmCb.setTitleCommand(`NEXT:${reason}`);
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel();
};

PmCb.triggerRecoverAfterLoss = function (curLoss, maxLoss) {
	const keepManual = PmCb.state.manualProvinceId;
	PmCb.state.phase = 'CLOSING';
	PmCb.state.activeTargetId = null;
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

PmCb.toggleArmed = function (forceState) {
	const next = (typeof forceState === 'boolean') ? forceState : !PmCb.state.armed;
	PmCb.state.calibWizard.active = false;
	PmCb.state.testOverride = null;

	if (!next) {
		PmCb.state.armed = false;
		PmCb.state.userPaused = true;
		PmCb.state.phase = 'IDLE';
		PmCb.state.activeTargetId = null;
		PmCb.state.engagedProvinceId = null;
		PmCb.state.manualProvinceId = null;
		PmCb.state.pendingManualDetect = false;
		PmCb.state.statusText = 'Hlídač pozastaven (AHK F9 nebude klikat)';
		PmCb.setTitleCommand('IDLE');
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		return;
	}

	PmCb.state.armed = true;
	PmCb.state.userPaused = false;
	PmCb.state.stopReason = '';
	PmCb.state.consecutiveLosses = 0;
	PmCb.state.misclickCount = 0;

	const recentPreview = PmCb.state.lastPreviewProvinceId !== null && (Date.now() - PmCb.state.lastPreviewAt) < 25000;
	if (recentPreview) {
		const pid = PmCb.state.lastPreviewProvinceId;
		const chk = PmCb.checkProvinceEligibility(pid, null, { allowWithoutFocus: true });
		if (chk.ok) {
			PmCb.state.manualProvinceId = pid;
			PmCb.state.activeTargetId = pid;
			PmCb.state.engagedProvinceId = pid;
			PmCb.state.phase = 'FIGHT';
			PmCb.state.fightEnteredAt = Date.now();
			PmCb.state.lastBattleAt = 0;
			PmCb.evaluateAutopilot();
			if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
			return;
		}
	}

	PmCb.state.phase = 'SCANNING';
	PmCb.evaluateAutopilot();
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
};

PmCb.evaluateAutopilot = function () {
	if (PmCb.state.calibWizard.active) return;

	if (PmCb.state.testOverride) {
		if (Date.now() < PmCb.state.testOverride.expiresAt) {
			PmCb.setTitleCommand(PmCb.state.testOverride.cmd);
			return;
		}
		PmCb.state.testOverride = null;
	}

	if (!PmCb.state.armed) {
		if (PmCb.state.phase !== 'STOPPED') {
			PmCb.setTitleCommand('IDLE');
		}
		return;
	}

	if (PmCb.state.activeMap !== 'gg' || !PmCb.state.mapId) {
		PmCb.state.statusText = 'Čekám na otevření mapy Cechovních bitev...';
		PmCb.setTitleCommand('WAIT:MIMO_CB');
		return;
	}

	if (!PmCb.settings.ignoreLimits) {
		if (PmCb.state.attrition === null) {
			PmCb.state.statusText = 'Čekám na oslabení ze serveru (nebo klikni na odznak Oslabení)';
			PmCb.setTitleCommand('WAIT:OSLABENI_NEZNAME');
			return;
		}
		if (PmCb.state.attrition >= PmCb.settings.maxAttrition) {
			PmCb.disarmWithStop(
				`OSLABENI_${PmCb.state.attrition}`,
				`STOP: Oslabení ${PmCb.state.attrition} dosáhlo limitu ${PmCb.settings.maxAttrition}`
			);
			return;
		}
	}

	const nowMs = Date.now();
	const nowSec = PmCb.nowSecForAutopilot();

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
			if (curSig !== 'focus') {
				const openFocus = targets.find((t) => t.eligibleNow && t.isFocus && t.id !== curId);
				if (openFocus && Boolean(PmCb.getMapCalibration(PmCb.state.mapId))) {
					PmCb.triggerCloseAndNext(`TERC_${openFocus.short}`);
					return;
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
				const progTxt = pr.maxProgress > 0 ? ` (${pr.progress}/${pr.maxProgress})` : '';
				const attLabel = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
				const icon = (curSig === 'focus') ? '🎯' : '⚔️';
				const unlTag = PmCb.settings.ignoreLimits ? ' ♾️' : '';
				PmCb.state.statusText = `${icon} Bojuji${unlTag}: ${p.short}${progTxt} • postih ${p.gainAttritionChance}% • osl. ${attLabel}`;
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

	if (readyTarget) {
		const pos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, readyTarget.id);
		if (!pos.ok) {
			PmCb.state.statusText = 'Chyba výpočtu souřadnic sektoru — překalibruj mapu';
			PmCb.setTitleCommand('WAIT:CHYBA_POZICE');
			return;
		}
		const wasPrepped = (PmCb.state.phase === 'PREP' && PmCb.state.activeTargetId === readyTarget.id);
		const isNewTarget = !wasPrepped && (PmCb.state.activeTargetId !== readyTarget.id || PmCb.state.phase !== 'OPEN');
		if (PmCb.state.phase !== 'OPEN' || PmCb.state.activeTargetId !== readyTarget.id) {
			PmCb.state.openStartedAt = nowMs;
		}
		PmCb.state.activeTargetId = readyTarget.id;
		PmCb.state.phase = 'OPEN';
		PmCb.state.lastAutoActionAt = nowMs;
		PmCb.state.currentCameraStop = pos.stopCode;
		const icon = readyTarget.isFocus ? '🎯' : '⚔️';
		const modeTag = PmCb.settings.ignoreLimits ? '♾️ ' : '';
		PmCb.state.statusText = `${icon} ${modeTag}Otevírám ${readyTarget.short} (${readyTarget.penalty}%, doraz ${pos.stopCode})`;
		if (isNewTarget) PmCb.playTone('start');
		PmCb.setTitleCommand(`OPEN:${readyTarget.id}:${pos.stopCode}:${pos.screenX}:${pos.screenY}`);
		return;
	}

	const prepCandidate = targets.find((t) =>
		!t.unlocked &&
		t.adjacent &&
		(t.isFocus || PmCb.settings.fightUnmarked) &&
		(PmCb.settings.ignoreLimits || t.penalty <= PmCb.settings.maxPenalty) &&
		t.remainingSec > 0 &&
		t.remainingSec <= PmCb.PREP_LEAD_SEC
	);

	if (prepCandidate) {
		const prepPos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, prepCandidate.id);
		if (prepPos.ok) {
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

	PmCb.state.phase = 'SCANNING';
	PmCb.state.activeTargetId = null;

	const nextLocked = targets.find((t) => !t.unlocked && t.adjacent && (t.isFocus || PmCb.settings.fightUnmarked));
	if (nextLocked) {
		const penNote = (PmCb.settings.ignoreLimits || nextLocked.penalty <= PmCb.settings.maxPenalty)
			? `${nextLocked.penalty}% OK`
			: `postih ${nextLocked.penalty}%`;
		const tagIcon = nextLocked.isFocus ? '🎯 ' : '';
		PmCb.state.statusText = `⏳ Čekám na ${tagIcon}${nextLocked.short}: ${PmCb.formatCountdown(nextLocked.remainingSec)} (${penNote})`;
		PmCb.setTitleCommand(`WAIT:${nextLocked.short}_${Math.ceil(nextLocked.remainingSec)}s`);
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

	PmCb.state.statusText = PmCb.settings.fightUnmarked
		? (PmCb.settings.ignoreLimits
			? '🔍 Hlídám mapu (♾️ vše otevřené) — čekám na sousední sektor'
			: `🔍 Hlídám mapu — žádný otevřený sektor do ${PmCb.settings.maxPenalty}%`)
		: (PmCb.settings.ignoreLimits
			? '🔍 Hlídám terče 🎯 (♾️ bez limitů) — nebo otevři Útok ručně'
			: `🔍 Hlídám terče 🎯 do ${PmCb.settings.maxPenalty}% — nebo otevři Útok ručně`);
	PmCb.setTitleCommand('WAIT:ZADNY_TERC');
};
