/* Privacy notice, Italian translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Informativa sulla privacy",
  description:
    "Cosa raccoglie FleetTrust, perché, per quanto tempo lo conserva e quali sono i tuoi diritti.",
};

/** Privacy notice. DRAFT until legal review (OQ-17); the facts reflect how the product works. */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Note legali"
        title="Informativa sulla privacy"
        intro={`Versione ${CURRENT_CONSENT_VERSIONS.privacy}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Bozza">
            <p>
              Questa informativa è una bozza in attesa di revisione legale. Descrive come funziona
              FleetTrust oggi.
            </p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="collect">
          <h2 id="collect">Cosa raccogliamo</h2>
          <ul>
            <li>Il tuo indirizzo email e il metodo di accesso (da Firebase Authentication).</li>
            <li>Il tuo nome visualizzato e il fuso orario, se li aggiungi.</li>
            <li>
              Ciò che crei: richieste di servizio (con il veicolo e il luogo che scegli), veicoli,
              messaggi, articoli, commenti, elenchi, contatti fidati e avvisi di emergenza.
            </li>
            <li>
              I documenti che carichi per la verifica o nell&apos;archivio del tuo veicolo. Sono
              crittografati e possono aprirli solo i revisori o le persone con cui li condividi.
            </li>
            <li>
              La tua posizione solo quando la condividi: per una ricerca, una richiesta o un avviso.
              Le posizioni degli avvisi vengono cancellate quando l&apos;avviso si chiude.
              L&apos;app non ti traccia mai in background.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="use">
          <h2 id="use">Perché</h2>
          <p>
            Per fornire il servizio che hai chiesto (trovare fornitori, chiedere preventivi, inviare
            messaggi, avvisare i tuoi contatti), per mantenerlo sicuro (moderazione, prevenzione
            degli abusi, un registro di audit delle azioni dello staff) e, solo se acconsenti, per
            contare l&apos;utilizzo in forma anonima o inviarti novità sul prodotto.
          </p>
        </section>
        <section className="stack" aria-labelledby="share">
          <h2 id="share">Chi li vede</h2>
          <p>
            I fornitori vedono le richieste che invii loro. I contatti fidati vedono gli avvisi che
            invii. I fornitori nelle vicinanze vedono solo il tipo di problema e una zona
            approssimativa. Lo staff di FleetTrust vede ciò che serve al proprio ruolo e ogni azione
            dello staff viene registrata. Usiamo Google Cloud e Firebase per ospitare il servizio.
            Non vendiamo i tuoi dati.
          </p>
        </section>
        <section className="stack" aria-labelledby="keep">
          <h2 id="keep">Per quanto tempo li conserviamo</h2>
          <p>
            I tuoi dati restano finché il tuo account è aperto. Alcuni dati vengono eliminati prima:
            le notifiche lette dopo 6 mesi, i documenti di verifica 90 giorni dopo una decisione e
            le registrazioni per le notifiche push dopo 9 mesi di inattività. L&apos;elenco completo
            è nella nostra politica di conservazione dei dati.
          </p>
        </section>
        <section className="stack" aria-labelledby="rights">
          <h2 id="rights">I tuoi diritti</h2>
          <ul>
            <li>
              <strong>Vedere e portare con te i tuoi dati:</strong> scaricane una copia dalla{" "}
              <Link href="/app/account">pagina del tuo account</Link>.
            </li>
            <li>
              <strong>Correggerli:</strong> modifica direttamente profilo, veicoli e contenuti.
            </li>
            <li>
              <strong>Eliminarli:</strong> elimina il tuo account dalla pagina del tuo account o
              dall&apos;app. I tuoi dati personali vengono cancellati; i messaggi che hai inviato
              restano a chi li ha ricevuti, mostrati come inviati da un membro eliminato.
            </li>
            <li>
              <strong>Cambiare idea:</strong> attiva o disattiva le scelte facoltative in qualsiasi
              momento.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="contact">
          <h2 id="contact">Contatti</h2>
          <p>Prima del lancio indicheremo qui un contatto per la privacy.</p>
        </section>
      </div>
    </>
  );
}
