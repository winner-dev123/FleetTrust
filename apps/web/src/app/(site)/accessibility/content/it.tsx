/* Accessibility statement, Italian translation of content/en.tsx. Keep the structure and ids in step with it. */
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = { title: "Accessibilità" };

/** Accessibility statement (WCAG 2.2 AA is the target; known gaps are listed honestly). */
export function Content() {
  return (
    <>
      <PageHero kicker="FleetTrust" title="Accessibilità" />
      <div className="container container--readable stack">
        <p>
          Vogliamo che tutti possano usare FleetTrust, comprese le persone che usano lettori di
          schermo, tastiera, controllo vocale, ingrandimento o impostazioni ad alto contrasto.
        </p>
        <section className="stack" aria-labelledby="aim">
          <h2 id="aim">I nostri obiettivi</h2>
          <ul>
            <li>Linee guida per l&apos;accessibilità dei contenuti web (WCAG) 2.2, livello AA.</li>
            <li>Ogni pagina funziona con la sola tastiera, con un indicatore di focus visibile.</li>
            <li>Testi e controlli rispettano il contrasto di colore AA nei temi chiaro e scuro.</li>
            <li>Le pagine funzionano da 320 pixel di larghezza e con lo zoom al 400%.</li>
            <li>
              Lo stato non dipende mai solo dal colore: le etichette dicono &quot;verificato&quot; o
              &quot;non verificato&quot;.
            </li>
            <li>
              Le mappe ripetono le informazioni mostrate in un elenco, quindi nulla dipende dal
              vedere la mappa.
            </li>
            <li>
              Le animazioni si fermano quando il tuo dispositivo chiede di ridurre il movimento.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="checks">
          <h2 id="checks">Come verifichiamo</h2>
          <p>
            Controlli automatici di accessibilità (axe) vengono eseguiti a ogni modifica su ogni
            pagina, su uno schermo grande e su uno schermo di telefono da 320 pixel, insieme a test
            con la tastiera e sulle dimensioni dello schermo. I controlli automatici non trovano
            tutto, quindi accogliamo volentieri le segnalazioni di chi usa tecnologie assistive.
          </p>
        </section>
        <section className="stack" aria-labelledby="limits">
          <h2 id="limits">Limiti noti</h2>
          <ul>
            <li>
              Gli sfondi delle mappe provengono da un fornitore di mappe e potrebbero non rispettare
              i requisiti di contrasto.
            </li>
            <li>
              I contenuti scritti dai membri (articoli, commenti) potrebbero non avere descrizioni
              delle immagini.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="report">
          <h2 id="report">Segnalaci un problema</h2>
          <p>
            Se qualcosa non funziona per te, indicaci la pagina e cosa è successo. Prima del lancio
            indicheremo qui un contatto di assistenza.
          </p>
        </section>
      </div>
    </>
  );
}
