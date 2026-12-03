/* Terms of service, German (de-DE) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Nutzungsbedingungen",
  description: "Die Regeln für die Nutzung von FleetTrust.",
};

/** Terms of service. DRAFT until legal review (OQ-17). */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Rechtliches"
        title="Nutzungsbedingungen"
        intro={`Version ${CURRENT_CONSENT_VERSIONS.terms}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Entwurf">
            <p>Diese Nutzungsbedingungen sind ein Entwurf, der noch rechtlich geprüft wird.</p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="service">
          <h2 id="service">Der Dienst</h2>
          <p>
            FleetTrust hilft Ihnen, Fahrzeugservices zu finden, Angebote anzufragen und unterwegs
            Hilfe zu bekommen. Angezeigte Preise sind unverbindlich; den Endpreis vereinbaren Sie
            mit dem Anbieter und bezahlen ihn direkt. FleetTrust nimmt keine Zahlungen entgegen.
          </p>
        </section>
        <section className="stack" aria-labelledby="emergency">
          <h2 id="emergency">Notfälle</h2>
          <p>
            FleetTrust ersetzt keine Rettungsdienste. Wenn jemand in Gefahr ist, rufen Sie zuerst
            Ihre örtliche Notrufnummer an. Alarme an Ihre Kontakte und an Anbieter werden
            möglicherweise nicht rechtzeitig gesehen.
          </p>
        </section>
        <section className="stack" aria-labelledby="conduct">
          <h2 id="conduct">Ihr Verhalten</h2>
          <p>
            Sie müssen mindestens 18 Jahre alt sein. Seien Sie ehrlich, respektieren Sie andere und
            veröffentlichen Sie keine rechtswidrigen, irreführenden oder beleidigenden Inhalte.
            Moderatoren können Inhalte ausblenden oder Konten sperren; gegen ihre Entscheidungen
            können Sie Einspruch einlegen.
          </p>
        </section>
        <section className="stack" aria-labelledby="verification">
          <h2 id="verification">Verifizierung</h2>
          <p>
            Ein Verifizierungsabzeichen bedeutet, dass FleetTrust Dokumente zu diesem Punkt geprüft
            hat. Es ist keine Empfehlung und keine Qualitätsbewertung, und Tarife können es nicht
            kaufen.
          </p>
        </section>
      </div>
    </>
  );
}
