// Paris-Welt (Französisch): der Baukasten welt/stadt.js mit den Daten aus welt/paris/.
import { makeWorld } from "./stadt.js";
import { louvre } from "./paris/louvre.js";
const w = makeWorld(new URL("./paris/stadt.json", import.meta.url).href, { mitbau: { "louvre:0": louvre } });   // eigene Bauart für das Haus Nr. 0 im Viertel Louvre
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
