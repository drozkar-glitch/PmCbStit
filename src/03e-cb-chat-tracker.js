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
			convMetaById: {},
			overviewStamp: 0,
			activeCategory: '',
			visibleCount: 0,
			nonClanCount: 0,
			hasSeparateClanTeaser: false,
			cbTeaserIndex: -1,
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
	if (rawVal === null || rawVal === undefined) return '';
	const rawStr = (typeof rawVal === 'object')
		? String(rawVal.value ?? rawVal.type ?? rawVal.category ?? rawVal.name ?? rawVal.id ?? '')
		: String(rawVal);
	const low = rawStr.trim().toLowerCase();
	if (!low) return '';
	if (low === 'guild' || low === 'clan' || low.indexOf('clan') >= 0 || low.indexOf('guild') >= 0) return 'guild';
	if (low === 'social' || low.indexOf('social') >= 0) return 'social';
	if (low === 'official' || low === 'system' || low === 'announcements' || low.indexOf('system') >= 0 || low.indexOf('official') >= 0) {
		return 'official';
	}
	if (low === 'private' || low === 'direct') return 'private';
	return '';
};

PmCb.toTeaserArray = function (rawTeasers) {
	if (!rawTeasers || typeof rawTeasers !== 'object') return [];
	if (Array.isArray(rawTeasers)) {
		return rawTeasers.filter((x) => x && typeof x === 'object' && (x.id !== undefined || x.conversationId !== undefined || x.title !== undefined));
	}
	const keys = Object.keys(rawTeasers).filter((k) => k !== '__class__' && k !== 'length');
	keys.sort((a, b) => {
		const na = Number(a);
		const nb = Number(b);
		if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
		return String(a).localeCompare(String(b));
	});
	const out = [];
	for (const k of keys) {
		const item = rawTeasers[k];
		if (item && typeof item === 'object' && (item.id !== undefined || item.conversationId !== undefined || item.title !== undefined)) {
			out.push(item);
		}
	}
	return out;
};

PmCb.isMainClanHeaderTeaser = function (t, explicitClanId) {
	if (!t || typeof t !== 'object') return false;
	const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
	if (explicitClanId > 0 && cid === explicitClanId) return true;
	const cls = String(t.__class__ || '');
	if (cls === 'ClanConversationTeaser' || cls.indexOf('ClanConversation') >= 0) return true;
	if (t.isClanConversation === true || t.isMainClanConversation === true) return true;
	const tStr = String(t.type?.value ?? t.type ?? '').toLowerCase();
	if (tStr === 'clan_main' || tStr === 'main_clan') return true;
	return false;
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
				if (!cs.cbConvId && (kind === 'guild' || prev.type === 'guild') && PmCb.isCbBattleThreadTitle(title)) {
					cs.cbConvId = cid;
					cs.cbTitle = title;
				}
			}
		}
		if (fh && fh.Main && fh.Main.OpenConversation && typeof fh.Main.OpenConversation === 'object' && !cs.openConvStamp) {
			PmCb.ingestOpenConversationDto(fh.Main.OpenConversation, false);
		}
	} catch (_) {}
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

PmCb.ingestGuildCategorySnapshot = function (catKind, rawTeasers, rawClanTeaser) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs) return;
	const list = PmCb.toTeaserArray(rawTeasers);
	const clanObj = (rawClanTeaser && typeof rawClanTeaser === 'object') ? rawClanTeaser : null;
	const explicitClanId = clanObj ? (parseInt(clanObj.id ?? clanObj.conversationId, 10) || 0) : 0;

	for (const t of list) {
		const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
		const tKind = PmCb.extractConvCategoryKind(t.type ?? t.category) || catKind || 'guild';
		const title = String(t.title || '').trim();
		if (cid > 0) cs.convMetaById[cid] = { type: tKind, title: title || (cs.convMetaById[cid]?.title || '') };
	}
	if (catKind && catKind !== 'guild') {
		cs.overviewStamp = Date.now();
		cs.activeCategory = catKind;
		cs.visibleCount = list.length;
		cs.nonClanCount = list.length;
		cs.hasSeparateClanTeaser = false;
		cs.cbTeaserIndex = -1;
		cs.cbRowIndex = -1;
		if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
		return;
	}

	const nonClan = [];
	let clanInsideList = false;
	for (const t of list) {
		if (PmCb.isMainClanHeaderTeaser(t, explicitClanId)) {
			clanInsideList = true;
			continue;
		}
		nonClan.push(t);
	}

	const hasSeparateClan = Boolean(clanObj && !clanInsideList) || Boolean(!clanInsideList && nonClan.length > 0 && nonClan.length <= 4);
	let foundTeaserIdx = -1;
	let foundCid = 0;
	let foundTitle = '';

	for (let idx = 0; idx < nonClan.length; idx++) {
		const t = nonClan[idx];
		const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
		const title = String(t.title || cs.convMetaById[cid]?.title || '').trim();
		if (PmCb.isCbBattleThreadTitle(title)) {
			foundTeaserIdx = idx;
			foundCid = cid;
			foundTitle = title;
			break;
		}
	}

	cs.overviewStamp = Date.now();
	cs.activeCategory = 'guild';
	cs.visibleCount = list.length;
	cs.nonClanCount = nonClan.length;
	cs.hasSeparateClanTeaser = Boolean(clanObj || clanInsideList || hasSeparateClan);
	cs.cbTeaserIndex = foundTeaserIdx;
	cs.cbRowIndex = foundTeaserIdx >= 0 ? (cs.hasSeparateClanTeaser ? (foundTeaserIdx + 1) : foundTeaserIdx) : -1;
	if (foundCid > 0) cs.cbConvId = foundCid;
	if (foundTitle) cs.cbTitle = foundTitle;
	if (typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
};

PmCb.ingestOpenConversationDto = function (resp, doSync) {
	const cs = PmCb.ensureCbChatContainers();
	if (!cs || !resp || typeof resp !== 'object') return;
	const cid = parseInt(resp.id, 10) || 0;
	const meta = cs.convMetaById[cid] || {};
	const title = String(resp.title || meta.title || '').trim();
	const directKind = PmCb.extractConvCategoryKind(resp.category ?? resp.categoryType ?? resp.type) || meta.type;
	const isPrivate = Boolean(resp.isDirect || resp.isPrivate || resp.type === 1 || (Array.isArray(resp.adminIds) && resp.adminIds.length === 0));
	const isGuild = !isPrivate && (
		directKind === 'guild' || cid === cs.cbConvId || resp.type === 3 || resp.type === 7 ||
		resp.isClanConversation === true || resp.isGuildConversation === true || resp.clanOnly === true ||
		(resp.clanId !== undefined && resp.clanId !== null && parseInt(resp.clanId, 10) > 0) ||
		(cs.activeCategory !== 'social' && cs.activeCategory !== 'official' && directKind !== 'social' && directKind !== 'official')
	);
	if (cid > 0 && title && isGuild) {
		cs.convMetaById[cid] = { type: 'guild', title };
	}
	cs.openConvStamp = Date.now();
	cs.openConvId = cid;
	cs.openConvTitle = title;
	cs.isCbThreadOpen = Boolean(isGuild && PmCb.isCbBattleThreadTitle(title));
	if (cs.isCbThreadOpen) {
		if (cid > 0) cs.cbConvId = cid;
		if (title) cs.cbTitle = title;
		if (Array.isArray(resp.messages)) {
			PmCb.absorbAnnouncedTargetsFromMessages(resp.messages);
		}
	}
	if (doSync !== false && typeof PmCb.syncLocalDispecer === 'function') PmCb.syncLocalDispecer(true);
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

	if (m === 'getConversation') {
		PmCb.ingestOpenConversationDto(resp, true);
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
		return;
	}

	if (!resp || typeof resp !== 'object') return;
	const reqKind = PmCb.extractConvCategoryKind(reqArgs && reqArgs[0]);
	const topClanTeaser = resp.clanTeaser || resp.guildTeaser || resp.category?.clanTeaser || resp.category?.guildTeaser || null;

	if (resp.category && typeof resp.category === 'object' && resp.category.teasers !== undefined) {
		const ck = PmCb.extractConvCategoryKind(resp.category.type ?? resp.category.category) || reqKind || 'guild';
		PmCb.ingestGuildCategorySnapshot(ck, resp.category.teasers, topClanTeaser);
		return;
	}
	if (resp.categories && typeof resp.categories === 'object') {
		const catEntries = Array.isArray(resp.categories) ? resp.categories : Object.values(resp.categories);
		let guildCat = null;
		for (const cObj of catEntries) {
			if (!cObj || typeof cObj !== 'object') continue;
			const ck = PmCb.extractConvCategoryKind(cObj.type ?? cObj.category ?? cObj.id);
			if (ck === 'guild') guildCat = cObj;
			else if (ck && cObj.teasers) {
				for (const t of PmCb.toTeaserArray(cObj.teasers)) {
					const cid = parseInt(t.id ?? t.conversationId, 10) || 0;
					if (cid > 0) cs.convMetaById[cid] = { type: ck, title: String(t.title || '').trim() };
				}
			}
		}
		if (guildCat && guildCat.teasers !== undefined) {
			PmCb.ingestGuildCategorySnapshot('guild', guildCat.teasers, guildCat.clanTeaser || topClanTeaser);
			return;
		}
	}
	if (resp.clanTeasers !== undefined || resp.guildTeasers !== undefined) {
		PmCb.ingestGuildCategorySnapshot('guild', resp.clanTeasers ?? resp.guildTeasers, topClanTeaser);
		return;
	}
	if (resp.clan && typeof resp.clan === 'object' && resp.clan.teasers !== undefined) {
		PmCb.ingestGuildCategorySnapshot('guild', resp.clan.teasers, resp.clan.clanTeaser || topClanTeaser);
		return;
	}
	if (resp.teasers !== undefined) {
		const ck = PmCb.extractConvCategoryKind(resp.type ?? resp.category ?? resp.activeCategory) || reqKind || 'guild';
		PmCb.ingestGuildCategorySnapshot(ck, resp.teasers, topClanTeaser);
	}
};

PmCb.loadCbChatState();
