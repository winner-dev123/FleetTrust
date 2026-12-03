/* Privacy notice, Spanish (es-ES) translation of content/en.tsx. Keep the structure and ids in step with it. */
import { CURRENT_CONSENT_VERSIONS } from "@fleettrust/types";
import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/feedback";
import { PageHero } from "@/components/page-hero";

export const meta: Metadata = {
  title: "Aviso de privacidad",
  description: "Qué datos recoge FleetTrust, para qué, cuánto tiempo los conserva y tus derechos.",
};

/** Privacy notice. DRAFT until legal review (OQ-17); the facts reflect how the product works. */
export function Content() {
  return (
    <>
      <PageHero
        kicker="Legal"
        title="Aviso de privacidad"
        intro={`Versión ${CURRENT_CONSENT_VERSIONS.privacy}`}
      />
      <div className="container container--readable stack stack--lg">
        <header className="stack">
          <Notice tone="caution" title="Borrador">
            <p>
              Este aviso es un borrador pendiente de revisión legal. Describe cómo funciona
              FleetTrust hoy.
            </p>
          </Notice>
        </header>
        <section className="stack" aria-labelledby="collect">
          <h2 id="collect">Qué datos recogemos</h2>
          <ul>
            <li>
              Tu correo electrónico y tu método de inicio de sesión (de Firebase Authentication).
            </li>
            <li>Tu nombre visible y tu zona horaria, si los añades.</li>
            <li>
              Lo que creas: solicitudes de servicio (con el vehículo y el lugar que elijas),
              vehículos, mensajes, artículos, comentarios, listas, contactos de confianza y avisos
              de emergencia.
            </li>
            <li>
              Los documentos que subes para la verificación o para la guantera digital de tu
              vehículo. Están cifrados y solo pueden abrirlos los revisores o las personas con
              quienes los compartas.
            </li>
            <li>
              Tu ubicación, solo cuando la compartes: para una búsqueda, una solicitud o un aviso.
              Las ubicaciones de los avisos se borran cuando el aviso se cierra. La app nunca te
              sigue en segundo plano.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="use">
          <h2 id="use">Para qué</h2>
          <p>
            Para prestar el servicio que has pedido (encontrar proveedores, pedir presupuestos,
            enviar mensajes, avisar a tus contactos), para mantenerlo seguro (moderación, prevención
            de abusos, un registro de auditoría de las acciones del equipo) y, solo si lo aceptas,
            para contar el uso de forma anónima o enviarte novedades del producto.
          </p>
        </section>
        <section className="stack" aria-labelledby="share">
          <h2 id="share">Quién los ve</h2>
          <p>
            Los proveedores ven las solicitudes que les envías. Tus contactos de confianza ven los
            avisos que envías. Los proveedores cercanos solo ven el tipo de problema y una zona
            aproximada. El equipo de FleetTrust ve lo que necesita según su rol, y cada acción del
            equipo queda registrada. Usamos Google Cloud y Firebase para alojar el servicio. No
            vendemos tus datos.
          </p>
        </section>
        <section className="stack" aria-labelledby="keep">
          <h2 id="keep">Cuánto tiempo los conservamos</h2>
          <p>
            Tus datos se conservan mientras tu cuenta esté abierta. Algunos registros se eliminan
            antes: las notificaciones leídas, a los 6 meses; los documentos de verificación, 90 días
            después de la decisión; y los registros de notificaciones push, tras 9 meses de
            inactividad. La lista completa está en nuestra política de conservación de datos.
          </p>
        </section>
        <section className="stack" aria-labelledby="rights">
          <h2 id="rights">Tus derechos</h2>
          <ul>
            <li>
              <strong>Ver y llevarte tus datos:</strong> descarga una copia desde la{" "}
              <Link href="/app/account">página de tu cuenta</Link>.
            </li>
            <li>
              <strong>Corregirlos:</strong> edita directamente tu perfil, tus vehículos y tu
              contenido.
            </li>
            <li>
              <strong>Eliminarlos:</strong> elimina tu cuenta desde la página de tu cuenta o desde
              la app. Tus datos personales se borran; los mensajes que enviaste siguen disponibles
              para quienes los recibieron, como enviados por un miembro eliminado.
            </li>
            <li>
              <strong>Cambiar de opinión:</strong> activa o desactiva las opciones voluntarias en
              cualquier momento.
            </li>
          </ul>
        </section>
        <section className="stack" aria-labelledby="contact">
          <h2 id="contact">Contacto</h2>
          <p>Antes del lanzamiento indicaremos aquí un contacto de privacidad.</p>
        </section>
      </div>
    </>
  );
}
