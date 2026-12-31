# GEMINI.md — PmCbStit (občanka a deník projektu)

## Co skript dělá
Modulární JS skript (`js_bundle`) pro Forge Hammer ve Forge of Empires: hlídač a autopilot Cechovních bitev.
Čte síťové pakety hry (provincie, signály, oslabení, budovy), rozhoduje o dalším kroku a předává povely
desktopovému **PmCbDispecer** přes titulek okna `[CB:...]` a lokální most `http://127.0.0.1:17580`.

© 2026 Created by Pavel Mareš

> **Pravidlo prostředí:** Složka **`D:\ForgeHammer`** (`[JEN ČÍST] ForgeHammer`) je přísně jen pro čtení — nikdy do ní z VS Code ani AI skriptů nezapisovat napřímo; změny se publikují přes GitHub a stahuje je aktualizátor / Dispečer.

## Architektura a klíčové soubory
Zdroj pravdy jsou `src/*.js` + `bundle.json`; `pm-cb-stit.js` je spojený výstup (abecední pořadí, IIFE, guard `__PM_CB_STIT_LOADED__`).

| Soubor | Úloha |
|---|---|
| `src/01-state-styles.js` | Stav, nastavení, styly, titulek s povelem |
| `src/02-maps-coords.js` | Mapy CB, sousednosti sektorů, kalibrace a souřadnice na obrazovce |
| `src/03a-network-sync.js` | Zpracování paketů (provincie, `usedBuildingSlots`, dobytí, signály, BuildingService, čas serveru, konec CB) |
| `src/03b-autopilot-engine.js` | Rozhodování autopilota (`OPEN/PREP/FIGHT/BUILD/NEXT/STOP`), fronta táborů po boji |
| `src/04-panel-ui.js` | Panel v prohlížeči |
| `src/04b-hammer-box-guard.js` | Automatické rušení `GuildFights.GlobalRankingTimeout` a zavírání překryvných HTML oken Forge Hammeru při vstupu/startu CB |
| `src/05-local-bridge.js` | Most do Dispečera (telemetrie každých 380 ms + patche nastavení) |

### Stavba Polních táborů
- Po dobytí sektoru se sektor zařadí do fronty (`pendingCampPids`), cíl je `min(2, totalBuildingSlots)` obsazených polí.
- Po dobytí se čeká až 6 s na skutečný počet slotů ze serveru (`_awaitingPostConquestDto`), okno stavby `BUILD_WINDOW_MS` je 12,5 s.
- Skutečný počet slotů ze serveru (`_slotsSrc = 'server'`) se vyčítá přímo z plného `GuildBattlegroundProvince` DTO (včetně vynechaného `usedBuildingSlots` = `0`) i z odpovědi `GuildBattlegroundBuildingService.getBuildings` (včetně vynechaného `placedBuildings` = `0`).
- Telemetrie posílá `campPid / campUsed / campWant / campUsedSrc / campShort` (s `pendingUrgent` frontou při `inFlight`), aby Dispečer brzdil jen podle ověřených serverových dat a nezastavil se po 1. táboru kvůli odhadu.

## Poslední hotové změny
- 2026-12-31:
  - **Čistá hranice nového kola CB (`statsRoundKey`) a obousměrná synchronizace denních oblehů (`syncTodayCamps`):** v `01-state-styles.js` a `05-local-bridge.js` svázáno sezónní počítadlo bojů v `localStorage` s klíčem aktuálního 11denního kola CB (`getCurrentRoundKey` podle 14denního kalendáře FoE `Europe/Prague`, včetně okamžitého očištění starého `seasonFights` z minulého kola při startu nového CB a podpory `resetSeasonRoundKey` + `syncTodayCamps` z Dispečera).
  - **Automatické zavírání překryvných HTML oken Forge Hammeru při čtvrtečním startu CB a vstupu z města (`04b-hammer-box-guard.js`):** přidán modul `src/04b-hammer-box-guard.js` napojený na `03a-network-sync.js`, `03b-autopilot-engine.js` a `05-local-bridge.js`. Při aktivním potlačení (`suppressFhBoxesSec` / `closeFhStamp` z Dispečera) i při povelu `ENTER_CB:` okamžitě ruší 500ms časovač `GuildFights.GlobalRankingTimeout` z Forge Hammeru (který při kliknutí na budovu CB těsně před otevřením kola otevíral `#GuildPlayers` *Přehled hráčů* přes pravou stranu města a budovu CB) a zavírá blokující `.window-box:not(.popped-out)` (mimo `#TooltipContainer` a `#pm-cb-panel`), `.helper-blocker`, `#GBGSeasonOverflow` a `.jq-toast-wrap`; v telemetrii posílá `gbgStateId` a `openHammerBoxes`.
- 2026-12-29:
  - **Výchozí úplné skrytí plovoucího panelu ve hře (`panelHidden: true` + `Alt+S` + dálkové přepínání z Dispečera):** v `01-state-styles.js`, `04-panel-ui.js` a `05-local-bridge.js` je plovoucí panel `#pm-cb-panel` ve výchozím stavu na zkalibrované mapě úplně skrytý (`display: none`), aby nepřekážel ve hře, když se vše ovládá z PC Dispečera a mobilu. Automaticky se zobrazí pouze tehdy, když na mapě chybí 6bodová kalibrace nebo běží průvodce kalibrací, případně na přepnutí klávesovou zkratkou `Alt+S`, křížkem `✕` v hlavičce panelu nebo tlačítkem `👁️ Panel Štítu ve hře` z Dispečera/mobilu.
- 2026-12-28:
  - **Trvalé nezavírání vybraných sektorů ze seznamu v každé točce kola CB (`✋ Nezavírat v CB`):** v `01-state-styles.js`, `03a-network-sync.js`, `03b-autopilot-engine.js`, `04-panel-ui.js` a `05-local-bridge.js` přidán výběr sektorů ze seznamu pro obě mapy zvlášť (`holdSectorsByMap` pro **Sopku** i **Vodopád**, + přepínač `✋` přímo u řádku sektoru v TOP 6 a nastavitelný počet bojů `před koncem`, výchozích `5`). Autopilot u vybraných sektorů v každé točce celého 11denního kola CB automaticky zastaví před zavřením (`NEXT:DRZIM_<prog>_<max>`), zatímco ostatní sektory normálně zavírá; seznam držených sektorů se automaticky vyčistí až při startu dalšího 11denního kola CB (včetně podpory předběžného nastavení před čtvrtečním startem CB).
- 2026-12-24:
  - **Plný 4hodinový horizont zámků ve městě (`15000 s`) a předstih `ENTER_CB:` 1 minutu před bojem (`65 s` pro 5s zvukové varování):** v `03b-autopilot-engine.js` rozšířen horizont sledování zamčených neoznačených sousedních sektorů z `900 s` na `15000 s` (> 4 h, takže `nextUnlockEpochSec` drží všechny 4hodinové CB zámky i při hodinovém pobytu ve městě) a předstih povelu `ENTER_CB:<sektor>` nastaven na `65 s` (Dispečer 5 s předem 3× pípne a přesně 1 minutu před bojem přepne do mapy CB).
  - **Hlídání uložených zámků CB i během pobytu ve městě (`ENTER_CB:`):** v `03b-autopilot-engine.js` a `05-local-bridge.js` Štít dál vyhodnocuje známé provincie (`nextUnlockEpochSec`, TOP 6 terčů i tiky `Web Workeru` na pozadí) i při `activeMap !== 'gg'`, a před odemčením terče (nebo při otevřeném terči) vyšle Dispečeru povel `ENTER_CB:<sektor>` k přepnutí z města do mapy CB.
  - **Neuspávaný běh na pozadí v minimalizovaném / zakrytém Chrome (`Web Worker` časovač):** v `05-local-bridge.js` přidán `startAntiThrottleWorker` (480ms `Blob` `Web Worker` aktivní při `document.visibilityState === 'hidden'` + okamžitá synchronizace při `visibilitychange`), takže Chrome po 5 minutách na pozadí nezpomalí vyhodnocování `evaluateAutopilot()` a telemetrii na 60 s a Dispečer včas vytáhne okno před odemčením terče.
  - **Dopočet denních bojů ze serverového `battlesWon` (`dayStartSeasonFights`) a ruční úprava kliknutím na `Dnes:`:** v `01-state-styles.js` a `03a-network-sync.js` přidáno ukládání půlnoční základny `dayStartSeasonFights` (při půlnočním přechodu i z předchozího dne kola CB, včetně dnešní základny `25000` na Světě H pro okamžité obnovení `3095`+ bojů po aktualizaci skriptu uprostřed dne); v `04-panel-ui.js` zpřístupněna ruční úprava dnešních bojů kliknutím na `#pmcb-fights-cnt` (`manualFightsStamp`) a v `05-local-bridge.js` doplněna obousměrná obnova denních bojů z Dispečera (`syncTodayFights` / `syncDayStartSeason`).
  - **Oprava půlnočního nulování denních bojů a synchronizace více záložek téhož světa:** `rolloverDayIfNeeded` se volá při každém tiku telemetrie (`buildDispecerPayload` každých 380 ms) i překreslení panelu (`renderPanel`), takže se denní boje i tábory o půlnoci `Europe/Prague` okamžitě vynulují i bez odehraného boje; přidána synchronizace `localStorage` přes `storage` událost mezi případnými 2 záložkami a do telemetrie doplněny `tabId`, `tabVisible`, `fightsPersisted` a `fightsDayKey`.
- 2026-12-23:
  - **Živé čtení zkoušky na další den (`selectedTrial` / `selectTrial`) a trvalé počítadlo bojů (dnes + celé kolo CB):** v `ingestBattleground` a `handleSelectTrialEvent` (`03a-network-sync.js`) přidáno čtení `selectedTrial` ze serveru Inno (včetně zachycení parametru `GuildBattlegroundService.selectTrial` při změně i zrušení červeným `[X]` ve hře); v `01-state-styles.js` přidáno trvalé ukládání denních bojů a táborů do `localStorage` (`PmCbStit.FightStats.v1` s automatickým nulováním o půlnoci `Europe/Prague`, takže počet bojů nikdy nezmizí po restartu Chrome) a v `ingestPlayerLeaderboard` vyčítání celkových vyhraných bojů za kolo CB (`battlesWon` -> `seasonFights`) a pořadí v cechu (`rank`); vše se živě posílá přes `05-local-bridge.js` do Dispečera.
  - **Oprava přičtení `+1` po serverovém `BuildingService` paketu (`3/2 (odhad)`) a předčasného `OBLEH_HOTOV`:** v `handleBuildingServiceEvent` i `normalizeProvince` se nárůst explicitních serverových slotů (`hasExplicitSlots`) zapisuje do `_recentProvSlotSync[pid]` (s odečtením již započteného `_pendingBuildGain`), takže následný HTTP callback `buildBuilding` nepřičte tentýž tábor podruhé a nepřepíše `'server'` na `'odhad'`; v `runBuildStepOrFinish` a `getCampBuildCandidates` se stavba vyhodnotí jako plná (`bUsed >= bWant`) a vyřadí z fronty pouze při `_slotsSrc === 'server'`.
  - **Oprava dvojího přičtení `0 → 1 → 2` po 1. kliku na tábor (`B1:O`, `D1:B`, `D2:T` aj.):** `getBuildings` (`hasExplicitSlots`) ihned ruší `_awaitingPostConquestDto`, `normalizeProvince` při aktivním `BUILD` nesmaže `_recentProvSlotSync[pid]`, lokální `+1/-1` (`!hasExplicitSlots`) probíhá výhradně na HTTP odpovědi našeho kliku (`!isWs`, s odfiltrováním duplicit `< 420 ms` a označením `_slotsSrc = 'odhad'` do příchodu serverového DTO), fallback `activeBuildTargetId` v `extractBuildingRpcProvinceId` neplatí pro cizí WS pakety a okamžité `NEXT:OBLEH_*` z `handleBuildingServiceEvent` se posílá jen při `_slotsSrc === 'server'`.
- 2026-12-22:
  - **Zachování `_slotsSrc = 'server'`, HTTP signály pro `id = 0` a čistý TOP 6 přehled:** v `handleBuildingServiceEvent` se při inkrementu/dekrementu budovy nepřepisuje již ověřené `_slotsSrc === 'server'` zpět na `'odhad'`; pevné limity `2` v `03a-network-sync.js` sjednoceny na `PmCb.CAMP_MAX_SLOTS || 2`; `handleSignalsHttpEvent` propouští do `ingestSignalUpdate` i HTTP odpovědi s `ignored`/`focused`/`isIgnored`/`isFocused` (pro sektor `id = 0` bez `provinceId`); `getWatchedTargets` vynechává sektory v 10min `skipUntil` (pokud nemají terč a nejsou otevřené ručně).
  - **Přímé čtení značky „neútočit“ (tlapky) na sektoru s `id = 0` (`A1:M` na Sopce, `X1X` na Vodopádu):** FoE serializer vynechává `provinceId: 0` v `GuildBattlegroundProvinceSignal`; opraveno v `applyOneSignalDto` a `collectIdListAsSignal` + doplněny tvary `'ignored'`/`'focused'` a `isIgnored`/`isFocused` + podpora záložního `skipProvinceId` ze Stopky Dispečera.
  - **Přesné čtení `usedBuildingSlots` ze serveru (`_slotsSrc: 'server' | 'odhad'`):** vyčtení `0` obsazených polí při vynechaném `usedBuildingSlots` v plném `GuildBattlegroundProvince` a vynechaném `placedBuildings` v `getBuildings`, okamžitá urgentní synchronizace mostu po `inFlight` a prodloužení `BUILD_WINDOW_MS` na 12,5 s.
- 2026-12-21: Telemetrie slotů pro Dispečera (`campPid/campUsed/campWant`), čekání na DTO po dobytí před stavbou tábora.

## Plán / TODO
- Volitelný úklid: nahradit natvrdo `2` za `PmCb.CAMP_MAX_SLOTS` v 03a, odstranit mrtvou kopii `enqueuePostBattleCamp` v 03a.
