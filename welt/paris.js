// Paris-Welt (Französisch): der Baukasten welt/stadt.js mit den Daten aus welt/paris/.
import { makeWorld } from "./stadt.js";
import { versatz } from "./paris/versatz.js";
import { louvre } from "./paris/louvre.js";
import { erdteile } from "./paris/observatoire.js";
import { reiterbild } from "./paris/ludwig.js";
import { siegesbogen } from "./paris/carrousel.js";
import { trinkbrunnen, streuen } from "./paris/wallace.js";
import { siegerin } from "./paris/victorieuse.js";
import { platzbrunnen } from "./paris/vosges.js";
import { carree } from "./paris/carree.js";
import { triumphbogen } from "./paris/arc.js";
import { engelbrunnen } from "./paris/michel.js";
import { eiffelturm } from "./paris/eiffel.js";
import { bauten } from "./paris/bauten.js";
import { kathedrale } from "./paris/notredame.js";
import { ruhmeshalle } from "./paris/pantheon.js";
import { marais } from "./paris/marais.js";
import { seine } from "./paris/seine.js";
import { palais } from "./paris/palais.js";
import { kirchen } from "./paris/kirchen.js";
import { flussfrauen } from "./paris/louvois.js";
import { opernhaus } from "./paris/opera.js";
import { herzjesu } from "./paris/sacrecoeur.js";
const w = makeWorld(new URL("./paris/stadt.json", import.meta.url).href, { versatz, bauten: W => ({ ...bauten(W), ...kirchen(W), ...herzjesu(W), ...palais(W), ...seine(W), ...marais(W), ...kathedrale(W), ...ruhmeshalle(W), ...triumphbogen(W), ...engelbrunnen(W), ...carree(W), ...erdteile(W), ...reiterbild(W), ...siegesbogen(W), ...platzbrunnen(W), ...trinkbrunnen(W), ...siegerin(W), ...eiffelturm(W), ...opernhaus(W), ...flussfrauen(W) }), streuen, mitbau: { "louvre:0": louvre } });   // eigene Bauart für das Haus Nr. 0 im Viertel Louvre
export const open = w.open;
export const pending = w.pending;
export const vorladen = w.vorladen;
