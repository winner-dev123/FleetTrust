/* Terms of service, Spanish (es-ES) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Condiciones del servicio",
  description: "Las normas para usar FleetTrust.",
};

/** Terms of service. DRAFT until legal review (OQ-17). */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Legal"
        title="Condiciones del servicio"
        intro={`Versión ${CURRENT_CONSENT_VERSIONS.terms}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Borrador">
            <p>Estas condiciones son un borrador pendiente de revisión legal.</p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="service">
          <h2 id="service">El servicio</h2>
          <p>
            FleetTrust te ayuda a encontrar servicios para vehículos, pedir presupuestos y conseguir
            ayuda en carretera. Los precios mostrados son orientativos; acuerdas el precio final con
            el proveedor y le pagas directamente. FleetTrust no gestiona pagos.
          </p>
        </section>
        <section className="stack" aria-labelledby="emergency">
          <h2 id="emergency">Emergencias</h2>
          <p>
            FleetTrust no sustituye a los servicios de emergencia. Si alguien está en peligro, llama
            primero al número de emergencias local. Es posible que tus contactos y los proveedores
            no vean los avisos a tiempo.
          </p>
        </section>
        <section className="stack" aria-labelledby="conduct">
          <h2 id="conduct">Tu conducta</h2>
          <p>
            Debes tener 18 años o más. Sé honesto, respeta a los demás y no publiques contenido
            ilegal, engañoso u ofensivo. Los moderadores pueden ocultar contenido o suspender
            cuentas; puedes recurrir sus decisiones.
          </p>
        </section>
        <section className="stack" aria-labelledby="verification">
          <h2 id="verification">Verificación</h2>
          <p>
            Una insignia de verificado significa que FleetTrust comprobó los documentos de ese
            elemento. No es una recomendación ni una valoración de calidad, y no se puede comprar
            con un plan.
          </p>
        </section>
      </div>
    </>
  );
}
