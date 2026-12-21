# GEMINI.md — PmCbStit (občanka a deník projektu)

## Co skript dělá
Modulární JS skript (`js_bundle`) pro Forge Hammer ve Forge of Empires: hlídač a autopilot Cechovních bitev.
Čte síťové pakety hry (provincie, signály, oslabení, budovy), rozhoduje o dalším kroku a předává povely
desktopovému **PmCbDispecer** přes titulek okna `[CB:...]` a lokální most `http://127.0.0.1:17580`.

© 2026 Created by Pavel Mareš

## Architektura a klíčové soubory
Zdroj pravdy jsou `src/*.js` + `bundle.json`; `pm-cb-stit.js` je spojený výstup (abecední pořadí, IIFE, guard `__PM_CB_STIT_LOADED__`).

| Soubor | Úloha |
|---|---|
| `src/01-state-styles.js` | Stav, nastavení, styly, titulek s povelem |
| `src/02-maps-coords.js` | Mapy CB, sousednosti sektorů, kalibrace a souřadnice na obrazovce |
| `src/03a-network-sync.js` | Zpracování paketů (provincie, `usedBuildingSlots`, dobytí, signály, BuildingService, čas serveru, konec CB) |
| `src/03b-autopilot-engine.js` | Rozhodování autopilota (`OPEN/PREP/FIGHT/BUILD/NEXT/STOP`), fronta táborů po boji |
| `src/04-panel-ui.js` | Panel v prohlížeči |
| `src/05-local-bridge.js` | Most do Dispečera (telemetrie každých 380 ms + patche nastavení) |

### Stavba Polních táborů
- Po dobytí sektoru se sektor zařadí do fronty (`pendingCampPids`), cíl je `min(2, totalBuildingSlots)` obsazených polí.
- Po dobytí se čeká až 6 s na skutečný počet slotů ze serveru (`_awaitingPostConquestDto`).
- Telemetrie posílá `campPid / campUsed / campWant`, aby Dispečer zastavil stavbu, jakmile jsou 2 pole obsazená.

## Poslední hotové změny
- 2026-12-21: Telemetrie slotů pro Dispečera (`campPid/campUsed/campWant`), čekání na DTO po dobytí před stavbou tábora.

## Plán / TODO
- Volitelný úklid: nahradit natvrdo `2` za `PmCb.CAMP_MAX_SLOTS` v 03a, odstranit mrtvou kopii `enqueuePostBattleCamp` v 03a.
