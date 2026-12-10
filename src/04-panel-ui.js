// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.fineTuneTargetId = null;
PmCb.lastPointerInPanel = false;
PmCb._ctrlClickStart = null;

PmCb.buildSectorOptionsHtml = function (mapId, selectedId) {
	const list = PmCb.getMapMeta(mapId) || [];
	return list.map((s) => `<option value="${s.id}"${s.id === Number(selectedId) ? ' selected' : ''}>${s.short} (${s.name.split(': ')[1] || s.name})</option>`).join('');
};

PmCb.startCalibWizard = function () {
	const mapId = PmCb.state.mapId;
	if (!mapId) return;
	const defs = (mapId === 'waterfall_archipelago') ? { p1Id: 34, p2Id: 20, p3Id: 26 } : PmCb.getDefaultCalibSectors(mapId);
	PmCb.fineTuneTargetId = null;
	PmCb._ctrlClickStart = null;
	PmCb.state.armed = false;
	PmCb.state.calibWizard = {
		active: true, step: 1, mapId: mapId,
		p1Id: defs.p1Id, p2Id: defs.p2Id, p3Id: defs.p3Id,
		pt1: null, pt2: null, pt3: null
	};
	PmCb.setTitleCommand('CALIB:1:LT');
	PmCb.renderPanel(true);
};

PmCb.cancelCalibWizard = function () {
	PmCb.state.calibWizard.active = false;
	PmCb._ctrlClickStart = null;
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
		PmCb.state.statusText = 'Nejprve nakalibruj mapu (3 body), pak lze doladit sektor.';
		PmCb.renderPanel();
		return;
	}
	PmCb.triggerSectorTestMove(provId);
	PmCb.fineTuneTargetId = Number(provId) || 0;
	const meta = PmCb.getSectorMeta(mapId, PmCb.fineTuneTargetId);
	PmCb.state.statusText = `📌 Po přesunu najeď na štítek ${meta ? meta.short : provId} a stiskni MEZERNÍK (nebo Ctrl+klik)`;
	PmCb.renderPanel();
};

PmCb.recordCalibrationOrTunePoint = function (pt) {
	if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;

	if (PmCb.fineTuneTargetId !== null && PmCb.state.mapId) {
		const pid = PmCb.fineTuneTargetId;
		PmCb.fineTuneTargetId = null;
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
	PmCb.playTone('calib');

	if (wiz.step === 1) {
		wiz.pt1 = cleanPt; wiz.step = 2;
		PmCb.setTitleCommand('CALIB:2:ESC');
		PmCb.renderPanel(true);
	} else if (wiz.step === 2) {
		wiz.pt2 = cleanPt; wiz.step = 3;
		PmCb.setTitleCommand('CALIB:3:RB');
		PmCb.renderPanel(true);
	} else if (wiz.step === 3) {
		wiz.pt3 = cleanPt;
		const res = PmCb.computeCalibrationFrom3Points(wiz.mapId, wiz.p1Id, wiz.pt1, wiz.p2Id, wiz.pt2, wiz.p3Id, wiz.pt3);
		if (!res.ok) {
			PmCb.state.statusText = '❌ ' + res.error;
			wiz.step = 1;
			PmCb.setTitleCommand('CALIB:1:LT');
			PmCb.renderPanel(true);
			return;
		}
		wiz.active = false;
		PmCb.playTone('start');
		PmCb.setTitleCommand('CALIB:DONE');
		PmCb.state.statusText = `✅ Kalibrace uložena pro ${PmCb.MAP_LABELS[wiz.mapId] || wiz.mapId}`;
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
};

PmCb.onGlobalPointerDown = function (e) {
	PmCb.onGlobalPointerMove(e);
	const panel = document.getElementById('pm-cb-panel');
	if (panel && panel.contains(e.target)) { PmCb._ctrlClickStart = null; return; }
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

	const maxLeft = Math.max(10, (window.innerWidth || 1920) - 328);
	const maxTop = Math.max(10, (window.innerHeight || 945) - 120);
	panel.style.left = Math.max(6, Math.min(maxLeft, PmCb.settings.panelPos.left)) + 'px';
	panel.style.top = Math.max(6, Math.min(maxTop, PmCb.settings.panelPos.top)) + 'px';
	panel.innerHTML = `
		<div class="pmcb-head" id="pmcb-drag-handle">
			<div class="pmcb-head-left"><span class="pmcb-dot" id="pmcb-dot"></span><span id="pmcb-head-title">🛡️ PM CB Štít</span></div>
			<div>
				<button class="pmcb-icon-btn" id="pmcb-btn-sound" title="Zvuky zap/vyp">🔊</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-min" title="Minimalizovat">—</button>
			</div>
		</div>
		<div class="pmcb-body" id="pmcb-body"></div>`;
	document.body.appendChild(panel);

	const handle = document.getElementById('pmcb-drag-handle');
	let drag = null;
	handle.addEventListener('mousedown', (ev) => {
		if (ev.target.closest('button')) return;
		const rect = panel.getBoundingClientRect();
		drag = { startX: ev.clientX, startY: ev.clientY, origL: rect.left, origT: rect.top };
		ev.preventDefault();
	});
	window.addEventListener('mousemove', (ev) => {
		if (!drag) return;
		const nl = Math.max(4, Math.min((window.innerWidth || 1920) - 80, drag.origL + (ev.clientX - drag.startX)));
		const nt = Math.max(4, Math.min((window.innerHeight || 945) - 44, drag.origT + (ev.clientY - drag.startY)));
		panel.style.left = Math.round(nl) + 'px';
		panel.style.top = Math.round(nt) + 'px';
	});
	window.addEventListener('mouseup', () => {
		if (!drag) return;
		PmCb.settings.panelPos = { left: parseInt(panel.style.left, 10) || 16, top: parseInt(panel.style.top, 10) || 68 };
		PmCb.saveSettings(); drag = null;
	});
	document.getElementById('pmcb-btn-sound').onclick = () => {
		PmCb.settings.soundEnabled = !PmCb.settings.soundEnabled;
		PmCb.saveSettings(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-btn-min').onclick = () => {
		PmCb.settings.panelMinimized = !PmCb.settings.panelMinimized;
		panel.classList.toggle('pmcb-minimized', PmCb.settings.panelMinimized);
		PmCb.saveSettings(); PmCb.renderPanel(true);
	};
	return panel;
};

PmCb.updatePanelVisibility = function () {
	const panel = PmCb.ensurePanelDom();
	panel.style.display = (PmCb.state.activeMap === 'gg') ? 'block' : 'none';
};

PmCb.lastStructSig = '';

PmCb.getAttBadgeProps = function () {
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	if (PmCb.settings.ignoreLimits) return { text: `Oslabení: ${attTxt} / ∞`, cls: 'pmcb-badge inf' };
	const isOver = (PmCb.state.attrition !== null && PmCb.state.attrition >= PmCb.settings.maxAttrition);
	return { text: `Oslabení: ${attTxt} / ${PmCb.settings.maxAttrition}`, cls: 'pmcb-badge ' + (isOver ? 'err' : 'ok') };
};

PmCb.renderPanel = function (forceRebuild) {
	if (PmCb.state.activeMap !== 'gg') return;
	const panel = PmCb.ensurePanelDom();
	panel.style.display = 'block';

	const dot = document.getElementById('pmcb-dot');
	const sndBtn = document.getElementById('pmcb-btn-sound');
	const minBtn = document.getElementById('pmcb-btn-min');
	if (sndBtn) sndBtn.textContent = PmCb.settings.soundEnabled ? '🔊' : '🔇';
	if (minBtn) minBtn.textContent = PmCb.settings.panelMinimized ? '▢' : '—';

	const isActivePhase = (PmCb.state.phase === 'FIGHT' || PmCb.state.phase === 'OPEN' || PmCb.state.phase === 'PREP');
	let dotCls = 'pmcb-dot';
	if (PmCb.state.phase === 'STOPPED') dotCls += ' err';
	else if (PmCb.state.armed && PmCb.settings.ignoreLimits && isActivePhase) dotCls += ' inf';
	else if (PmCb.state.armed && isActivePhase) dotCls += ' ok';
	else if (PmCb.state.armed) dotCls += ' warn';
	if (dot) dot.className = dotCls;

	const headTitle = document.getElementById('pmcb-head-title');
	const attTxt = PmCb.state.attrition !== null ? PmCb.state.attrition : '?';
	const trialTxt = PmCb.state.activeTrial !== null ? ` • Zk. ${PmCb.state.activeTrial}` : '';
	const limShort = PmCb.settings.ignoreLimits ? '∞' : PmCb.settings.maxAttrition;
	if (headTitle) {
		headTitle.textContent = PmCb.settings.panelMinimized
			? `🛡️ ${PmCb.worldInfo.letter} • Osl. ${attTxt}/${limShort}`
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

	const structSig = JSON.stringify({
		w: wiz.active ? wiz.step : 0, p1: wiz.p1Id, p2: wiz.p2Id, p3: wiz.p3Id,
		m: mapId, c: hasCalib, a: PmCb.state.armed, ph: PmCb.state.phase,
		act: PmCb.state.activeTargetId, ft: PmCb.fineTuneTargetId,
		unl: unl, ao: allOpen, tr: PmCb.state.activeTrial,
		tIds: targets.map((t) => `${t.id}:${t.isFocus}:${t.eligibleNow}:${t.penalty}:${t.unlocked}`)
	});

	const fightsLabel = PmCb.state.sessionLosses > 0
		? `Bojů: ${PmCb.state.sessionFights} (prohry ${PmCb.state.consecutiveLosses}/${PmCb.settings.maxConsecutiveLosses})`
		: `Bojů: ${PmCb.state.sessionFights}`;

	if (!forceRebuild && structSig === PmCb.lastStructSig) {
		const stEl = document.getElementById('pmcb-live-status');
		if (stEl) stEl.textContent = PmCb.state.statusText;
		const attEl = document.getElementById('pmcb-att-badge');
		if (attEl) { const bp = PmCb.getAttBadgeProps(); attEl.textContent = bp.text; attEl.className = bp.cls; }
		const fEl = document.getElementById('pmcb-fights-cnt');
		if (fEl) fEl.textContent = fightsLabel;
		for (const t of targets) {
			const cdEl = document.getElementById(`pmcb-cd-${t.id}`);
			if (cdEl) cdEl.textContent = t.unlocked ? (t.maxProgress > 0 ? `${t.progress}/${t.maxProgress}` : 'OTEVŘENO') : PmCb.formatCountdown(t.remainingSec);
		}
		return;
	}
	PmCb.lastStructSig = structSig;

	if (wiz.active) {
		const stepInfo = wiz.step === 1
			? { title: 'Krok 1/3 — Horní-levý doraz (LT)', selId: 'pmcb-cal-s1', cur: wiz.p1Id, hint: 'Nech AHK (F8) nebo myší dotáhni mapu na horní-levý doraz. Najeď na štítek sektoru a stiskni MEZERNÍK (nebo Ctrl + klik):' }
			: wiz.step === 2
			? { title: 'Krok 2/3 — Druhý bod v téže poloze (LT)', selId: 'pmcb-cal-s2', cur: wiz.p2Id, hint: 'Nech mapu v horním-levém dorazu! Najeď na štítek druhého sektoru a stiskni MEZERNÍK (nebo Ctrl + klik):' }
			: { title: 'Krok 3/3 — Dolní-pravý doraz (RB)', selId: 'pmcb-cal-s3', cur: wiz.p3Id, hint: 'AHK přetáhne mapu na dolní-pravý doraz (nebo ji dotáhni myší). Najeď na třetí sektor a stiskni MEZERNÍK (nebo Ctrl + klik):' };

		body.innerHTML = `
			<div class="pmcb-card">
				<div class="pmcb-status">${stepInfo.title}</div>
				<div class="pmcb-sub">${stepInfo.hint}</div>
				<select class="pmcb-select" id="${stepInfo.selId}">${PmCb.buildSectorOptionsHtml(mapId, stepInfo.cur)}</select>
			</div>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-cal-cancel">✖ Zrušit kalibraci</button>
			<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;
		const sel = document.getElementById(stepInfo.selId);
		if (sel) {
			sel.onchange = () => {
				const v = Number(sel.value) || 0;
				if (wiz.step === 1) wiz.p1Id = v; else if (wiz.step === 2) wiz.p2Id = v; else wiz.p3Id = v;
				sel.blur();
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
			return `
				<div class="pmcb-trow${PmCb.state.activeTargetId === t.id ? ' active' : ''}">
					<span><b>${icon} ${t.short}</b>${!t.adjacent ? ' <small>(nesousedí)</small>' : ''}</span>
					<span>
						<span class="pmcb-badge ${pCls}">${t.penalty}%</span>
						<b id="pmcb-cd-${t.id}" style="margin:0 4px;">${timeOrProg}</b>
						<button class="pmcb-icon-btn pmcb-test-btn" data-id="${t.id}" title="Otestovat přesun myši na ${t.short}">🔍</button>
						<button class="pmcb-icon-btn pmcb-tune-btn" data-id="${t.id}" title="Doladit pozici ${t.short} (Mezerník / Ctrl+klik)">📌</button>
					</span>
				</div>`;
		}).join('');

	body.innerHTML = `
		<div class="pmcb-row">
			<span class="${bp.cls}" id="pmcb-att-badge" style="cursor:pointer" title="Klikni pro ruční úpravu oslabení">${bp.text}</span>
			<span class="pmcb-sub" id="pmcb-fights-cnt">${fightsLabel}</span>
		</div>
		<div class="pmcb-row">
			<span class="pmcb-sub"><b>${mapName}</b></span>
			<span>
				<span class="pmcb-badge ${calCls}">${hasCalib ? 'Kalibrace OK' : 'Chybí kal.'}</span>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-copy" title="Zkopírovat kalibraci pro jiný svět">📋</button>
				<button class="pmcb-icon-btn" id="pmcb-btn-cal-paste" title="Vložit kalibraci ze Světa H">📥</button>
			</span>
		</div>
		<div class="pmcb-card"><div class="pmcb-status" id="pmcb-live-status">${PmCb.state.statusText}</div></div>
		<button class="pmcb-btn pmcb-btn-mode${allOpen ? ' active' : ''}" id="pmcb-btn-mode" title="Přepíná mezi bojem na všech otevřených sektorech (terč 🎯 má vždy přednost) a čekáním pouze na terče 🎯">
			${allOpen ? '🗺️ Cíl: VŠECHNY OTEVŘENÉ (🎯 má přednost)' : '🎯 Cíl: JEN TERČE (+ ručně otevřený Útok)'}
		</button>
		<button class="pmcb-btn pmcb-btn-unl${unl ? ' active' : ''}" id="pmcb-btn-unl" title="Vypne kontrolu % postihu sektoru i limitu oslabení (pro nízkou zkoušku)">
			${unl ? '♾️ BEZ LIMITŮ ZAPNUTO (nekonečné boje)' : '♾️ Zapnout BEZ LIMITŮ (nízká zkouška)'}
		</button>
		<div class="pmcb-card">
			<div class="pmcb-row${dimCls}"><span>Max. postih sektoru (%):</span><input type="number" class="pmcb-input" id="pmcb-in-pen" min="0" max="100" step="5" value="${PmCb.settings.maxPenalty}"></div>
			<div class="pmcb-row${dimCls}"><span>Stop při oslabení:</span><input type="number" class="pmcb-input" id="pmcb-in-att" min="1" max="1000" step="5" value="${PmCb.settings.maxAttrition}"></div>
			<div class="pmcb-row"><span>Rezerva před zavřením:</span><input type="number" class="pmcb-input" id="pmcb-in-margin" min="0" max="50" step="1" value="${PmCb.settings.stopMargin}"></div>
			<div class="pmcb-row"><span>Stop po prohrách v řadě:</span><input type="number" class="pmcb-input" id="pmcb-in-loss" min="1" max="15" step="1" value="${PmCb.settings.maxConsecutiveLosses}"></div>
		</div>
		<div class="pmcb-targets">${targetsHtml}</div>
		<div class="pmcb-row">
			<button class="pmcb-btn ${PmCb.state.armed ? 'pmcb-btn-arm armed' : 'pmcb-btn-arm'}" id="pmcb-btn-toggle" style="flex:1">${PmCb.state.armed ? '⏸ Pozastavit hlídače' : '▶ Zapnout hlídače (pro F9)'}</button>
			<button class="pmcb-btn pmcb-btn-sec" id="pmcb-btn-calib" title="3bodová kalibrace aktuální mapy">🎯 Kalibrovat</button>
		</div>
		<div class="pmcb-foot">${PmCb.COPYRIGHT}</div>`;

	document.getElementById('pmcb-att-badge').onclick = () => {
		const val = window.prompt('Zadej své aktuální oslabení v CB:', PmCb.state.attrition !== null ? String(PmCb.state.attrition) : '0');
		if (val !== null && val.trim() !== '' && Number.isFinite(Number(val))) {
			PmCb.state.attrition = Math.max(0, Math.round(Number(val)));
			PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
		}
	};
	document.getElementById('pmcb-btn-cal-copy').onclick = () => PmCb.handleCopyCalib();
	document.getElementById('pmcb-btn-cal-paste').onclick = () => PmCb.handlePasteCalib();
	document.getElementById('pmcb-btn-mode').onclick = () => PmCb.toggleFightUnmarked();
	document.getElementById('pmcb-btn-unl').onclick = () => PmCb.toggleIgnoreLimits();

	document.getElementById('pmcb-in-pen').onchange = (e) => {
		PmCb.settings.maxPenalty = Math.max(0, Math.min(100, Number(e.target.value) || 20));
		PmCb.saveSettings(); PmCb.evaluateAutopilot(); PmCb.renderPanel(true);
	};
	document.getElementById('pmcb-in-att').onchange = (e) => {
		PmCb.settings.maxAttrition = Math.max(1, Math.min(1000, Number(e.target.value) || 40));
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
	document.getElementById('pmcb-btn-toggle').onclick = () => PmCb.toggleArmed();
	document.getElementById('pmcb-btn-calib').onclick = () => PmCb.startCalibWizard();

	body.querySelectorAll('.pmcb-test-btn').forEach((b) => { b.onclick = () => PmCb.triggerSectorTestMove(Number(b.dataset.id) || 0); });
	body.querySelectorAll('.pmcb-tune-btn').forEach((b) => { b.onclick = () => PmCb.startFineTuneSector(Number(b.dataset.id) || 0); });
};

PmCb.boot = function () {
	if (PmCb._booted) return;
	PmCb._booted = true;
	window.addEventListener('pointermove', PmCb.onGlobalPointerMove, { capture: true, passive: true });
	window.addEventListener('pointerdown', PmCb.onGlobalPointerDown, { capture: true, passive: true });
	window.addEventListener('pointerup', PmCb.onGlobalPointerUp, { capture: true, passive: true });
	window.addEventListener('keydown', PmCb.onGlobalKeyDown, { capture: true });

	const hookTimer = setInterval(() => { if (PmCb.attachProxyHooks()) clearInterval(hookTimer); }, 120);
	PmCb.attachProxyHooks();

	setInterval(() => {
		if (!PmCb._hooksAttached) PmCb.attachProxyHooks();
		PmCb.syncFromForgeHammerGlobals();
		if (PmCb.state.activeMap === 'gg') {
			PmCb.evaluateAutopilot();
			PmCb.renderPanel(false);
		}
	}, 100);
};

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', () => PmCb.boot());
} else {
	PmCb.boot();
}
