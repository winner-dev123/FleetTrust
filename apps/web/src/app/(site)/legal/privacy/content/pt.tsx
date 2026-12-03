/* Privacy notice, Portuguese (Portugal) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Aviso de privacidade",
  description:
    "O que a FleetTrust recolhe, porquê, durante quanto tempo é conservado e quais são os seus direitos.",
};

/** Privacy notice. DRAFT until legal review (OQ-17); the facts reflect how the product works. */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Informação legal"
        title="Aviso de privacidade"
        intro={`Versão ${CURRENT_CONSENT_VERSIONS.privacy}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Rascunho">
            <p>
              Este aviso é um rascunho a aguardar revisão jurídica. Descreve como a FleetTrust
              funciona atualmente.
            </p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="collect">
          <h2 id="collect">O que recolhemos</h2>
          <ul>
            <li>
              O seu endereço de email e o método de início de sessão (através do Firebase
              Authentication).
            </li>
            <li>O seu nome de apresentação e fuso horário, se os adicionar.</li>
            <li>
              O que cria: pedidos de serviço (com o veículo e o local que escolher), veículos,
              mensagens, artigos, comentários, listas, contactos de confiança e alertas de
              emergência.
            </li>
            <li>
              Documentos que carrega para verificação ou para o cofre do seu veículo. São
              encriptados e só os revisores ou as pessoas com quem os partilhar os podem abrir.
            </li>
            <li>
              A sua localização apenas quando a partilha: para uma pesquisa, um pedido ou um alerta.
              As localizações dos alertas são apagadas quando o alerta é fechado. A app nunca o
              localiza em segundo plano.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="use">
          <h2 id="use">Porquê</h2>
          <p>
            Para prestar o serviço que pediu (encontrar prestadores, pedir orçamentos, enviar
            mensagens, alertar os seus contactos), para o manter seguro (moderação, prevenção de
            abusos, um registo de auditoria das ações da equipa) e, apenas se concordar, para contar
            utilizações de forma anónima ou enviar novidades do produto.
          </p>
        </section>
        <section className="stack" aria-labelledby="share">
          <h2 id="share">Quem tem acesso</h2>
          <p>
            Os prestadores veem os pedidos que lhes envia. Os contactos de confiança veem os alertas
            que cria. Os prestadores próximos veem apenas o tipo de problema e uma zona aproximada.
            A equipa da FleetTrust vê o que a sua função exige, e todas as ações da equipa são
            registadas. Usamos o Google Cloud e o Firebase para alojar o serviço. Não vendemos os
            seus dados.
          </p>
        </section>
        <section className="stack" aria-labelledby="keep">
          <h2 id="keep">Durante quanto tempo os conservamos</h2>
          <p>
            Os seus dados são conservados enquanto a sua conta estiver aberta. Alguns registos são
            eliminados mais cedo: as notificações lidas após 6 meses, os documentos de verificação
            90 dias após uma decisão e os registos de notificações push após 9 meses de inatividade.
            A lista completa consta da nossa política de conservação de dados.
          </p>
        </section>
        <section className="stack" aria-labelledby="rights">
          <h2 id="rights">Os seus direitos</h2>
          <ul>
            <li>
              <strong>Ver e levar os seus dados:</strong> transfira uma cópia a partir da{" "}
              <Link href="/app/account">página da sua conta</Link>.
            </li>
            <li>
              <strong>Corrigi-los:</strong> edite diretamente o seu perfil, veículos e conteúdos.
            </li>
            <li>
              <strong>Eliminá-los:</strong> elimine a sua conta a partir da página da sua conta ou
              da app. Os seus dados pessoais são apagados; as mensagens que enviou continuam
              visíveis para quem as recebeu, apresentadas como de um membro eliminado.
            </li>
            <li>
              <strong>Mudar de ideias:</strong> ative ou desative as opções facultativas em qualquer
              momento.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="contact">
          <h2 id="contact">Contacto</h2>
          <p>Um contacto para questões de privacidade será indicado aqui antes do lançamento.</p>
        </section>
      </div>
    </>
  );
}
