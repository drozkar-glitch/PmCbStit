// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.PANEL_AUTO_MIN_MS = 5000;
PmCb.PANEL_KEY_GRACE_MS = 8000;

PmCb.fineTuneTargetId = null;
PmCb.lastPointerInPanel = false;
PmCb._ctrlClickStart = null;
PmCb._panelDragging = false;
PmCb.lastPanelHoverOrClickAt = Date.now();
PmCb.lastPanelKeyAt = 0;

PmCb.CALIB_STEPS_META = {
	1: { title: 'Krok 1/6 — Horní-levý doraz (LT, bod 1)', hint: 'Dispečer srovná mapu na horní-levý doraz (LT). Najeď myší přesně na štítek sektoru níže a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	2: { title: 'Krok 2/6 — Horní-levý doraz (LT, bod 2)', hint: 'Nech mapu v dorazu LT! Najeď na 2. zvýrazněný sektor vpravo nahoře a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	3: { title: 'Krok 3/6 — Horní-pravý doraz (RT)', hint: 'Dispečer přetáhne mapu na horní-pravý doraz (RT). Najeď na zvýrazněný sektor a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	4: { title: 'Krok 4/6 — Dolní-pravý doraz (RB, bod 1)', hint: 'Dispečer přetáhne mapu na dolní-pravý doraz (RB). Najeď na 1. zvýrazněný sektor vpravo dole a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	5: { title: 'Krok 5/6 — Dolní-pravý doraz (RB, bod 2)', hint: 'Nech mapu v dorazu RB! Najeď na 2. zvýrazněný sektor blíže středu a stiskni MEZERNÍK (nebo Ctrl + klik):' },
	6: { title: 'Krok 6/6 — Dolní-levý doraz (LB)', hint: 'Dispečer přetáhne mapu na dolní-levý doraz (LB). Najeď na zvýrazněný sektor vlevo dole a stiskni MEZERNÍK (nebo Ctrl + klik):' }
};

PmCb.formatCalibTargetBanner = function (mapId, sectorId) {
	const meta = PmCb.getSectorMeta(mapId, sectorId);
	if (!meta) return `🎯 Sektor ID ${sectorId}`;
	const subName = meta.name.split(': ')[1] || meta.name;
	if (mapId === 'volcano_archipelago' && meta.short.length === 3) {
		const badgeOnMap = `${meta.short.slice(0, 2)}: ${meta.short.slice(2)}`;
		return `🎯 Najeď na štítek: ${badgeOnMap}  (${subName})`;
	}
	return `🎯 Najeď na štítek: ${meta.short}  (${subName})`;
};

PmCb.touchPanelActivity = function (isKey) {
	const now = Date.now();
	PmCb.lastPanelHoverOrClickAt = now;
	if (isKey) PmCb.lastPanelKeyAt = now;
};

PmCb.shouldShowBrowserPanel = function () {
	if (PmCb.state.activeMap !== 'gg') return false;
	if ((PmCb.state.calibWizard && PmCb.state.calibWizard.active) || PmCb.fineTuneTargetId !== null) {
		return true;
	}
	if (PmCb.state.mapId && typeof PmCb.getMapCalibration === 'function' && !PmCb.getMapCalibration(PmCb.state.mapId)) {
		return true;
	}
	return !Boolean(PmCb.settings.panelHidden);
};

PmCb.setPanelHidden = function (hiddenState, saveToStorage) {
	const nextHidden = Boolean(hiddenState);
	const panel = document.getElementById('pm-cb-panel');
	if (nextHidden && panel && document.activeElement && panel.contains(document.activeElement)) {
		try { document.activeElement.blur(); } catch (_) {}
	}
	PmCb.settings.panelHidden = nextHidden;
	if (!nextHidden) {
		PmCb.settings.panelMinimized = false;
		if (panel) panel.classList.remove('pmcb-minimized');
		PmCb.touchPanelActivity(false);
	}
	if (saveToStorage !== false) PmCb.saveSettings();
	PmCb.updatePanelVisibility();
	if (!nextHidden) PmCb.renderPanel(true);
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.setPanelMinimized = function (minState, saveToStorage) {
	const nextMin = Boolean(minState);
	const panel = document.getElementById('pm-cb-panel');
	if (nextMin && panel && document.activeElement && panel.contains(document.activeElement)) {
		try { document.activeElement.blur(); } catch (_) {}
	}
	PmCb.settings.panelMinimized = nextMin;
	if (panel) panel.classList.toggle('pmcb-minimized', nextMin);
	if (!nextMin) PmCb.touchPanelActivity(false);
	if (saveToStorage !== false) PmCb.saveSettings();
	PmCb.renderPanel(true);
};

PmCb.checkPanelAutoMinimize = function () {
	if (PmCb.settings.panelMinimized || PmCb.state.activeMap !== 'gg') return;
	if (PmCb.state.calibWizard.active || PmCb.fineTuneTargetId !== null || PmCb._panelDragging) {
		PmCb.touchPanelActivity(false);
		return;
	}
	if (PmCb.lastPointerInPanel) {
		PmCb.lastPanelHoverOrClickAt = Date.now();
		return;
	}
	const now = Date.now();
	const panel = document.getElementById('pm-cb-panel');
	const activeEl = document.activeElement;
	const hasFocusedField = Boolean(
		panel &&
		activeEl &&
		panel.contains(activeEl) &&
		/^(INPUT|SELECT|TEXTAREA)$/.test(activeEl.tagName || '')
	);
	const graceMs = (hasFocusedField && activeEl.tagName === 'SELECT') ? 25000 : PmCb.PANEL_KEY_GRACE_MS;
	if (hasFocusedField && (now - PmCb.lastPanelKeyAt) < graceMs) return;
	if ((now - PmCb.lastPanelHoverOrClickAt) >= PmCb.PANEL_AUTO_MIN_MS) {
		PmCb.setPanelMinimized(true, true);
	}
};

PmCb.buildSectorOptionsHtml = function (mapId, selectedId) {
	const list = PmCb.getMapMeta(mapId) || [];
	return list.map((s) => `<option value="${s.id}"${s.id === Number(selectedId) ? ' selected' : ''}>${s.short} (${s.name.split(': ')[1] || s.name})</option>`).join('');
};

PmCb.startCalibWizard = function () {
	const mapId = PmCb.state.mapId;
	if (!mapId) return;
	if (PmCb.settings.panelMinimized) PmCb.setPanelMinimized(false, true);
	if (typeof PmCb.checkViewportReadyForCalib === 'function') {
		const vpChk = PmCb.checkViewportReadyForCalib();
		if (!vpChk.ok) {
			PmCb.state.statusText = '⚠️ ' + vpChk.error;
			PmCb.playTone('loss');
			PmCb.renderPanel(true);
			return;
		}
	}
	const defs = PmCb.getDefaultCalibSectors(mapId);
	PmCb.fineTuneTargetId = null;
	PmCb._ctrlClickStart = null;
	PmCb.state.armed = false;
	PmCb.state.calibWizard = {
		active: true, step: 1, mapId: mapId, errorMsg: '',
		p1Id: defs.p1Id, p2Id: defs.p2Id, p3Id: defs.p3Id,
		p4Id: defs.p4Id, p5Id: defs.p5Id, p6Id: defs.p6Id,
		pt1: null, pt2: null, pt3: null, pt4: null, pt5: null, pt6: null
	};
	PmCb.touchPanelActivity(false);
	PmCb.setTitleCommand('CALIB:1:LT');
	PmCb.renderPanel(true);
};

PmCb.cancelCalibWizard = function () {
	PmCb.state.calibWizard.active = false;
	PmCb._ctrlClickStart = null;
	PmCb.touchPanelActivity(false);
	if (!PmCb.state.userPaused && PmCb.state.phase !== 'STOPPED') PmCb.state.armed = true;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel(true);
};

PmCb.handleCopyCalib = async function () {
	const json = PmCb.exportCalibJson();
	let copied = false;
	try {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			await navigator.clipboard.writeText(json);
			copied = true;
		}
	} catch (_) {}
	if (!copied) {
		try {
			const ta = document.createElement('textarea');
			ta.value = json;
			ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
			document.body.appendChild(ta);
			ta.select();
			copied = document.execCommand('copy');
			ta.remove();
		} catch (_) {}
	}
	if (!copied) window.prompt('Zkopíruj kalibraci (Ctrl+C) pro vložení na jiném světě:', json);
	PmCb.touchPanelActivity(false);
	PmCb.playTone('calib');
	PmCb.state.statusText = '📋 Kalibrace zkopírována — na jiném světě klikni na 📥';
	PmCb.renderPanel(false);
};

PmCb.handlePasteCalib = async function () {
	let raw = '';
	try {
		if (navigator.clipboard && navigator.clipboard.readText) raw = await navigator.clipboard.readText();
	} catch (_) {}
	if (!raw || raw.indexOf('pmCbCalibV1') < 0) {
		raw = window.prompt('Vlož zkopírovanou kalibraci ze Světa H (Ctrl+V):', '') || '';
	}
	PmCb.touchPanelActivity(false);
	if (!raw.trim()) return;
	const res = PmCb.importCalibJson(raw);
	if (!res.ok) {
		PmCb.state.statusText = '❌ ' + res.error;
		PmCb.renderPanel(true);
		return;
	}
	PmCb.playTone('start');
	PmCb.state.statusText = `✅ Načtena kalibrace (${res.count} map)`;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel(true);
};

PmCb.triggerSectorTestMove = function (provId) {
	const mapId = PmCb.state.mapId;
	if (!mapId) return;
	const pos = PmCb.resolveSectorScreenTarget(mapId, provId);
	if (!pos.ok) {
		PmCb.state.statusText = 'Nelze otestovat — nejprve nakalibruj aktuální mapu!';
		PmCb.renderPanel();
		return;
	}
	const meta = PmCb.getSectorMeta(mapId, provId);
	const label = meta ? meta.short : ('ID ' + provId);
	PmCb.state.testOverride = { cmd: `TEST:${provId}:${pos.stopCode}:${pos.screenX}:${pos.screenY}`, expiresAt: Date.now() + 3600 };
	PmCb.state.statusText = `🔍 Test přesunu na ${label} (${pos.stopCode} → ${pos.screenX}, ${pos.screenY})`;
	PmCb.evaluateAutopilot();
	PmCb.renderPanel();
};

PmCb.startFineTuneSector = function (provId) {
	const mapId = PmCb.state.mapId;
	if (!mapId || !PmCb.getMapCalibration(mapId)) {
		PmCb.state.statusText = 'Nejprve nakalibruj mapu (6 bodů), pak lze doladit sektor.';
		PmCb.renderPanel();
		return;
	}
	PmCb.triggerSectorTestMove(provId);
	PmCb.fineTuneTargetId = Number(provId) || 0;
	PmCb.touchPanelActivity(false);
	const meta = PmCb.getSectorMeta(mapId, PmCb.fineTuneTargetId);
	PmCb.state.statusText = `📌 Po přesunu najeď na štítek ${meta ? meta.short : provId} a stiskni MEZERNÍK (nebo Ctrl+klik)`;
	PmCb.renderPanel();
};

PmCb.recordCalibrationOrTunePoint = function (pt) {
	if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;

	if (PmCb.fineTuneTargetId !== null && PmCb.state.mapId) {
		const pid = PmCb.fineTuneTargetId;
		PmCb.fineTuneTargetId = null;
		PmCb.touchPanelActivity(false);
		const oldOff = PmCb.getSectorOffset(PmCb.state.mapId, pid);
		PmCb.setSectorOffset(PmCb.state.mapId, pid, 0, 0);
		const basePos = PmCb.resolveSectorScreenTarget(PmCb.state.mapId, pid);
		if (basePos.ok) {
			const dx = Math.round(pt.x) - basePos.screenX;
			const dy = Math.round(pt.y) - basePos.screenY;
			if (Math.abs(dx) < 260 && Math.abs(dy) < 260) {
				PmCb.setSectorOffset(PmCb.state.mapId, pid, dx, dy);
				PmCb.playTone('calib');
				PmCb.state.statusText = `✅ Korekce uložena (${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy} px)`;
			} else {
				PmCb.setSectorOffset(PmCb.state.mapId, pid, oldOff.dx, oldOff.dy);
				PmCb.state.statusText = '⚠️ Bod byl příliš daleko — korekce zrušena';
			}
		}
		PmCb.renderPanel(true);
		return;
	}

	const wiz = PmCb.state.calibWizard;
	if (!wiz.active) return;
	const cleanPt = { x: Math.round(pt.x), y: Math.round(pt.y) };
	PmCb.touchPanelActivity(false);
	PmCb.playTone('calib');

	const nextCmdByStep = {
		1: 'CALIB:2:ESC',
		2: 'CALIB:3:RT',
		3: 'CALIB:4:RB',
		4: 'CALIB:5:ESC',
		5: 'CALIB:6:LB'
	};

	if (wiz.step >= 1 && wiz.step <= 5) {
		wiz.errorMsg = '';
		wiz['pt' + wiz.step] = cleanPt;
		const nextCmd = nextCmdByStep[wiz.step];
		wiz.step += 1;
		PmCb.setTitleCommand(nextCmd);
		PmCb.renderPanel(true);
		return;
	}

	if (wiz.step === 6) {
		wiz.pt6 = cleanPt;
		const res = PmCb.computeCalibrationFrom6Points(
			wiz.mapId,
			wiz.p1Id, wiz.pt1,
			wiz.p2Id, wiz.pt2,
			wiz.p3Id, wiz.pt3,
			wiz.p4Id, wiz.pt4,
			wiz.p5Id, wiz.pt5,
			wiz.p6Id, wiz.pt6
		);
		if (!res.ok) {
			wiz.errorMsg = res.error;
			PmCb.state.statusText = '❌ ' + res.error;
			PmCb.playTone('loss');
			wiz.step = 1;
			PmCb.setTitleCommand('CALIB:1:LT');
			PmCb.renderPanel(true);
			return;
		}
		wiz.errorMsg = '';
		wiz.active = false;
		PmCb.touchPanelActivity(false);
		PmCb.playTone('start');
		PmCb.setTitleCommand('CALIB:DONE');
		PmCb.state.statusText = `✅ 6bodová kalibrace uložena pro ${PmCb.MAP_LABELS[wiz.mapId] || wiz.mapId}`;
		setTimeout(() => {
			if (!PmCb.state.userPaused) PmCb.state.armed = true;
			PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
		}, 700);
		PmCb.renderPanel(true);
	}
};

PmCb.onGlobalPointerMove = function (e) {
	if (Number.isFinite(e.screenX) && Number.isFinite(e.screenY) && (e.screenX !== 0 || e.screenY !== 0 || e.clientX === 0)) {
		PmCb.state.lastMouseScreen = { x: Math.round(e.screenX), y: Math.round(e.screenY) };
	}
	const panel = document.getElementById('pm-cb-panel');
	let inPanel = false;
	if (panel && panel.offsetParent !== null && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
		const r = panel.getBoundingClientRect();
		inPanel = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
	}
	PmCb.lastPointerInPanel = inPanel;
	if (inPanel && !PmCb.settings.panelMinimized) {
		PmCb.lastPanelHoverOrClickAt = Date.now();
	}
};

PmCb.onGlobalPointerDown = function (e) {
	PmCb.onGlobalPointerMove(e);
	const panel = document.getElementById('pm-cb-panel');
	if (panel && panel.contains(e.target)) {
		PmCb.touchPanelActivity(false);
		PmCb._ctrlClickStart = null;
		return;
	}
	if (e.button === 0 && e.ctrlKey && (PmCb.state.calibWizard.active || PmCb.fineTuneTargetId !== null)) {
		PmCb._ctrlClickStart = { cx: e.clientX, cy: e.clientY, sx: Math.round(e.screenX), sy: Math.round(e.screenY) };
	} else {
		PmCb._ctrlClickStart = null;
	}
};

PmCb.onGlobalPointerUp = function (e) {
	PmCb.onGlobalPointerMove(e);
	const start = PmCb._ctrlClickStart;
	PmCb._ctrlClickStart = null;
	if (!start || e.button !== 0) return;
	if (Math.hypot(e.clientX - start.cx, e.clientY - start.cy) < 6) {
		PmCb.recordCalibrationOrTunePoint({ x: Math.round(e.screenX), y: Math.round(e.screenY) });
	}
};

PmCb.onGlobalKeyDown = function (e) {
	if (e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat && String(e.code || '') === 'KeyS') {
		e.preventDefault();
		e.stopPropagation();
		PmCb.setPanelHidden(!Boolean(PmCb.settings.panelHidden), true);
		return;
	}
	const panel = document.getElementById('pm-cb-panel');
	if (panel && document.activeElement && panel.contains(document.activeElement)) {
		PmCb.touchPanelActivity(true);
		if (e.key === 'Enter' && document.activeElement.tagName === 'INPUT') {
			try { document.activeElement.blur(); } catch (_) {}
		}
	}
	if (PmCb.state.activeMap !== 'gg') return;
	if (!PmCb.state.calibWizard.active && PmCb.fineTuneTargetId === null) return;
	if ((e.code !== 'Space' && e.key !== ' ') || e.repeat) return;
	const tag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
	if (tag === 'INPUT' || tag === 'TEXTAREA') return;
	e.preventDefault();
	e.stopPropagation();
	if (PmCb.lastPointerInPanel) {
		PmCb.state.statusText = '⚠️ Najeď kurzorem mimo panel na štítek sektoru a stiskni Mezerník';
		PmCb.renderPanel(false);
		return;
	}
	PmCb.recordCalibrationOrTunePoint(PmCb.state.lastMouseScreen);
};

PmCb.ensurePanelDom = function () {
	let panel = document.getElementById('pm-cb-panel');
	if (panel) return panel;
	PmCb.injectStyles();
	panel = document.createElement('div');
	panel.id = 'pm-cb-panel';
	if (PmCb.settings.panelMinimized) panel.classList.add('pmcb-minimized');
	else PmCb.touchPanelActivity(false);

	const maxLeft = Math.max(10, (window.innerWidth || 1920) - 328);
	const maxTop = Math.max(10, (window.innerHeight || 945) - 120);
	panel.style.left = Math.max(6, Math.min(maxLeft, PmCb.settings.panelPos.left)) + 'px';
	panel.style.top = Math.max(6, Math.min(maxTop, PmCb.settings.panelPos.top)) + 'px';
	panel.innerHTML = `
		<div class="pmcb-head" id="pmcb-drag-handle" title="Přetáhni myší (v minimalizovaném stavu kliknutím rozbalíš)">
			<div class="pmcb-head-left"><span class="pmcb-dot" id="pmcb-dot"></span><span id="pmcb-head-title">🛡️ PM CB Štít</span></div>
			<div>
				<button class="pmcb-icon-btn" id="pmcb-btn-sound" title="Zvuky zap/vyp">🔊</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-min" title="Minimalizovat / Rozbalit">—</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-hide" title="Úplně skrýt panel ve hře (zobrazit zpět: Alt+S nebo z Dispečera)">✕</button>
			</div>
		</div>
		<div class="pmcb-body" id="pmcb-body"></div>`;
	document.body.appendChild(panel);

	panel.addEventListener('focusin', () => PmCb.touchPanelActivity(true));
	panel.addEventListener('input', () => PmCb.touchPanelActivity(true));

	const handle = document.getElementById('pmcb-drag-handle');
	let drag = null;
	handle.addEventListener('mousedown', (ev) => {
		if (ev.target.closest('button')) return;
		const rect = panel.getBoundingClientRect();
		drag = { startX: ev.clientX, startY: ev.clientY, origL: rect.left, origT: rect.top, moved: false };
		PmCb._panelDragging = true;
		PmCb.touchPanelActivity(false);
		ev.preventDefault();
	});
	window.addEventListener('mousemove', (ev) => {
		if (!drag) return;
		if (Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) >= 4) drag.moved = true;
		if (!drag.moved) return;
		const nl = Math.max(4, Math.min((window.innerWidth || 1920) - 80, drag.origL + (ev.clientX - drag.startX)));
		const nt = Math.max(4, Math.min((window.innerHeight || 945) - 44, drag.origT + (ev.clientY - drag.startY)));
		panel.style.left = Math.round(nl) + 'px';
		panel.style.top = Math.round(nt) + 'px';
	});
	window.addEventListener('mouseup', () => {
		if (!drag) return;
		const wasMoved = drag.moved;
		drag = null;
		PmCb._panelDragging = false;
		if (wasMoved) {
			PmCb.settings.panelPos = { left: parseInt(panel.style.left, 10) || 16, top: parseInt(panel.style.top, 10) || 68 };
			PmCb.saveSettings();
			PmCb.touchPanelActivity(false);
		} else if (PmCb.settings.panelMinimized) {
			PmCb.setPanelMinimized(false, true);
		}
	});
	document.getElementById('pmcb-btn-sound').onclick = () => {
		PmCb.settings.soundEnabled = !PmCb.settings.soundEnabled;
		PmCb.touchPanelActivity(false);
		PmCb.saveSettings();
		PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-btn-min').onclick = () => {
		PmCb.setPanelMinimized(!PmCb.settings.panelMinimized, true);
	};
	document.getElementById('pmcb-btn-hide').onclick = () => {
		PmCb.setPanelHidden(true, true);
	};
	return panel;
};

PmCb.updatePanelVisibility = function () {
	const panel = PmCb.ensurePanelDom();
	const show = PmCb.shouldShowBrowserPanel();
	panel.style.display = show ? 'block' : 'none';
	if (show && !PmCb.settings.panelMinimized) PmCb.touchPanelActivity(false);
};

PmCb.lastStructSig = '';

PmCb.getAttBadgeProps = function () {
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	if (PmCb.settings.ignoreLimits) return { text: `Oslabení: ${attTxt} / ∞`, cls: 'pmcb-badge inf' };
	const isOver = (PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition);
	if (isOver && PmCb.settings.autoBuildCamps) {
		return { text: `Oslabení: ${attTxt} / ${PmCb.settings.maxAttrition} (🏰)`, cls: 'pmcb-badge warn' };
	}
	return { text: `Oslabení: ${attTxt} / ${PmCb.settings.maxAttrition}`, cls: 'pmcb-badge ' + (isOver ? 'err' : 'ok') };
};

PmCb.getSeasonBadgeProps = function () {
	const info = PmCb.state.seasonTiming || ((typeof PmCb.getSeasonTimingInfo === 'function') ? PmCb.getSeasonTimingInfo() : null);
	if (!info || !info.remainingSec) return { text: '', cls: 'pmcb-badge' };
	const txt = (typeof PmCb.formatSeasonRemaining === 'function') ? PmCb.formatSeasonRemaining(info.remainingSec) : '';
	if (!txt) return { text: '', cls: 'pmcb-badge' };
	return {
		text: `🏁 ${txt}`,
		cls: 'pmcb-badge ' + (info.inLast12h ? 'warn' : 'ok')
	};
};

PmCb.renderPanel = function (forceRebuild) {
	if (PmCb.state.activeMap !== 'gg') return;
	const panel = PmCb.ensurePanelDom();
	if (!PmCb.shouldShowBrowserPanel()) {
		panel.style.display = 'none';
		return;
	}
	panel.style.display = 'block';

	const dot = document.getElementById('pmcb-dot');
	const sndBtn = document.getElementById('pmcb-btn-sound');
	const minBtn = document.getElementById('pmcb-btn-min');
	if (sndBtn) sndBtn.textContent = PmCb.settings.soundEnabled ? '🔊' : '🔇';
	if (minBtn) minBtn.textContent = PmCb.settings.panelMinimized ? '▢' : '—';

	const isActivePhase = (PmCb.state.phase === 'FIGHT' || PmCb.state.phase === 'OPEN' || PmCb.state.phase === 'PREP' || PmCb.state.phase === 'BUILD' || PmCb.state.phase === 'SIGNAL');
	let dotCls = 'pmcb-dot';
	if (PmCb.state.phase === 'STOPPED') dotCls += ' err';
	else if (PmCb.state.armed && PmCb.settings.ignoreLimits && isActivePhase) dotCls += ' inf';
	else if (PmCb.state.armed && isActivePhase) dotCls += ' ok';
	else if (PmCb.state.armed) dotCls += ' warn';
	if (dot) dot.className = dotCls;

	const headTitle = document.getElementById('pmcb-head-title');
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	const hasNextTrial = (
		PmCb.state.activeTrial !== null &&
		PmCb.state.selectedTrial !== null &&
		PmCb.state.selectedTrial !== PmCb.state.activeTrial
	);
	const trialTxt = PmCb.state.activeTrial !== null
		? (hasNextTrial ? ` • Zk. ${PmCb.state.activeTrial}→${PmCb.state.selectedTrial}` : ` • Zk. ${PmCb.state.activeTrial}`)
		: '';
	const limShort = PmCb.settings.ignoreLimits ? '∞' : PmCb.settings.maxAttrition;
	const campMini = PmCb.settings.autoBuildCamps ? ' 🏰' : '';
	if (headTitle) {
		headTitle.textContent = PmCb.settings.panelMinimized
			? `🛡️ ${PmCb.worldInfo.letter} • Osl. ${attTxt}/${limShort}${campMini}`
			: `🛡️ PM CB Štít (${PmCb.worldInfo.label}${trialTxt})`;
	}
	if (PmCb.settings.panelMinimized) return;

	const body = document.getElementById('pmcb-body');
	const wiz = PmCb.state.calibWizard;
	const mapId = PmCb.state.mapId;
	const mapName = PmCb.MAP_LABELS[mapId] || (mapId || 'Načítám mapu...');
	const hasCalib = Boolean(PmCb.getMapCalibration(mapId));
	const targets = PmCb.getWatchedTargets().slice(0, 6);
	const unl = PmCb.settings.ignoreLimits;
	const allOpen = PmCb.settings.fightUnmarked;
	const guardCenter = Boolean(PmCb.settings.guardCenterRings);
	const autoMark20 = Boolean(PmCb.settings.autoMarkTarget20);
	const autoChatCb = Boolean(PmCb.settings.autoAnnounceCbChat);
	const autoCamps = Boolean(PmCb.settings.autoBuildCamps);
	const campMode = (typeof PmCb.normalizeCampBuildMode === 'function')
		? PmCb.normalizeCampBuildMode(PmCb.settings.campBuildMode)
		: 'classic';
	const seasonInfo = PmCb.state.seasonTiming || ((typeof PmCb.getSeasonTimingInfo === 'function') ? PmCb.getSeasonTimingInfo() : null);
	const inLast12h = Boolean(PmCb.state.campCutoffActive || (seasonInfo && seasonInfo.inLast12h));
	const sb = PmCb.getSeasonBadgeProps();
	const effHoldMapId = (typeof PmCb.getEffectiveHoldMapId === 'function') ? PmCb.getEffectiveHoldMapId(mapId) : (mapId || 'volcano_archipelago');
	const heldIds = (typeof PmCb.getHeldSectorIds === 'function') ? PmCb.getHeldSectorIds(effHoldMapId) : [];
	const holdMarginVal = Math.max(1, Number(PmCb.settings.holdStopMargin) || 5);
	if (typeof PmCb.ensureAllyRoundValid === 'function') PmCb.ensureAllyRoundValid();
	const cbGuilds = Array.isArray(PmCb.state.cbGuilds) ? PmCb.state.cbGuilds : [];
	const allyGuildIds = Array.isArray(PmCb.settings.allyGuildIds) ? PmCb.settings.allyGuildIds : [];

	const structSig = JSON.stringify({
		w: wiz.active ? wiz.step : 0, wErr: wiz.errorMsg || '',
		p1: wiz.p1Id, p2: wiz.p2Id, p3: wiz.p3Id, p4: wiz.p4Id, p5: wiz.p5Id, p6: wiz.p6Id,
		m: mapId, hm: effHoldMapId, hIds: heldIds, hM: holdMarginVal,
		alG: cbGuilds.map((g) => `${g.guildId}:${g.spawnShort}`), alSel: allyGuildIds,
		c: hasCalib, a: PmCb.state.armed, ph: PmCb.state.phase,
		act: PmCb.state.activeTargetId, bAct: PmCb.state.activeBuildTargetId, ft: PmCb.fineTuneTargetId,
		unl: unl, ao: allOpen, gc: guardCenter, am20: autoMark20, chCb: autoChatCb, ac: autoCamps, cm: campMode, l12: inLast12h, hasSb: Boolean(sb.text),
		tr: PmCb.state.activeTrial, str: PmCb.state.selectedTrial,
		tIds: targets.map((t) => `${t.id}:${t.isFocus}:${t.isManualHeld}:${t.isAllyHeld}:${t.isCenterHeld}:${t.atHoldCap}:${t.eligibleNow}:${t.penalty}:${t.unlocked}:${t.enemyRacing}`)
	});

	if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
	const campsTxt = (PmCb.state.sessionCampsBuilt || 0) > 0 ? ` • 🏰 ${PmCb.state.sessionCampsBuilt}` : '';
	const seasonCntTxt = (typeof PmCb.state.seasonFights === 'number' && PmCb.state.seasonFights >= 0)
		? ` • Kolo: ${PmCb.state.seasonFights}`
		: '';
	const fightsLabel = (PmCb.state.sessionLosses > 0
		? `Dnes: ${PmCb.state.sessionFights}${seasonCntTxt} (prohry ${PmCb.state.consecutiveLosses}/${PmCb.settings.maxConsecutiveLosses})`
		: `Dnes: ${PmCb.state.sessionFights}${seasonCntTxt}`) + campsTxt;

	const activeBodyField = Boolean(
		!forceRebuild &&
		body &&
		document.activeElement &&
		body.contains(document.activeElement) &&
		/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName || '')
	);

	if ((!forceRebuild && structSig === PmCb.lastStructSig) || activeBodyField) {
		const stEl = document.getElementById('pmcb-live-status');
		if (stEl) stEl.textContent = PmCb.state.statusText;
		const attEl = document.getElementById('pmcb-att-badge');
		if (attEl) { const bp = PmCb.getAttBadgeProps(); attEl.textContent = bp.text; attEl.className = bp.cls; }
		const sbEl = document.getElementById('pmcb-season-badge');
		if (sbEl && sb.text) { sbEl.textContent = sb.text; sbEl.className = sb.cls; }
		const fEl = document.getElementById('pmcb-fights-cnt');
		if (fEl) fEl.textContent = fightsLabel;
		for (const t of targets) {
			const cdEl = document.getElementById(`pmcb-cd-${t.id}`);
			if (cdEl) cdEl.textContent = t.unlocked ? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO') : PmCb.formatCountdown(t.remainingSec);
		}
		for (const hid of heldIds) {
			const hProgEl = document.getElementById(`pmcb-hprog-${hid}`);
			if (hProgEl && PmCb.state.provinces && PmCb.state.provinces[hid] && effHoldMapId === mapId) {
				const hp = PmCb.getOwnProgress(PmCb.state.provinces[hid]);
				hProgEl.textContent = hp.maxProgress > 0 ? ` (${hp.progress}/${hp.maxProgress})` : '';
			}
		}
		return;
	}
	PmCb.lastStructSig = structSig;

	if (wiz.active) {
		const stepNum = Math.max(1, Math.min(6, Number(wiz.step) || 1));
		const metaStep = PmCb.CALIB_STEPS_META[stepNum] || PmCb.CALIB_STEPS_META[1];
		const propKey = 'p' + stepNum + 'Id';
		const selId = 'pmcb-cal-s' + stepNum;
		const curSectorId = wiz[propKey];
		const targetBanner = PmCb.formatCalibTargetBanner(mapId, curSectorId);
		const errHtml = wiz.errorMsg ? `<div class="pmcb-calib-err">❌ ${wiz.errorMsg}</div>` : '';

		body.innerHTML = `
			<div class="pmcb-card">
				<div class="pmcb-status">${metaStep.title}</div>
				${errHtml}
				<div class="pmcb-sub">${metaStep.hint}</div>
				<div class="pmcb-calib-target">${targetBanner}</div>
				<select class="pmcb-select" id="${selId}">${PmCb.buildSectorOptionsHtml(mapId, curSectorId)}</select>
			</div>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-cal-cancel">✖ Zrušit kalibraci</button>
			<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;
		const sel = document.getElementById(selId);
		if (sel) {
			sel.onchange = () => {
				wiz[propKey] = Number(sel.value) || 0;
				sel.blur();
				PmCb.renderPanel(true);
			};
		}
		document.getElementById('pmcb-cal-cancel').onclick = () => PmCb.cancelCalibWizard();
		return;
	}

	const bp = PmCb.getAttBadgeProps();
	const calCls = hasCalib ? 'ok' : 'err';
	const dimCls = unl ? ' pmcb-dim' : '';
	const emptyMsg = allOpen ? 'Žádný otevřený sektor ani terč v limitu.' : 'Žádný aktivní terč 🎯 na mapě (lze otevřít Útok ručně).';

	const targetsHtml = targets.length === 0
		? `<div class="pmcb-sub">${emptyMsg}</div>`
		: targets.map((t) => {
			const pCls = unl ? 'inf' : (t.penalty <= PmCb.settings.maxPenalty ? 'ok' : (t.penalty < 100 ? 'warn' : 'err'));
			const timeOrProg = t.unlocked ? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO') : PmCb.formatCountdown(t.remainingSec);
			const icon = t.isFocus ? '🎯' : '⚔️';
			const raceBadge = (unl && t.enemyRacing) ? ' 🔥' : '';
			const holdBadge = t.isManualHeld ? ' ✋' : (t.isAllyHeld ? ' 🤝' : (t.isCenterHeld ? ' 🛡️' : ''));
			const rowCls = `pmcb-trow${PmCb.state.activeTargetId === t.id ? ' active' : ''}${t.isHeld ? ' held' : ''}`;
			const holdBtnCls = `pmcb-icon-btn pmcb-hold-btn${t.isManualHeld ? ' held-on' : ''}`;
			const holdBtnTitle = t.isManualHeld
				? `Zrušit trvalé držení před koncem u ${t.short}`
				: `Trvale držet ${t.short} před zavřením v každé točce tohoto CB`;
			return `
				<div class="${rowCls}">
					<span><b>${icon} ${t.short}${raceBadge}${holdBadge}</b>${!t.adjacent ? ' <small>(nesousedí)</small>' : ''}</span>
					<span>
						<span class="pmcb-badge ${pCls}">${t.penalty}%</span>
						<b id="pmcb-cd-${t.id}" style="margin:0 3px;">${timeOrProg}</b>
						<button class="${holdBtnCls}" data-id="${t.id}" title="${holdBtnTitle}">✋</button>
						<button class="pmcb-icon-btn pmcb-test-btn" data-id="${t.id}" title="Otestovat přesun myši na ${t.short}">🔍</button>
						<button class="pmcb-icon-btn pmcb-tune-btn" data-id="${t.id}" title="Doladit pozici ${t.short} (Mezerník / Ctrl+klik)">📌</button>
					</span>
				</div>`;
		}).join('');

	const holdMapList = PmCb.getMapMeta(effHoldMapId) || [];
	const heldSet = {};
	for (const hid of heldIds) heldSet[hid] = true;
	const availHoldOpts = holdMapList
		.filter((s) => !heldSet[s.id])
		.map((s) => `<option value="${s.id}">${s.short} (${s.name.split(': ')[1] || s.name})</option>`)
		.join('');
	const holdChipsHtml = heldIds.length === 0
		? `<div class="pmcb-sub">Žádný vybraný sektor — zavírá všechny do konce.</div>`
		: `<div class="pmcb-hold-chips">${heldIds.map((hid) => {
			const sm = PmCb.getSectorMeta(effHoldMapId, hid);
			const sShort = sm ? sm.short : ('ID ' + hid);
			let progPart = '';
			if (effHoldMapId === mapId && PmCb.state.provinces && PmCb.state.provinces[hid]) {
				const hp = PmCb.getOwnProgress(PmCb.state.provinces[hid]);
				if (hp.maxProgress > 0) progPart = ` (${hp.progress}/${hp.maxProgress})`;
			}
			return `<span class="pmcb-hold-chip" title="${sm ? sm.name : sShort} — nezavírat (stop ${holdMarginVal} před koncem)">✋ ${sShort}<small id="pmcb-hprog-${hid}">${progPart}</small><button class="pmcb-hold-chip-x" data-id="${hid}" title="Odebrat ${sShort} ze seznamu nezavíraných">✖</button></span>`;
		}).join('')}</div>`;
	const holdMapSwitchHtml = !mapId
		? `<button class="pmcb-btn-sec" id="pmcb-btn-hold-map" style="padding:1px 6px;font-size:10.5px;" title="Přepnout mapu pro předběžný výběr sektorů">${effHoldMapId === 'waterfall_archipelago' ? 'Vodopád ⇄' : 'Sopka ⇄'}</button>`
		: '';
	const allyChipsHtml = cbGuilds.length === 0
		? `<div class="pmcb-sub">Cechy se načtou po vstupu do mapy CB (platí jen pro toto kolo CB).</div>`
		: `<div class="pmcb-hold-chips">${cbGuilds.map((g) => {
			const isAl = allyGuildIds.indexOf(g.guildId) >= 0;
			const nTxt = (Array.isArray(g.neighborShorts) && g.neighborShorts.length > 0) ? ` (${g.neighborShorts.join(', ')})` : '';
			const activeStyle = isAl
				? 'border-color:#10b981;background:rgba(16,185,129,0.24);color:#d1fae5;cursor:pointer;'
				: 'opacity:0.82;cursor:pointer;';
			return `<button type="button" class="pmcb-hold-chip pmcb-ally-btn" data-gid="${g.guildId}" style="${activeStyle}" title="Nezavírat okolí domečku ${g.spawnShort || ''} cechu ${g.name}${nTxt} (jen toto kolo CB)">${isAl ? '🤝 ' : '⚪ '}${g.name}${nTxt}</button>`;
		}).join('')}</div>`;

	const campStyle = autoCamps ? 'border-color:#f59e0b;color:#fde68a;background:rgba(217,119,6,0.22);' : '';
	const campModeShort = campMode === 'vp'
		? 'MAX BODY (až 3)'
		: (campMode === 'goods' ? 'ŠETŘIT SURKY (max 2)' : '2× POLNÍ TÁBOR');
	const campBtnText = autoCamps
		? (inLast12h ? `🏰 Oblehy: ${campModeShort} (< 12h)` : `🏰 Oblehy ZAP: ${campModeShort}`)
		: (inLast12h ? '🏰 Oblehy: VYPNUTO (konec CB < 12h)' : '🏰 Oblehy: VYPNUTO (nestaví budovy)');
	const campModeBtnLabel = (typeof PmCb.getCampBuildModeLabel === 'function')
		? PmCb.getCampBuildModeLabel(campMode)
		: '🏰 Klasika (2× Polní tábor)';
	const seasonBadgeHtml = sb.text
		? `<span class="${sb.cls}" id="pmcb-season-badge" title="Zbývající čas do konce aktuálního 11denního kola CB (12h před koncem se oblehy samy vypnou)" style="margin-right:4px;">${sb.text}</span>`
		: '';

	body.innerHTML = `
		<div class="pmcb-row">
			<span class="${bp.cls}" id="pmcb-att-badge" style="cursor:pointer" title="Klikni pro ruční úpravu oslabení">${bp.text}</span>
			<span class="pmcb-sub" id="pmcb-fights-cnt" style="cursor:pointer" title="Klikni pro ruční úpravu dnešních bojů">${fightsLabel}</span>
		</div>
		<div class="pmcb-row">
			<span class="pmcb-sub"><b>${mapName}</b></span>
			<span>
				${seasonBadgeHtml}<span class="pmcb-badge ${calCls}">${hasCalib ? 'Kal. OK' : 'Chybí kal.'}</span>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-copy" title="Zkopírovat kalibraci pro jiný svět">📋</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-paste" title="Vložit kalibraci ze Světa H">📥</button>
			</span>
		</div>
		<div class="pmcb-card"><div class="pmcb-status" id="pmcb-live-status">${PmCb.state.statusText}</div></div>
		<button class="pmcb-btn pmcb-btn-mode${allOpen ? ' active' : ''}" id="pmcb-btn-mode" title="Přepíná mezi bojem na všech otevřených sektorech (terč 🎯 má vždy přednost) a čekáním pouze na terče 🎯">
			${allOpen ? '🗺️ Cíl: VŠECHNY OTEVŘENÉ (🎯 má přednost)' : '🎯 Cíl: JEN TERČE (+ ručně otevřený Útok)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${guardCenter ? ' active' : ''}" id="pmcb-btn-guard-center" title="V oblastech 1 a 2 (užší střed) nezavře sektor, pokud už je celé jeho okolí naše — jakmile soupeř zabere sousední sektor, okamžitě tento sektor doklepne a zavře">
			${guardCenter ? '🛡️ Střed 1–2: HLÍDAT (zavře po útoku soupeře vedle)' : '🛡️ Střed 1–2: NEHLÍDAT (zavírá normálně)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${autoMark20 ? ' active' : ''}" id="pmcb-btn-mark20" title="Automaticky dává terč 🎯 výhradně na sousední 20% sektory (max. 4 nejdřívější sektory dopředu; nikdy nepřepíše stopku 🖐️ jiného velitele) a sám ho sundá při odříznutí nebo zvýšení postihu nad 20 %">
			${autoMark20 ? '🎯 Značit 20% (max 4 dopředu): ZAPNUTO' : '🎯 Značit 20% sektory: VYPNUTO'}
		</button>
		<div class="pmcb-row" style="gap:4px;">
			<button class="pmcb-btn pmcb-btn-mode${autoChatCb ? ' active' : ''}" id="pmcb-btn-chat-cb" style="flex:1;margin:0;" title="5 minut před prvním bojem otevře Centrum zpráv (C) → Cechovní bitvy a vypíše časy zamčených 🎯 20% sektorů (⚔️ červená / 🛡️ modrá, s podpisem 🏹)">
				${autoChatCb ? '📢 Chat CB (5m • 🏹): ZAPNUTO' : '📢 Chat CB (5m před 🎯 20%): VYP'}
			</button>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-chat-now" style="margin:0;padding:5px 8px;" title="Hned otevřít Cechovní bitvy (C) a vypsat aktuální zamčené 🎯 20% sektory">📢 Teď</button>
		</div>
		<button class="pmcb-btn pmcb-btn-unl${unl ? ' active' : ''}" id="pmcb-btn-unl" title="Vypne kontrolu % postihu sektoru i limitu oslabení (pro nízkou zkoušku)">
			${unl ? '♾️ BEZ LIMITŮ ZAPNUTO (nekonečné boje)' : '♾️ Zapnout BEZ LIMITŮ (nízká zkouška)'}
		</button>
		<button class="pmcb-btn pmcb-btn-mode${autoCamps ? ' active' : ''}" id="pmcb-btn-camps" style="${campStyle}" title="Automatická stavba oblehů po bojích (pokladna musí mít >= 80 000 u každé surky; 12h před koncem CB se automaticky vypne)">
			${campBtnText}
		</button>
		<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-camp-mode" title="Přepnout režim výběru budov oblehů (u všech platí stop pod 80 000 surek v pokladně a vypnutí 12 h před koncem CB)">
			⚙️ Režim oblehů: ${campModeBtnLabel}
		</button>
		<div class="pmcb-card">
			<div class="pmcb-row${dimCls}"><span>Max. postih sektoru (%):</span><input type="number" class="pmcb-input" id="pmcb-in-pen" min="0" max="100" step="5" value="${PmCb.settings.maxPenalty}"></div>
			<div class="pmcb-row${dimCls}"><span>Stop při oslabení:</span><input type="number" class="pmcb-input" id="pmcb-in-att" min="1" max="5000" step="5" value="${PmCb.settings.maxAttrition}"></div>
			<div class="pmcb-row"><span>Rezerva před zavřením (vše):</span><input type="number" class="pmcb-input" id="pmcb-in-margin" min="0" max="50" step="1" value="${PmCb.settings.stopMargin}"></div>
			<div class="pmcb-row"><span>Stop po prohrách v řadě:</span><input type="number" class="pmcb-input" id="pmcb-in-loss" min="1" max="15" step="1" value="${PmCb.settings.maxConsecutiveLosses}"></div>
		</div>
		<div class="pmcb-card">
			<div class="pmcb-row"><span title="Zaškrtni spojenecký cech — autopilot nebude zavírat sektory přímo kolem jeho základního domečku (samo skončí s koncem kola CB)"><b>🤝 Spojenci v tomto CB (okolí domečku):</b></span></div>
			${allyChipsHtml}
		</div>
		<div class="pmcb-card">
			<div class="pmcb-row">
				<span><b>✋ Nezavírat v CB:</b> ${holdMapSwitchHtml}</span>
				<span class="pmcb-sub" title="Kolik bojů před koncem zastavit u vybraných sektorů níže">před koncem: <input type="number" class="pmcb-input" id="pmcb-in-hold-margin" min="1" max="100" step="1" value="${holdMarginVal}" style="width:44px;"></span>
			</div>
			<select class="pmcb-select" id="pmcb-hold-add-sel" style="width:100%;">
				<option value="">+ Vyber sektor ze seznamu...</option>
				${availHoldOpts}
			</select>
			${holdChipsHtml}
		</div>
		<div class="pmcb-targets">${targetsHtml}</div>
		<div class="pmcb-row">
			<button class="pmcb-btn ${PmCb.state.armed ? 'pmcb-btn-arm armed' : 'pmcb-btn-arm'}" id="pmcb-btn-toggle" style="flex:1">${PmCb.state.armed ? '⏸ Pozastavit hlídače' : '▶ Zapnout hlídače (pro F9)'}</button>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-calib" title="6bodová kalibrace aktuální mapy přes všechny 4 rohy">🎯 Kalibrovat</button>
		</div>
		<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;

	document.getElementById('pmcb-att-badge').onclick = () => {
		PmCb.touchPanelActivity(false);
		const val = window.prompt('Zadej své aktuální oslabení v CB:', PmCb.state.attrition !== null ? String(PmCb.state.attrition) : '0');
		PmCb.touchPanelActivity(false);
		if (val !== null && val.trim() !== '' && Number.isFinite(Number(val))) {
			PmCb.state.attrition = Math.max(0, Math.round(Number(val)));
			PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
		}
	};
	document.getElementById('pmcb-fights-cnt').onclick = () => {
		PmCb.touchPanelActivity(false);
		if (typeof PmCb.rolloverDayIfNeeded === 'function') PmCb.rolloverDayIfNeeded();
		const val = window.prompt('Zadej dnešní počet bojů v CB:', String(PmCb.state.sessionFights || 0));
		PmCb.touchPanelActivity(false);
		if (val !== null && val.trim() !== '' && Number.isFinite(Number(val))) {
			const cleanVal = Math.max(0, Math.round(Number(val)));
			PmCb.state.sessionFights = cleanVal;
			if (typeof PmCb.state.seasonFights === 'number' && Number.isFinite(PmCb.state.seasonFights)) {
				if (PmCb.state.seasonFights < cleanVal) {
					PmCb.state.seasonFights = cleanVal;
				}
				PmCb.state.dayStartSeasonFights = PmCb.state.seasonFights - cleanVal;
			}
			PmCb.state.manualFightsStamp = Date.now();
			if (typeof PmCb.saveFightStats === 'function') PmCb.saveFightStats();
			PmCb.renderPanel(true);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
	};
	document.getElementById('pmcb-btn-cal-copy').onclick = () => { PmCb.touchPanelActivity(false); PmCb.handleCopyCalib(); };
	document.getElementById('pmcb-btn-cal-paste').onclick = () => { PmCb.touchPanelActivity(false); PmCb.handlePasteCalib(); };
	document.getElementById('pmcb-btn-mode').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleFightUnmarked(); };
	const guardCenterBtn = document.getElementById('pmcb-btn-guard-center');
	if (guardCenterBtn) {
		guardCenterBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleGuardCenterRings === 'function') PmCb.toggleGuardCenterRings();
		};
	}
	const mark20Btn = document.getElementById('pmcb-btn-mark20');
	if (mark20Btn) {
		mark20Btn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAutoMarkTarget20 === 'function') PmCb.toggleAutoMarkTarget20();
		};
	}
	const chatCbBtn = document.getElementById('pmcb-btn-chat-cb');
	if (chatCbBtn) {
		chatCbBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAutoAnnounceCbChat === 'function') PmCb.toggleAutoAnnounceCbChat();
		};
	}
	const chatNowBtn = document.getElementById('pmcb-btn-chat-now');
	if (chatNowBtn) {
		chatNowBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.triggerManualCbChatAnnounce === 'function') PmCb.triggerManualCbChatAnnounce(false);
		};
	}
	document.getElementById('pmcb-btn-unl').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleIgnoreLimits(); };
	document.getElementById('pmcb-btn-camps').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleAutoBuildCamps(); };
	const campModeBtn = document.getElementById('pmcb-btn-camp-mode');
	if (campModeBtn) {
		campModeBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.cycleCampBuildMode === 'function') PmCb.cycleCampBuildMode();
		};
	}

	document.getElementById('pmcb-in-pen').onchange = (e) => {
		PmCb.settings.maxPenalty = Math.max(0, Math.min(100, Number(e.target.value) || 20));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-att').onchange = (e) => {
		PmCb.settings.maxAttrition = Math.max(1, Math.min(5000, Number(e.target.value) || 40));
		if (
			PmCb.state.phase === 'STOPPED' &&
			String(PmCb.state.stopReason).startsWith('OSLABENI') &&
			(PmCb.state.attrition === null || PmCb.state.attrition < PmCb.settings.maxAttrition || PmCb.settings.autoBuildCamps)
		) {
			PmCb.state.armed = true;
			PmCb.state.userPaused = false;
			PmCb.state.stopReason = '';
			PmCb.state.phase = 'SCANNING';
		}
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-margin').onchange = (e) => {
		PmCb.settings.stopMargin = Math.max(0, Math.min(100, Number(e.target.value) || 0));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-loss').onchange = (e) => {
		PmCb.settings.maxConsecutiveLosses = Math.max(1, Math.min(15, Math.round(Number(e.target.value) || 3)));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	const holdMarginIn = document.getElementById('pmcb-in-hold-margin');
	if (holdMarginIn) {
		holdMarginIn.onchange = (e) => {
			PmCb.settings.holdStopMargin = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 5)));
			PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		};
	}
	const holdAddSel = document.getElementById('pmcb-hold-add-sel');
	if (holdAddSel) {
		holdAddSel.onmousedown = () => PmCb.touchPanelActivity(true);
		holdAddSel.onchange = (e) => {
			const val = e.target.value;
			e.target.value = '';
			try { e.target.blur(); } catch (_) {}
			PmCb.touchPanelActivity(false);
			if (val !== '' && Number.isFinite(Number(val))) {
				PmCb.addHeldSector(Number(val), effHoldMapId);
			}
		};
	}
	const holdMapBtn = document.getElementById('pmcb-btn-hold-map');
	if (holdMapBtn) {
		holdMapBtn.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.settings.holdPreviewMapId = (effHoldMapId === 'volcano_archipelago')
				? 'waterfall_archipelago'
				: 'volcano_archipelago';
			PmCb.saveSettings();
			PmCb.renderPanel(true);
		};
	}
	body.querySelectorAll('.pmcb-hold-chip-x').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.removeHeldSector(Number(b.dataset.id) || 0, effHoldMapId);
		};
	});
	body.querySelectorAll('.pmcb-ally-btn').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			if (typeof PmCb.toggleAllyGuild === 'function') {
				PmCb.toggleAllyGuild(Number(b.dataset.gid) || 0);
			}
		};
	});
	body.querySelectorAll('.pmcb-hold-btn').forEach((b) => {
		b.onclick = () => {
			PmCb.touchPanelActivity(false);
			PmCb.toggleHeldSector(Number(b.dataset.id) || 0, effHoldMapId);
		};
	});
	document.getElementById('pmcb-btn-toggle').onclick = () => { PmCb.touchPanelActivity(false); PmCb.toggleArmed(); };
	document.getElementById('pmcb-btn-calib').onclick = () => { PmCb.touchPanelActivity(false); PmCb.startCalibWizard(); };

	body.querySelectorAll('.pmcb-test-btn').forEach((b) => { b.onclick = () => { PmCb.touchPanelActivity(false); PmCb.triggerSectorTestMove(Number(b.dataset.id) || 0); }; });
	body.querySelectorAll('.pmcb-tune-btn').forEach((b) => { b.onclick = () => { PmCb.touchPanelActivity(false); PmCb.startFineTuneSector(Number(b.dataset.id) || 0); }; });
};

PmCb.boot = function () {
	if (PmCb._booted) return;
	PmCb._booted = true;
	window.addEventListener('pointermove', PmCb.onGlobalPointerMove, { capture: true, passive: true });
	window.addEventListener('pointerdown', PmCb.onGlobalPointerDown, { capture: true, passive: true });
	window.addEventListener('pointerup', PmCb.onGlobalPointerUp, { capture: true, passive: true });
	window.addEventListener('keydown', PmCb.onGlobalKeyDown, { capture: true });
	window.addEventListener('mouseout', (ev) => {
		if (!ev.relatedTarget) PmCb.lastPointerInPanel = false;
	}, { passive: true });
	window.addEventListener('blur', () => {
		PmCb.lastPointerInPanel = false;
		PmCb._panelDragging = false;
	}, { passive: true });

	const hookTimer = setInterval(() => { if (PmCb.attachProxyHooks()) clearInterval(hookTimer); }, 120);
	PmCb.attachProxyHooks();

	setInterval(() => {
		if (!PmCb._hooksAttached) PmCb.attachProxyHooks();
		PmCb.syncFromForgeHammerGlobals();
		if (PmCb.state.activeMap === 'gg') {
			PmCb.evaluateAutopilot();
			PmCb.checkPanelAutoMinimize();
			PmCb.renderPanel(false);
		}
	}, 100);
};

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', () => PmCb.boot());
} else {
	PmCb.boot();
}
