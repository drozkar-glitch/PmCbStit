// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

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
