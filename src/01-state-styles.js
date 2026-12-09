// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.VERSION = '1.0.0';
PmCb.COPYRIGHT = '© 2026 Created by Pavel Mareš';
PmCb.STORAGE_KEY = 'PmCbStit.Settings.v1';
PmCb.CALIB_KEY = 'PmCbStit.Calibration.v1';

PmCb.DEFAULT_SETTINGS = {
	maxPenalty: 20,
	maxAttrition: 110,
	stopMargin: 0,
	requireFocus: true,
	respectIgnore: true,
	soundEnabled: true,
	panelMinimized: false,
	panelPos: { top: 68, left: 16 }
};

PmCb.loadSettings = function () {
	try {
		const raw = localStorage.getItem(PmCb.STORAGE_KEY);
		const parsed = raw ? JSON.parse(raw) : {};
		const merged = Object.assign({}, PmCb.DEFAULT_SETTINGS, parsed || {});
		merged.maxPenalty = Number.isFinite(Number(merged.maxPenalty)) ? Math.max(0, Math.min(100, Number(merged.maxPenalty))) : 20;
		merged.maxAttrition = Number.isFinite(Number(merged.maxAttrition)) ? Math.max(1, Math.min(500, Number(merged.maxAttrition))) : 110;
		merged.stopMargin = Number.isFinite(Number(merged.stopMargin)) ? Math.max(0, Math.min(100, Number(merged.stopMargin))) : 0;
		if (!merged.panelPos || typeof merged.panelPos.top !== 'number' || typeof merged.panelPos.left !== 'number') {
			merged.panelPos = { top: 68, left: 16 };
		}
		return merged;
	} catch (_) {
		return Object.assign({}, PmCb.DEFAULT_SETTINGS);
	}
};

PmCb.settings = PmCb.loadSettings();

PmCb.saveSettings = function () {
	try {
		localStorage.setItem(PmCb.STORAGE_KEY, JSON.stringify(PmCb.settings));
	} catch (_) {}
};

PmCb.loadCalibStore = function () {
	try {
		const raw = localStorage.getItem(PmCb.CALIB_KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		if (parsed && typeof parsed === 'object') {
			if (!parsed.maps || typeof parsed.maps !== 'object') parsed.maps = {};
			if (!parsed.sectorOffsets || typeof parsed.sectorOffsets !== 'object') parsed.sectorOffsets = {};
			return parsed;
		}
	} catch (_) {}
	return { maps: {}, sectorOffsets: {} };
};

PmCb.calibStore = PmCb.loadCalibStore();

PmCb.saveCalibStore = function () {
	try {
		localStorage.setItem(PmCb.CALIB_KEY, JSON.stringify(PmCb.calibStore));
	} catch (_) {}
};

PmCb.state = {
	armed: false,
	activeMap: 'main',
	mapId: null,
	ownParticipantId: null,
	provinces: {},
	signals: {},
	attrition: null,
	activeTrial: null,
	activeTargetId: null,
	engagedProvinceId: null,
	phase: 'IDLE',
	titleCmd: 'IDLE',
	statusText: 'Čekám na vstup do Cechovních bitev',
	stopReason: '',
	openStartedAt: 0,
	openAttempts: 0,
	nextCooldownUntil: 0,
	lastBattleAt: 0,
	sessionFights: 0,
	currentCameraStop: null,
	lastMouseScreen: { x: 960, y: 540 },
	testOverride: null,
	calibWizard: {
		active: false,
		step: 0,
		mapId: null,
		p1Id: null,
		p2Id: null,
		p3Id: null,
		pt1: null,
		pt2: null,
		pt3: null
	}
};

PmCb.baseTitle = (document.title || 'Forge of Empires').replace(/^\[CB:[^\]]*\]\s*/i, '').trim() || 'Forge of Empires';

PmCb.setTitleCommand = function (cmd) {
	const cleanCmd = String(cmd || 'IDLE').trim();
	PmCb.state.titleCmd = cleanCmd;
	const currentClean = (document.title || '').replace(/^\[CB:[^\]]*\]\s*/i, '').trim();
	if (currentClean) PmCb.baseTitle = currentClean;

	if (PmCb.state.activeMap !== 'gg' && cleanCmd === 'IDLE') {
		if (/^\[CB:/i.test(document.title)) {
			document.title = PmCb.baseTitle;
		}
		return;
	}
	const desired = `[CB:${cleanCmd}] ${PmCb.baseTitle}`;
	if (document.title !== desired) {
		document.title = desired;
	}
};

PmCb.restoreCleanTitle = function () {
	PmCb.state.titleCmd = 'IDLE';
	const currentClean = (document.title || '').replace(/^\[CB:[^\]]*\]\s*/i, '').trim();
	document.title = currentClean || PmCb.baseTitle || 'Forge of Empires';
};

PmCb.getGameNowSec = function () {
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		if (fh && fh.GameTime && typeof fh.GameTime.get === 'function') {
			const t = Number(fh.GameTime.get());
			if (Number.isFinite(t) && t > 1000000000) return t;
		}
	} catch (_) {}
	return Math.floor(Date.now() / 1000);
};

PmCb.formatCountdown = function (remainingSec) {
	if (!Number.isFinite(remainingSec) || remainingSec <= 0) return 'OTEVŘENO';
	const total = Math.ceil(remainingSec);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	const pad = (n) => (n < 10 ? '0' + n : String(n));
	if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
	return `${pad(m)}:${pad(s)}`;
};

PmCb.audioCtx = null;

PmCb.playTone = function (kind) {
	if (!PmCb.settings.soundEnabled) return;
	try {
		const AudioContextCls = window.AudioContext || window.webkitAudioContext;
		if (!AudioContextCls) return;
		if (!PmCb.audioCtx) PmCb.audioCtx = new AudioContextCls();
		const ctx = PmCb.audioCtx;
		if (ctx.state === 'suspended') ctx.resume().catch(() => {});

		const patterns = {
			start: [{ f: 660, d: 0.08, t: 0 }, { f: 880, d: 0.11, t: 0.1 }],
			next: [{ f: 587, d: 0.09, t: 0 }, { f: 523, d: 0.11, t: 0.11 }],
			stop: [{ f: 440, d: 0.14, t: 0 }, { f: 330, d: 0.18, t: 0.16 }, { f: 262, d: 0.24, t: 0.36 }],
			calib: [{ f: 784, d: 0.08, t: 0 }]
		};
		const notes = patterns[kind] || patterns.calib;
		const now = ctx.currentTime;

		for (const n of notes) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = kind === 'stop' ? 'sawtooth' : 'sine';
			osc.frequency.setValueAtTime(n.f, now + n.t);
			gain.gain.setValueAtTime(0.08, now + n.t);
			gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now + n.t);
			osc.stop(now + n.t + n.d + 0.02);
		}
	} catch (_) {}
};

PmCb.injectStyles = function () {
	if (document.getElementById('pm-cb-stit-styles')) return;
	const style = document.createElement('style');
	style.id = 'pm-cb-stit-styles';
	style.textContent = `
		#pm-cb-panel {
			--pmcb-bg: rgba(17, 24, 39, 0.94);
			--pmcb-surface: rgba(31, 41, 55, 0.92);
			--pmcb-border: rgba(245, 158, 11, 0.55);
			--pmcb-text: #f9fafb;
			--pmcb-muted: #9ca3af;
			--pmcb-accent: #f59e0b;
			--pmcb-ok: #10b981;
			--pmcb-warn: #f59e0b;
			--pmcb-err: #ef4444;
			position: fixed;
			z-index: 999990;
			width: 306px;
			background: var(--pmcb-bg);
			color: var(--pmcb-text);
			border: 1.5px solid var(--pmcb-border);
			border-radius: 10px;
			box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
			font: 500 12px/1.38 "Segoe UI", system-ui, -apple-system, sans-serif;
			user-select: none;
			backdrop-filter: blur(8px);
		}
		@media (prefers-color-scheme: light) {
			#pm-cb-panel {
				--pmcb-bg: rgba(248, 250, 252, 0.95);
				--pmcb-surface: rgba(226, 232, 240, 0.9);
				--pmcb-border: rgba(217, 119, 6, 0.65);
				--pmcb-text: #0f172a;
				--pmcb-muted: #475569;
				--pmcb-accent: #d97706;
				--pmcb-ok: #059669;
				--pmcb-warn: #d97706;
				--pmcb-err: #dc2626;
			}
		}
		#pm-cb-panel.pmcb-minimized { width: 226px; }
		#pm-cb-panel.pmcb-minimized .pmcb-body { display: none; }
		.pmcb-head {
			display: flex; align-items: center; justify-content: space-between;
			padding: 7px 10px; cursor: move;
			border-bottom: 1px solid rgba(148, 163, 184, 0.22);
			font-weight: 700; font-size: 12.5px;
		}
		.pmcb-minimized .pmcb-head { border-bottom: 0; }
		.pmcb-head-left { display: flex; align-items: center; gap: 6px; }
		.pmcb-dot { width: 9px; height: 9px; border-radius: 50%; background: #6b7280; flex-shrink: 0; }
		.pmcb-dot.ok { background: var(--pmcb-ok); box-shadow: 0 0 8px var(--pmcb-ok); }
		.pmcb-dot.warn { background: var(--pmcb-warn); box-shadow: 0 0 8px var(--pmcb-warn); }
		.pmcb-dot.err { background: var(--pmcb-err); box-shadow: 0 0 8px var(--pmcb-err); }
		.pmcb-icon-btn {
			background: transparent; color: var(--pmcb-text); border: 0;
			cursor: pointer; font-size: 13px; padding: 2px 5px; border-radius: 4px;
		}
		.pmcb-icon-btn:hover { background: var(--pmcb-surface); }
		.pmcb-body { padding: 8px 10px 9px; display: flex; flex-direction: column; gap: 7px; }
		.pmcb-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
		.pmcb-card {
			background: var(--pmcb-surface); border-radius: 7px; padding: 6px 8px;
			display: flex; flex-direction: column; gap: 4px;
		}
		.pmcb-status { font-weight: 700; font-size: 11.5px; word-break: break-word; }
		.pmcb-sub { font-size: 11px; color: var(--pmcb-muted); }
		.pmcb-badge {
			display: inline-block; padding: 1px 6px; border-radius: 999px;
			font-weight: 700; font-size: 11px; background: rgba(148,163,184,0.2);
		}
		.pmcb-badge.ok { background: rgba(16, 185, 129, 0.22); color: var(--pmcb-ok); }
		.pmcb-badge.warn { background: rgba(245, 158, 11, 0.22); color: var(--pmcb-warn); }
		.pmcb-badge.err { background: rgba(239, 68, 68, 0.22); color: var(--pmcb-err); }
		.pmcb-btn {
			cursor: pointer; border: 0; border-radius: 6px; padding: 6px 9px;
			font: 700 12px/1.2 inherit; transition: filter 0.12s;
		}
		.pmcb-btn:hover { filter: brightness(1.08); }
		.pmcb-btn-arm { background: var(--pmcb-ok); color: #fff; width: 100%; }
		.pmcb-btn-arm.armed { background: var(--pmcb-err); }
		.pmcb-btn-sec { background: var(--pmcb-surface); color: var(--pmcb-text); border: 1px solid rgba(148,163,184,0.3); font-size: 11px; padding: 4px 7px; }
		.pmcb-input, .pmcb-select {
			background: var(--pmcb-bg); color: var(--pmcb-text);
			border: 1px solid rgba(148,163,184,0.38); border-radius: 5px;
			padding: 2px 5px; font: 600 11.5px inherit;
		}
		.pmcb-input { width: 52px; text-align: center; }
		.pmcb-targets { max-height: 126px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; }
		.pmcb-trow {
			display: flex; align-items: center; justify-content: space-between; gap: 4px;
			padding: 3px 6px; border-radius: 5px; background: rgba(148,163,184,0.1); font-size: 11px;
		}
		.pmcb-trow.active { outline: 1.5px solid var(--pmcb-ok); background: rgba(16,185,129,0.14); }
		.pmcb-foot { font-size: 10px; color: var(--pmcb-muted); text-align: center; padding-top: 2px; }
	`;
	document.head.appendChild(style);
};
