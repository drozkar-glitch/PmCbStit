// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.suppressHammerBoxesUntilMs = Number(PmCb.suppressHammerBoxesUntilMs) || 0;
PmCb._lastCloseFhStamp = Number(PmCb._lastCloseFhStamp) || 0;
PmCb._hammerBoxGuardTimer = PmCb._hammerBoxGuardTimer || null;

PmCb.isHammerBoxSuppressionActive = function () {
	if (PmCb.state && PmCb.state.activeMap === 'gg') {
		PmCb.suppressHammerBoxesUntilMs = 0;
		return false;
	}
	return Date.now() < (Number(PmCb.suppressHammerBoxesUntilMs) || 0);
};

PmCb.disarmHammerBoxSuppression = function () {
	PmCb.suppressHammerBoxesUntilMs = 0;
	if (PmCb._hammerBoxGuardTimer) {
		clearInterval(PmCb._hammerBoxGuardTimer);
		PmCb._hammerBoxGuardTimer = null;
	}
};

PmCb.cancelHammerGbgRankingTimer = function () {
	try {
		if (typeof GuildFights !== 'undefined' && GuildFights && GuildFights.GlobalRankingTimeout) {
			clearTimeout(GuildFights.GlobalRankingTimeout);
			GuildFights.GlobalRankingTimeout = null;
		}
	} catch (_) {}
};

PmCb.countBlockingHammerBoxes = function () {
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
	let count = 0;
	const nodes = document.querySelectorAll('.window-box:not(.popped-out), .helper-blocker, #GBGSeasonOverflow');
	for (const el of nodes) {
		if (!el) continue;
		const id = String(el.id || '');
		if (id === 'TooltipContainer' || id === 'pm-cb-panel') continue;
		const style = (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function')
			? window.getComputedStyle(el)
			: null;
		if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
		count += 1;
	}
	return count;
};

PmCb.closeBlockingHammerBoxes = function () {
	PmCb.cancelHammerGbgRankingTimer();
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
	let closed = 0;
	const boxes = document.querySelectorAll('.window-box:not(.popped-out)');
	for (const el of boxes) {
		if (!el) continue;
		const id = String(el.id || '');
		if (id === 'TooltipContainer' || id === 'pm-cb-panel') continue;
		try {
			if (id && globalThis.FH?.HTML && typeof globalThis.FH.HTML.CloseOpenBox === 'function') {
				globalThis.FH.HTML.CloseOpenBox(id);
			}
		} catch (_) {}
		if (el.isConnected && typeof el.remove === 'function') {
			el.remove();
		}
		closed += 1;
	}

	const extras = document.querySelectorAll('.helper-blocker, #GBGSeasonOverflow, .jq-toast-wrap');
	for (const ex of extras) {
		if (ex && typeof ex.remove === 'function') {
			ex.remove();
			closed += 1;
		}
	}
	return closed;
};

PmCb.armHammerBoxSuppression = function (durationSec, stamp) {
	const numStamp = Number(stamp) || 0;
	if (numStamp > (PmCb._lastCloseFhStamp || 0)) {
		PmCb._lastCloseFhStamp = numStamp;
	}
	const rawSec = Number(durationSec);
	if (Number.isFinite(rawSec) && rawSec <= 0) {
		PmCb.disarmHammerBoxSuppression();
		return;
	}
	if (PmCb.state && PmCb.state.activeMap === 'gg') {
		PmCb.disarmHammerBoxSuppression();
		return;
	}
	const sec = Math.max(2, Math.min(25, Number.isFinite(rawSec) ? rawSec : 7));
	PmCb.suppressHammerBoxesUntilMs = Date.now() + sec * 1000;
	PmCb.closeBlockingHammerBoxes();

	if (!PmCb._hammerBoxGuardTimer) {
		PmCb._hammerBoxGuardTimer = setInterval(() => {
			if (!PmCb.isHammerBoxSuppressionActive()) {
				PmCb.disarmHammerBoxSuppression();
				return;
			}
			PmCb.cancelHammerGbgRankingTimer();
			if (PmCb.countBlockingHammerBoxes() > 0) {
				PmCb.closeBlockingHammerBoxes();
			}
		}, 240);
	}
};

PmCb.onGbgStatePacketGuard = function (dto) {
	if (!dto || typeof dto !== 'object') return;
	if (PmCb.state && typeof dto.stateId === 'string') {
		PmCb.state.lastGbgStateId = dto.stateId;
	}
	if (!PmCb.isHammerBoxSuppressionActive()) return;

	PmCb.cancelHammerGbgRankingTimer();
	if (dto.stateId !== 'participating') {
		PmCb.closeBlockingHammerBoxes();
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 70);
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 560);
		setTimeout(() => {
			if (PmCb.isHammerBoxSuppressionActive()) PmCb.closeBlockingHammerBoxes();
		}, 980);
	}
};
