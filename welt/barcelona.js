// Barcelona-Welt (Spanisch): der Baukasten welt/stadt.js mit den Daten aus welt/barcelona/.
import { makeWorld } from "./stadt.js";
import { versatz } from "./barcelona/versatz.js";
import { bauten } from "./barcelona/bauten.js";
import { batllo } from "./barcelona/batllo.js";
import { mila } from "./barcelona/mila.js";
import { gueell } from "./barcelona/gueell.js";
import { santpau } from "./barcelona/santpau.js";
import { kathedrale } from "./barcelona/kathedrale.js";
import { maria } from "./barcelona/maria.js";
import { palau } from "./barcelona/palau.js";
import { colom } from "./barcelona/colom.js";
const w = makeWorld(new URL("./barcelona/stadt.json", import.meta.url).href, { versatz, bauten: W => ({ ...bauten(W), ...batllo(W), ...mila(W), ...gueell(W), ...santpau(W), ...kathedrale(W), ...maria(W), ...palau(W), ...colom(W) }) });
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
