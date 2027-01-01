// London-Welt (Englisch): der Baukasten welt/stadt.js mit den Daten aus welt/london/.
import { makeWorld } from "./stadt.js";
import { bauten } from "./london/bauten.js";
import { bigben } from "./london/bigben.js";
import { westbridge } from "./london/westbridge.js";
import { abbey } from "./london/abbey.js";
import { parlament } from "./london/parlament.js";
import { riesenrad } from "./london/riesenrad.js";
import { towerbridge } from "./london/towerbridge.js";
import { burg } from "./london/burg.js";
import { belfast } from "./london/belfast.js";
import { palast } from "./london/palast.js";
import { victoria } from "./london/victoria.js";
import { stpauls } from "./london/stpauls.js";
const w = makeWorld(new URL("./london/stadt.json", import.meta.url).href, { bauten: W => ({ ...bauten(W), ...riesenrad(W), ...parlament(W), ...bigben(W), ...abbey(W), ...westbridge(W), ...towerbridge(W), ...burg(W), ...belfast(W), ...palast(W), ...victoria(W), ...stpauls(W) }) });
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
