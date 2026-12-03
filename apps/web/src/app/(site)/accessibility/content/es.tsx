/* Accessibility statement, Spanish (es-ES) translation of content/en.tsx. Keep the structure and ids in step with it. */
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = { title: "Accesibilidad" };

/** Accessibility statement (WCAG 2.2 AA is the target; known gaps are listed honestly). */
export function Content() {
  return (
    <>
      <PageHero kicker="FleetTrust" title="Accesibilidad" />
      <div className="container container--readable stack">
        <p>
          Queremos que todo el mundo pueda usar FleetTrust, también las personas que usan lectores
          de pantalla, teclado, control por voz, ampliación o ajustes de alto contraste.
        </p>
        <h2>Nuestro objetivo</h2>
        <ul>
          <li>Pautas de Accesibilidad para el Contenido Web (WCAG) 2.2, nivel AA.</li>
          <li>
            Todas las páginas funcionan solo con el teclado, con un indicador de foco visible.
          </li>
          <li>
            Los textos y controles cumplen el contraste de color AA en los temas claro y oscuro.
          </li>
          <li>Las páginas funcionan desde 320 píxeles de ancho y con un zoom del 400 %.</li>
          <li>
            El estado nunca depende solo del color: las etiquetas dicen &quot;verificado&quot; o
            &quot;no verificado&quot;.
          </li>
          <li>
            Los mapas repiten la información que se muestra en una lista, así que nada depende de
            ver el mapa.
          </li>
          <li>Las animaciones se detienen cuando tu dispositivo pide reducir el movimiento.</li>
        </ul>
        <h2>Cómo lo comprobamos</h2>
        <p>
          Con cada cambio se ejecutan comprobaciones automáticas de accesibilidad (axe) en cada
          página, en una pantalla grande y en una pantalla de teléfono de 320 píxeles, junto con
          pruebas de teclado y de tamaño de pantalla. Las comprobaciones automáticas no lo detectan
          todo, así que agradecemos los avisos de quienes usan tecnologías de apoyo.
        </p>
        <h2>Limitaciones conocidas</h2>
        <ul>
          <li>
            Los fondos de mapa proceden de un proveedor de mapas y puede que no cumplan los
            requisitos de contraste.
          </li>
          <li>
            Puede que el contenido escrito por miembros (artículos, comentarios) no tenga
            descripciones de imágenes.
          </li>
        </ul>
        <h2>Cuéntanos un problema</h2>
        <p>
          Si algo no te funciona, dinos en qué página y qué ha pasado. Antes del lanzamiento
          indicaremos aquí un contacto de soporte.
        </p>
      </div>
    </>
  );
}
