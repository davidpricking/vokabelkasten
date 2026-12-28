// Barcelona-Welt (Spanisch): der Baukasten welt/stadt.js mit den Daten aus welt/barcelona/.
import { makeWorld } from "./stadt.js";
import { bauten } from "./barcelona/bauten.js";
const w = makeWorld(new URL("./barcelona/stadt.json", import.meta.url).href, { bauten });
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
