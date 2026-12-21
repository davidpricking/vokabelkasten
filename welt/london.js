// London-Welt (Englisch): der Baukasten welt/stadt.js mit den Daten aus welt/london/.
import { makeWorld } from "./stadt.js";
import { bauten } from "./london/bauten.js";
const w = makeWorld(new URL("./london/stadt.json", import.meta.url).href, { bauten });
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
