import Link from "next/link";
import CabeceraFija from "@/components/CabeceraFija";
import Isotipo from "@/components/Isotipo";
import MenuMobile from "@/components/MenuMobile";
import { negocio } from "@/data/site";
import { nombreCorto } from "@/lib/formato";
import { enlaceContacto, enlaceIngreso, navegacion } from "@/lib/rutas";

/** "Entrenamiento y Salud": lo que sigue al nombre corto, en la bajada del logo. */
const bajada = negocio.nombre.slice(nombreCorto.length).trim();

export default function Header() {
  // Con el panel configurado, el botón destacado es "Iniciar sesión" y "Contacto" pasa a ser un link más.
  const ingreso = enlaceIngreso();
  /*
   * El botón no se achica: cuando falta lugar cede primero el texto del logo. Bajada: oculta hasta 576 px y entre
   * 1024 y 1279. Nombre: más chico por debajo de 400 px y oculto por debajo de 375.
   */
  const clases = ingreso
    ? {
        fila: "flex-wrap gap-2 xl:gap-4",
        marca: "marca max-[25rem]:gap-1.5",
        nombre: "marca-nombre max-[25rem]:text-base max-[23.4375rem]:sr-only",
        bajada: "marca-bajada max-[36rem]:sr-only lg:max-xl:sr-only",
        nav: "flex items-center gap-2",
      }
    : { fila: "gap-4", marca: "marca", nombre: "marca-nombre", bajada: "marca-bajada max-[27.5rem]:sr-only", nav: undefined };

  return (
    <CabeceraFija>
      <div className={`contenedor flex min-h-18 items-center justify-between py-3 ${clases.fila}`}>
        {/*
         * Isotipo redibujado + el nombre como texto, armado como el logo horizontal: PUNTO en itálica negra y la
         * bajada chica y espaciada en amarillo. Se lee "Punto Entrenamiento y Salud". Por debajo de 440 px la bajada
         * queda solo para lectores de pantalla, para que entre el botón del menú.
         * TODO: reemplazar el isotipo por el vector original cuando esté.
         */}
        <Link href="/" prefetch={false} className={clases.marca}>
          <Isotipo className="h-10 w-auto shrink-0" />
          <span>
            <span className={clases.nombre}>{nombreCorto}</span>{" "}
            <span className={clases.bajada}>{bajada}</span>
          </span>
        </Link>
        <nav aria-label="Principal" className={clases.nav}>
          <MenuMobile
            enlaces={ingreso ? [...navegacion, enlaceContacto] : navegacion}
            destacado={ingreso ? null : enlaceContacto}
            ingreso={ingreso}
          />
          {/*
           * Sin JavaScript el botón "Menú" no abre nada: se oculta y la lista queda a la vista, en fila y con salto de
           * renglón. Con !important le gana al display: none de la utilidad hidden. Tampoco queda fija: con la lista en
           * fila puede ocupar varios renglones.
           */}
          <noscript>
            <style>{`#menu-principal{display:flex!important;position:static!important;flex-flow:row wrap!important;gap:.25rem .75rem;border:0!important;background:transparent!important;padding:0!important}.btn-menu{display:none!important}header .contenedor{flex-wrap:wrap}.cabecera{position:relative!important}`}</style>
          </noscript>
        </nav>
      </div>
    </CabeceraFija>
  );
}
