/* Terms of service, Portuguese (Portugal) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Termos de serviço",
  description: "As regras de utilização da FleetTrust.",
};

/** Terms of service. DRAFT until legal review (OQ-17). */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Informação legal"
        title="Termos de serviço"
        intro={`Versão ${CURRENT_CONSENT_VERSIONS.terms}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Rascunho">
            <p>Estes termos são um rascunho a aguardar revisão jurídica.</p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="service">
          <h2 id="service">O serviço</h2>
          <p>
            A FleetTrust ajuda a encontrar serviços automóveis, a pedir orçamentos e a obter ajuda
            na estrada. Os preços apresentados são indicativos; o preço final é acordado com o
            prestador e pago diretamente a ele. A FleetTrust não recebe pagamentos.
          </p>
        </section>
        <section className="stack" aria-labelledby="emergency">
          <h2 id="emergency">Emergências</h2>
          <p>
            A FleetTrust não substitui os serviços de emergência. Se alguém estiver em perigo, ligue
            primeiro para o número de emergência local. Os alertas enviados aos seus contactos e aos
            prestadores podem não ser vistos a tempo.
          </p>
        </section>
        <section className="stack" aria-labelledby="conduct">
          <h2 id="conduct">A sua conduta</h2>
          <p>
            Tem de ter 18 anos ou mais. Seja honesto, respeite as outras pessoas e não publique
            conteúdos ilegais, enganosos ou abusivos. Os moderadores podem ocultar conteúdos ou
            suspender contas; pode recorrer das suas decisões.
          </p>
        </section>
        <section className="stack" aria-labelledby="verification">
          <h2 id="verification">Verificação</h2>
          <p>
            Um selo de verificado significa que a FleetTrust verificou documentos relativos a esse
            item. Não é uma recomendação nem uma avaliação de qualidade, e não pode ser comprado com
            planos.
          </p>
        </section>
      </div>
    </>
  );
}
