/* Accessibility statement, German (de-DE) translation of content/en.tsx. Keep the structure and ids in step with it. */
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = { title: "Barrierefreiheit" };

/** Accessibility statement (WCAG 2.2 AA is the target; known gaps are listed honestly). */
export function Content() {
  return (
    <>
      <PageHero kicker="FleetTrust" title="Barrierefreiheit" />
      <div className="container container--readable stack">
        <p>
          Wir möchten, dass alle FleetTrust nutzen können, auch Menschen, die Screenreader,
          Tastatur, Sprachsteuerung, Vergrößerung oder Einstellungen mit hohem Kontrast verwenden.
        </p>
        <section className="stack" aria-labelledby="aim">
          <h2 id="aim">Unser Ziel</h2>
          <ul>
            <li>Web Content Accessibility Guidelines (WCAG) 2.2, Stufe AA.</li>
            <li>Jede Seite funktioniert allein mit der Tastatur, mit sichtbarer Fokusanzeige.</li>
            <li>
              Texte und Bedienelemente erfüllen den AA-Farbkontrast im hellen und dunklen Design.
            </li>
            <li>Seiten funktionieren ab 320 Pixel Breite und bei einer Vergrößerung auf 400 %.</li>
            <li>
              Ein Status hängt nie allein von der Farbe ab: Labels sagen „verifiziert“ oder „nicht
              verifiziert“.
            </li>
            <li>
              Karten wiederholen Informationen, die in einer Liste stehen, sodass nichts davon
              abhängt, die Karte zu sehen.
            </li>
            <li>Animationen stoppen, wenn Ihr Gerät reduzierte Bewegung anfordert.</li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="checks">
          <h2 id="checks">Wie wir prüfen</h2>
          <p>
            Automatische Barrierefreiheitsprüfungen (axe) laufen bei jeder Änderung für jede Seite,
            auf einem großen Bildschirm und auf einem 320 Pixel breiten Telefonbildschirm, zusammen
            mit Tests für Tastatur und Bildschirmgrößen. Automatische Prüfungen finden nicht alles,
            deshalb freuen wir uns über Hinweise von Menschen, die assistive Technologien nutzen.
          </p>
        </section>
        <section className="stack" aria-labelledby="limits">
          <h2 id="limits">Bekannte Einschränkungen</h2>
          <ul>
            <li>
              Kartenhintergründe stammen von einem Kartenanbieter und erfüllen möglicherweise nicht
              die Kontrastanforderungen.
            </li>
            <li>
              Von Mitgliedern verfasste Inhalte (Artikel, Kommentare) haben möglicherweise keine
              Bildbeschreibungen.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="report">
          <h2 id="report">Melden Sie uns ein Problem</h2>
          <p>
            Wenn etwas für Sie nicht funktioniert, teilen Sie uns bitte mit, auf welcher Seite und
            was passiert ist. Ein Support-Kontakt wird hier vor dem Start genannt.
          </p>
        </section>
      </div>
    </>
  );
}
