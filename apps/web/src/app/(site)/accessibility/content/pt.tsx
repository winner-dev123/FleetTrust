/* Accessibility statement, Portuguese (Portugal) translation of content/en.tsx. Keep the structure and ids in step with it. */
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = { title: "Acessibilidade" };

/** Accessibility statement (WCAG 2.2 AA is the target; known gaps are listed honestly). */
export function Content() {
  return (
    <>
      <PageHero kicker="FleetTrust" title="Acessibilidade" />
      <div className="container container--readable stack">
        <p>
          Queremos que todas as pessoas possam usar a FleetTrust, incluindo quem usa leitores de
          ecrã, teclado, controlo por voz, ampliação ou definições de alto contraste.
        </p>
        <section className="stack" aria-labelledby="aim">
          <h2 id="aim">O que pretendemos</h2>
          <ul>
            <li>Diretrizes de Acessibilidade para o Conteúdo da Web (WCAG) 2.2, nível AA.</li>
            <li>
              Todas as páginas funcionam apenas com o teclado, com um indicador de foco visível.
            </li>
            <li>Os textos e controlos cumprem o contraste de cor AA nos temas claro e escuro.</li>
            <li>As páginas funcionam a partir de 320 píxeis de largura e com zoom até 400%.</li>
            <li>
              O estado nunca depende apenas da cor: os rótulos indicam &quot;verificado&quot; ou
              &quot;não verificado&quot;.
            </li>
            <li>
              Os mapas repetem a informação apresentada numa lista, por isso nada depende de ver o
              mapa.
            </li>
            <li>As animações param quando o seu dispositivo pede movimento reduzido.</li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="checks">
          <h2 id="checks">Como verificamos</h2>
          <p>
            Verificações automáticas de acessibilidade (axe) são executadas em cada alteração para
            cada página, num ecrã grande e num ecrã de telemóvel de 320 píxeis, juntamente com
            testes de teclado e de tamanho de ecrã. As verificações automáticas não detetam tudo,
            por isso agradecemos as comunicações de pessoas que usam tecnologias de apoio.
          </p>
        </section>
        <section className="stack" aria-labelledby="limits">
          <h2 id="limits">Limitações conhecidas</h2>
          <ul>
            <li>
              Os fundos dos mapas vêm de um fornecedor de mapas e podem não cumprir os requisitos de
              contraste.
            </li>
            <li>
              Os conteúdos escritos por membros (artigos, comentários) podem não ter descrições de
              imagens.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="report">
          <h2 id="report">Comunique-nos um problema</h2>
          <p>
            Se algo não funcionar para si, indique-nos a página e o que aconteceu. Um contacto de
            apoio será indicado aqui antes do lançamento.
          </p>
        </section>
      </div>
    </>
  );
}
