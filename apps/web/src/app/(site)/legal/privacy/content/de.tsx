/* Privacy notice, German (de-DE) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Datenschutzerklärung",
  description:
    "Was FleetTrust erhebt, warum, wie lange es gespeichert wird und welche Rechte Sie haben.",
};

/** Privacy notice. DRAFT until legal review (OQ-17); the facts reflect how the product works. */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Rechtliches"
        title="Datenschutzerklärung"
        intro={`Version ${CURRENT_CONSENT_VERSIONS.privacy}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Entwurf">
            <p>
              Diese Erklärung ist ein Entwurf, der noch rechtlich geprüft wird. Sie beschreibt, wie
              FleetTrust heute funktioniert.
            </p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="collect">
          <h2 id="collect">Was wir erheben</h2>
          <ul>
            <li>Ihre E-Mail-Adresse und Anmeldemethode (aus Firebase Authentication).</li>
            <li>Ihren Anzeigenamen und Ihre Zeitzone, wenn Sie diese angeben.</li>
            <li>
              Was Sie erstellen: Serviceanfragen (mit dem Fahrzeug und dem Ort, den Sie wählen),
              Fahrzeuge, Nachrichten, Artikel, Kommentare, Listen, Vertrauenskontakte und
              Notfallalarme.
            </li>
            <li>
              Dokumente, die Sie zur Verifizierung oder für Ihren Fahrzeugtresor hochladen. Sie
              werden verschlüsselt, und nur Prüfer oder Personen, mit denen Sie sie teilen, können
              sie öffnen.
            </li>
            <li>
              Ihren Standort nur, wenn Sie ihn teilen: für eine Suche, eine Anfrage oder einen
              Alarm. Standorte von Alarmen werden gelöscht, wenn der Alarm endet. Die App verfolgt
              Sie nie im Hintergrund.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="use">
          <h2 id="use">Warum</h2>
          <p>
            Um den von Ihnen gewünschten Dienst zu erbringen (Anbieter finden, Angebote anfragen,
            Nachrichten senden, Ihre Kontakte alarmieren), um ihn sicher zu halten (Moderation,
            Missbrauchsschutz, ein Audit-Protokoll der Aktionen von Mitarbeitenden) und, nur wenn
            Sie zustimmen, um die Nutzung anonym zu zählen oder Produktneuigkeiten zu senden.
          </p>
        </section>
        <section className="stack" aria-labelledby="share">
          <h2 id="share">Wer sie sieht</h2>
          <p>
            Anbieter sehen die Anfragen, die Sie ihnen senden. Vertrauenskontakte sehen die Alarme,
            die Sie auslösen. Anbieter in der Nähe sehen nur die Art des Problems und ein ungefähres
            Gebiet. FleetTrust-Mitarbeitende sehen, was ihre Rolle erfordert, und jede ihrer
            Aktionen wird protokolliert. Wir nutzen Google Cloud und Firebase, um den Dienst zu
            betreiben. Wir verkaufen Ihre Daten nicht.
          </p>
        </section>
        <section className="stack" aria-labelledby="keep">
          <h2 id="keep">Wie lange wir sie speichern</h2>
          <p>
            Ihre Daten bleiben gespeichert, solange Ihr Konto besteht. Manche Einträge werden früher
            gelöscht: gelesene Benachrichtigungen nach 6 Monaten, Verifizierungsdokumente 90 Tage
            nach einer Entscheidung und Push-Registrierungen nach 9 Monaten Inaktivität. Die
            vollständige Liste steht in unserer Richtlinie zur Datenaufbewahrung.
          </p>
        </section>
        <section className="stack" aria-labelledby="rights">
          <h2 id="rights">Ihre Rechte</h2>
          <ul>
            <li>
              <strong>Ihre Daten einsehen und mitnehmen:</strong> Laden Sie eine Kopie auf Ihrer{" "}
              <Link href="/app/account">Kontoseite</Link> herunter.
            </li>
            <li>
              <strong>Berichtigen:</strong> Bearbeiten Sie Ihr Profil, Ihre Fahrzeuge und Inhalte
              direkt.
            </li>
            <li>
              <strong>Löschen:</strong> Löschen Sie Ihr Konto auf Ihrer Kontoseite oder in der App.
              Ihre personenbezogenen Daten werden gelöscht; von Ihnen gesendete Nachrichten bleiben
              für die Empfänger erhalten und werden als von einem gelöschten Mitglied angezeigt.
            </li>
            <li>
              <strong>Ihre Meinung ändern:</strong> Schalten Sie optionale Einstellungen jederzeit
              ein oder aus.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="contact">
          <h2 id="contact">Kontakt</h2>
          <p>Ein Ansprechpartner für den Datenschutz wird hier vor dem Start genannt.</p>
        </section>
      </div>
    </>
  );
}
