/* Terms of service, Italian translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Termini di servizio",
  description: "Le regole per usare FleetTrust.",
};

/** Terms of service. DRAFT until legal review (OQ-17). */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Note legali"
        title="Termini di servizio"
        intro={`Versione ${CURRENT_CONSENT_VERSIONS.terms}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Bozza">
            <p>Questi termini sono una bozza in attesa di revisione legale.</p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="service">
          <h2 id="service">Il servizio</h2>
          <p>
            FleetTrust ti aiuta a trovare servizi per veicoli, chiedere preventivi e ricevere aiuto
            in strada. I prezzi mostrati sono indicativi; concordi il prezzo finale con il fornitore
            e lo paghi direttamente. FleetTrust non riceve pagamenti.
          </p>
        </section>
        <section className="stack" aria-labelledby="emergency">
          <h2 id="emergency">Emergenze</h2>
          <p>
            FleetTrust non sostituisce i servizi di emergenza. Se qualcuno è in pericolo, chiama
            prima il numero di emergenza locale. Gli avvisi ai tuoi contatti e ai fornitori
            potrebbero non essere visti in tempo.
          </p>
        </section>
        <section className="stack" aria-labelledby="conduct">
          <h2 id="conduct">Il tuo comportamento</h2>
          <p>
            Devi avere almeno 18 anni. Sii onesto, rispetta le altre persone e non pubblicare
            contenuti illeciti, ingannevoli o offensivi. I moderatori possono nascondere contenuti o
            sospendere account; puoi presentare ricorso contro le loro decisioni.
          </p>
        </section>
        <section className="stack" aria-labelledby="verification">
          <h2 id="verification">Verifica</h2>
          <p>
            Un badge verificato significa che FleetTrust ha controllato i documenti per quella voce.
            Non è una raccomandazione né una valutazione di qualità, e non si può ottenere con un
            piano.
          </p>
        </section>
      </div>
    </>
  );
}
