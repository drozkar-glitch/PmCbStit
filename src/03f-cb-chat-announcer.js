// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.collectLockedFocus20Targets = function (nowSec) {
	const st = PmCb.state;
	if (!st || !st.mapId || st.ownParticipantId === null || st.ownParticipantId === undefined) return [];
	const ownId = st.ownParticipantId;
	const earlySec = (PmCb.UNLOCK_EARLY_MS || 0) / 1000;
	const list = [];

	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || prov.isSpawnSpot || typeof prov.ownerId !== 'number' || prov.ownerId === ownId) continue;
		const pid = prov.id;
		if ((st.signals[pid] || '') !== 'focus') continue;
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
	const isManual = cs.manualForceUntil > tNow;
	const autoEnabled = Boolean(PmCb.settings.autoAnnounceCbChat);
	if (!isManual && (!autoEnabled || !st.armed)) return null;
	if (!isManual && cs.cooldownUntil > tNow) return null;

	const busyPhase = (st.phase === 'FIGHT' || st.phase === 'OPEN' || st.phase === 'PREP' || st.phase === 'BUILD' || st.phase === 'SIGNAL');
	if (!isManual && busyPhase) return null;
	if (!isManual && typeof PmCb.getAutoSignalTask === 'function' && PmCb.getAutoSignalTask(tNow) !== null) {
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
				manual: isManual,
				alreadyInThread: true,
				taskId: isManual ? `manual_${cs.manualReqStamp}` : 'already_in_thread',
				text: '',
				count: 0,
				pids: allFocus20.map((it) => it.pid),
				locks: allFocus20.map((it) => it.lockedUntil)
			};
		}
		return null;
	}

	if (!isManual && !cs.isCbThreadOpen) {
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
	const taskId = isManual
		? `manual_${cs.manualReqStamp}`
		: unannounced.map((it) => `${it.pid}:${it.lockedUntil}`).join(',');

	return {
		wantSend: Boolean(text),
		manual: isManual,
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
		manual: Boolean(plan && plan.manual),
		alreadyInThread: Boolean(plan && plan.alreadyInThread),
		taskId: plan ? plan.taskId : '',
		text: plan ? plan.text : '',
		count: plan ? (plan.count || 0) : 0,
		pids: plan ? plan.pids : [],
		locks: plan ? plan.locks : [],
		overviewStamp: Number(cs.overviewStamp) || 0,
		activeCategory: String(cs.activeCategory || ''),
		visibleCount: Number(cs.visibleCount) || 0,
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
	if (!cs || !ack || typeof ack !== 'object') return;
	const status = String(ack.status || '').toLowerCase();
	const nowMs = Date.now();
	cs.manualForceUntil = 0;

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
		if (status === 'sent' && !ack.manual) {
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

PmCb.triggerManualCbChatAnnounce = function (fromBridge) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return false;
	const nowSec = (typeof PmCb.nowSecForAutopilot === 'function') ? PmCb.nowSecForAutopilot() : (Date.now() / 1000);
	const focus20 = PmCb.collectLockedFocus20Targets(nowSec);
	if (focus20.length === 0) {
		PmCb.state.statusText = '📢 Žádný zamčený sousední 20% sektor s terčem 🎯 k vypsání do chatu';
		if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
		return false;
	}
	for (const it of focus20) {
		delete cs.announcedLocks[it.pid];
	}
	cs.cooldownUntil = 0;
	cs.manualReqStamp = Date.now();
	cs.manualForceUntil = cs.manualReqStamp + 25000;
	PmCb.state.statusText = `📢 Otevírám Centrum zpráv (C) → Cechovní bitvy (${focus20.length}× 🎯 20%)...`;
	if (!fromBridge && typeof PmCb.playTone === 'function') PmCb.playTone('calib');
	if (typeof PmCb.renderPanel === 'function') PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	return true;
};
