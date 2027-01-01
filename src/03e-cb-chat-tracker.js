// STAVITEL_JS_APP: PmCbStit
// STAVITEL_JS_OUT: pm-cb-stit.js

var PmCb = globalThis.__PmCbStit || (globalThis.__PmCbStit = {});

PmCb.CB_CHAT_STORE_KEY = 'PmCbStit.CbChatAnnounce.v1';
PmCb.CB_CHAT_LEAD_MAX_SEC = 310;
PmCb.CB_CHAT_LEAD_MIN_SEC = 42;
PmCb.CB_CHAT_AUTO_MIN_GAP_MS = 7 * 60 * 1000;
PmCb.CB_CHAT_SIGNATURE_EMOJI = '\uD83C\uDFF9';
PmCb.CB_CHAT_ATTACK_EMOJI = '\u2694\uFE0F';
PmCb.CB_CHAT_DEFENSE_EMOJI = '\uD83D\uDEE1\uFE0F';

PmCb.ensureCbChatContainers = function () {
	const st = PmCb.state;
	if (!st) return null;
	if (!st.cbChat || typeof st.cbChat !== 'object') {
		st.cbChat = {
			roundKey: '',
			announcedLocks: {},
			lastAutoPostAt: 0,
			cooldownUntil: 0,
			manualForceUntil: 0,
			manualReqStamp: 0,
			convMetaById: {},
			overviewStamp: 0,
			activeCategory: '',
			visibleCount: 0,
			cbRowIndex: -1,
			cbConvId: 0,
			cbTitle: '',
			openConvStamp: 0,
			isCbThreadOpen: false,
			openConvId: 0,
			openConvTitle: '',
			lastSentStamp: 0
		};
	}
	return st.cbChat;
};

PmCb.loadCbChatState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	try {
		const raw = localStorage.getItem(PmCb.CB_CHAT_STORE_KEY);
		if (!raw) {
			cs.roundKey = curRk;
			return;
		}
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || (curRk && parsed.roundKey && parsed.roundKey !== curRk)) {
			cs.roundKey = curRk;
			cs.announcedLocks = {};
			cs.lastAutoPostAt = 0;
			return;
		}
		cs.roundKey = parsed.roundKey || curRk;
		cs.lastAutoPostAt = Number(parsed.lastAutoPostAt) || 0;
		const cleanLocks = {};
		if (parsed.announcedLocks && typeof parsed.announcedLocks === 'object') {
			for (const [k, v] of Object.entries(parsed.announcedLocks)) {
				const pid = Number(k);
				const lockSec = Number(v);
				if (Number.isInteger(pid) && pid >= 0 && pid <= 120 && Number.isFinite(lockSec) && lockSec > 0) {
					cleanLocks[pid] = Math.round(lockSec);
				}
			}
		}
		cs.announcedLocks = cleanLocks;
	} catch (_) {
		cs.roundKey = curRk;
	}
};

PmCb.saveCbChatState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const curRk = (typeof PmCb.getCurrentRoundKey === 'function') ? PmCb.getCurrentRoundKey() : '';
	if (curRk && cs.roundKey && cs.roundKey !== curRk) {
		cs.announcedLocks = {};
		cs.lastAutoPostAt = 0;
	}
	cs.roundKey = curRk;
	try {
		localStorage.setItem(PmCb.CB_CHAT_STORE_KEY, JSON.stringify({
			roundKey: curRk,
			announcedLocks: cs.announcedLocks,
			lastAutoPostAt: cs.lastAutoPostAt
		}));
	} catch (_) {}
};

PmCb.clearCbChatRoundState = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	cs.announcedLocks = {};
	cs.lastAutoPostAt = 0;
	cs.cooldownUntil = 0;
	cs.manualForceUntil = 0;
	PmCb.saveCbChatState();
};

PmCb.normalizeChatTextPlain = function (raw) {
	return String(raw || '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
};

PmCb.isCbBattleThreadTitle = function (rawTitle) {
	const norm = PmCb.normalizeChatTextPlain(rawTitle);
	return Boolean(norm && /\bcechovni\s+bit(?:vy|ev|va|vach)?\b/.test(norm));
};

PmCb.extractConvCategoryKind = function (rawVal) {
	const rawStr = (rawVal && typeof rawVal === 'object')
		? String(rawVal.value ?? rawVal.type ?? rawVal.name ?? rawVal.id ?? '')
		: String(rawVal ?? '');
	const low = rawStr.trim().toLowerCase();
	if (low === 'guild' || low === 'clan') return 'guild';
	if (low === 'social') return 'social';
	if (low === 'official' || low === 'system' || low === 'announcements') return 'official';
	if (low === 'private' || low === 'direct') return 'private';
	return '';
};

PmCb.seedCbChatFromForgeHammer = function () {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	try {
		const fh = (typeof FH !== 'undefined') ? FH : window.FH;
		const sources = [];
		if (fh && Array.isArray(fh.Main?.Conversations)) sources.push(fh.Main.Conversations);
		if (fh && fh.Storage && typeof fh.Storage.getItem === 'function') {
			const raw = fh.Storage.getItem('ConversationsHeaders');
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) sources.push(parsed);
			}
		}
		for (const list of sources) {
			for (const item of list) {
				if (!item || typeof item !== 'object' || item.id === '__lastCleanup') continue;
				const cid = parseInt(item.id, 10);
				if (!cid || Number.isNaN(cid)) continue;
				const kind = PmCb.extractConvCategoryKind(item.type ?? item.category);
				const title = String(item.title || '').trim();
				const prev = cs.convMetaById[cid] || {};
				cs.convMetaById[cid] = {
					type: kind || prev.type || '',
					title: title || prev.title || ''
				};
			}
		}
	} catch (_) {}
};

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

PmCb.absorbAnnouncedTargetsFromMessages = function (rawMessages) {
	const cs = PmCb.ensureCbChatContainers();
	const st = PmCb.state;
	if (!cs || !st || !Array.isArray(rawMessages) || rawMessages.length === 0) return false;

	const firstId = parseInt(rawMessages[0]?.id, 10) || 0;
	const lastId = parseInt(rawMessages[rawMessages.length - 1]?.id, 10) || 0;
	const newestFirst = rawMessages.length > 1 && (firstId > lastId || (firstId === 0 && lastId === 0));
	const recent = newestFirst ? rawMessages.slice(0, 10) : rawMessages.slice(-10);
	const nowSec = (typeof PmCb.getAccurateNowSec === 'function') ? PmCb.getAccurateNowSec() : (Date.now() / 1000);
	const lineRe = /\b([01]?\d|2[0-3]):([0-5]\d)\b[^\n\rA-Za-z0-9]{0,16}\b([A-FX][1-5](?::?[A-Z])?)\b/gi;
	const foundEntries = [];

	for (const msg of recent) {
		if (!msg || typeof msg !== 'object') continue;
		const rawTs = Number(msg.createdAt ?? msg.timestamp ?? msg.sentAt ?? msg.date ?? 0);
		if (Number.isFinite(rawTs) && rawTs > 1700000000) {
			const msgSec = rawTs > 1e12 ? (rawTs / 1000) : rawTs;
			if ((nowSec - msgSec) > 3.5 * 3600) continue;
		}
		const txt = String(msg.text ?? '');
		if (!txt) continue;
		lineRe.lastIndex = 0;
		let m;
		while ((m = lineRe.exec(txt)) !== null) {
			const codeNorm = PmCb.normalizeSectorTokenForChat(m[3]);
			if (codeNorm) foundEntries.push({ mins: (Number(m[1]) || 0) * 60 + (Number(m[2]) || 0), codeNorm });
		}
	}
	if (foundEntries.length === 0) return false;

	let dirty = false;
	for (const prov of Object.values(st.provinces || {})) {
		if (!prov || !prov.lockedUntil || prov.lockedUntil <= nowSec) continue;
		const parts = PmCb.formatProvinceUnlockHhMm(prov.lockedUntil).split(':');
		if (parts.length !== 2) continue;
		const pMins = (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
		for (const item of foundEntries) {
			if (!PmCb.doesChatTokenMatchProvince(item.codeNorm, prov)) continue;
			let diff = Math.abs(pMins - item.mins);
			if (diff > 720) diff = 1440 - diff;
			if (diff <= 3 && Math.abs((Number(cs.announcedLocks[prov.id]) || 0) - prov.lockedUntil) > 30) {
				cs.announcedLocks[prov.id] = Math.round(prov.lockedUntil);
				dirty = true;
				break;
			}
		}
	}
	if (dirty) PmCb.saveCbChatState();
	return dirty;
};

PmCb.handleConversationServiceEvent = function (data, postData, isWs) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs || !data) return;
	PmCb.seedCbChatFromForgeHammer();

	const m = String(data.requestMethod || '');
	const resp = (data.responseData !== undefined) ? data.responseData : (isWs ? data : null);
	if (!m) return;

	let reqArgs = Array.isArray(data.requestData) ? data.requestData : null;
	if (!reqArgs && postData) {
		const reqList = Array.isArray(postData) ? postData : [postData];
		const match = reqList.find((r) => r && r.requestClass === 'ConversationService' && r.requestMethod === m);
		if (match && Array.isArray(match.requestData)) reqArgs = match.requestData;
	}

	if (m === 'getOverview' || m === 'getOverviewForCategory' || m === 'getCategory' || m === 'getTeasers') {
		if (!resp || typeof resp !== 'object') return;
		let activeKind = PmCb.extractConvCategoryKind(reqArgs && reqArgs[0]);
		let visibleTeasers = null;

		if (resp.category && typeof resp.category === 'object' && Array.isArray(resp.category.teasers)) {
			activeKind = PmCb.extractConvCategoryKind(resp.category.type ?? resp.category.category) || activeKind;
			visibleTeasers = resp.category.teasers;
		} else if (Array.isArray(resp.clanTeasers) || Array.isArray(resp.guildTeasers)) {
			activeKind = 'guild';
			visibleTeasers = resp.clanTeasers || resp.guildTeasers;
		} else if (resp.clan && Array.isArray(resp.clan.teasers)) {
			activeKind = 'guild';
			visibleTeasers = resp.clan.teasers;
		} else if (Array.isArray(resp.teasers)) {
			activeKind = PmCb.extractConvCategoryKind(resp.type ?? resp.category ?? resp.activeCategory) || activeKind || 'guild';
			visibleTeasers = resp.teasers;
		}

		if (Array.isArray(visibleTeasers)) {
			cs.overviewStamp = Date.now();
			cs.activeCategory = activeKind || 'guild';
			cs.visibleCount = visibleTeasers.length;
			cs.cbRowIndex = -1;
			cs.cbConvId = 0;
			cs.cbTitle = '';
			for (let idx = 0; idx < visibleTeasers.length; idx++) {
				const t = visibleTeasers[idx];
				if (!t || typeof t !== 'object') continue;
				const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
				const tKind = PmCb.extractConvCategoryKind(t.type ?? t.category) || cs.activeCategory;
				const title = String(t.title || '').trim();
				if (cid > 0) cs.convMetaById[cid] = { type: tKind, title };
				if (cs.cbRowIndex < 0 && tKind === 'guild' && PmCb.isCbBattleThreadTitle(title)) {
					cs.cbRowIndex = idx;
					cs.cbConvId = cid;
					cs.cbTitle = title;
				}
			}
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
		return;
	}

	if (m === 'getConversation') {
		if (!resp || typeof resp !== 'object') return;
		const cid = parseInt(resp.id, 10) || 0;
		const meta = cs.convMetaById[cid] || {};
		const title = String(resp.title || meta.title || '').trim();
		const directKind = PmCb.extractConvCategoryKind(resp.category ?? resp.categoryType ?? resp.type) || meta.type;
		const isPrivate = Boolean(resp.isDirect || resp.isPrivate || resp.type === 1 || (Array.isArray(resp.adminIds) && resp.adminIds.length === 0));
		const isGuild = !isPrivate && (
			directKind === 'guild' || cid === cs.cbConvId || resp.type === 3 || resp.type === 7 ||
			resp.isClanConversation === true || resp.isGuildConversation === true ||
			(cs.activeCategory === 'guild' && directKind !== 'social' && directKind !== 'official')
		);
		cs.openConvStamp = Date.now();
		cs.openConvId = cid;
		cs.openConvTitle = title;
		cs.isCbThreadOpen = Boolean(isGuild && PmCb.isCbBattleThreadTitle(title));
		if (cs.isCbThreadOpen && Array.isArray(resp.messages)) {
			PmCb.absorbAnnouncedTargetsFromMessages(resp.messages);
		}
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		return;
	}

	if (m === 'sendMessage') {
		const reqText = (reqArgs && typeof reqArgs[1] === 'string')
			? reqArgs[1]
			: ((reqArgs && reqArgs[0] && typeof reqArgs[0].text === 'string') ? reqArgs[0].text : '');
		const sentTxt = String((resp && typeof resp.text === 'string') ? resp.text : reqText);
		if (cs.isCbThreadOpen && sentTxt) {
			cs.lastSentStamp = Date.now();
			PmCb.absorbAnnouncedTargetsFromMessages([{ text: sentTxt, createdAt: Date.now() / 1000 }]);
			if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		}
		return;
	}

	if (m === 'getNewMessage') {
		const msg = Array.isArray(resp) ? (typeof resp[1] === 'object' ? resp[1] : resp[0]) : (resp?.message || resp);
		const msgCid = parseInt(msg?.conversationId ?? msg?.conversation_id ?? (Array.isArray(resp) ? resp[0] : 0), 10) || 0;
		if (msg && ((cs.cbConvId > 0 && msgCid === cs.cbConvId) || (cs.isCbThreadOpen && (!msgCid || msgCid === cs.openConvId)))) {
			PmCb.absorbAnnouncedTargetsFromMessages([msg]);
		}
		return;
	}

	if (m === 'markMessageRead') {
		cs.isCbThreadOpen = false;
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
	}
};

PmCb.loadCbChatState();
