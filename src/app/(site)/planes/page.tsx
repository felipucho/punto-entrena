import contenido from "@content/paginas/planes.json";
import JsonLd from "@/components/JsonLd";
import Planes from "@/components/paginas/Planes";
import { negocio } from "@/data/site";
import { tarifas } from "@/lib/datos";
import { formatearPrecio, precioPorClase } from "@/lib/formato";
import { paseLibre } from "@/lib/planes";
import { jsonLdMigas, metadataDePagina } from "@/lib/seo";

const { localidad } = negocio.direccion;

export async function generateMetadata() {
  const { planes, claseSuelta } = await tarifas();
  const pase = paseLibre(planes);
  const masBarato = planes.reduce((a, b) => (b.precio < a.precio ? b : a));
  return metadataDePagina({
    titulo: "Planes y precios",
    descripcion: `Planes de gimnasio en ${localidad} desde ${formatearPrecio(masBarato.precio)} por mes. Con el ${pase.nombre.toLowerCase()}, cada día te sale ${formatearPrecio(precioPorClase(pase))}. Para probar, un ${claseSuelta.nombre.toLowerCase()} sale ${formatearPrecio(claseSuelta.precio)}.`,
    ruta: "/planes",
  });
}

// Los textos se leen del JSON al compilar.
export default function Pagina() {
  return (
    <>
      <Planes c={contenido} />

      <JsonLd datos={jsonLdMigas("/planes")} />
    </>
  );
}
