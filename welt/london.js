// London-Welt (Englisch): der Baukasten welt/stadt.js mit den Daten aus welt/london/.
import { makeWorld } from "./stadt.js";
const w = makeWorld(new URL("./london/stadt.json", import.meta.url).href);
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
