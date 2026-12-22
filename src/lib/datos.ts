import { cache } from "react";
import { claseSuelta, planes, tarifasDe, type Precios, type Tarifas } from "@/data/site";
import type { Novedad } from "./novedades-datos.mjs";
import { TAMANOS_FOTO } from "./novedades-tamanos.mjs";
import { urlPanel } from "./rutas";

/*
 * Precios y novedades desde la API pública del panel (NEXT_PUBLIC_PANEL_URL). Sin la variable salen de content/.
 * Con ella, cualquier respuesta que no sea un 200 con datos válidos es un error:
 *  - al regenerar una página ya publicada se deja propagar, y Next sigue sirviendo la última buena (nunca se
 *    reemplazan los precios vigentes por los de content/, que pueden ser viejos);
 *  - al compilar (y en `next dev`) todavía no hay nada bueno que conservar: sale content/, así el build no depende
 *    de que el panel esté arriba.
 * Solo se usa desde el servidor: la API no tiene CORS.
 */

/** Cada cuánto se vuelve a preguntar (el panel manda max-age=60) y cuánto se espera la respuesta. */
const REVALIDAR_S = 60;
const ESPERA_MS = 5000;

/** Sitio ya compilado y sirviendo: hay una página anterior que conservar. */
const regenerando = () => process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";

/** Los datos de la ruta ya validados por `leer`, o null si corresponde usar content/. */
async function pedir<T>(ruta: string, leer: (cuerpo: unknown, base: string) => T | null): Promise<T | null> {
  const base = urlPanel();
  if (!base) return null;
  try {
    const respuesta = await fetch(`${base}${ruta}`, {
      // Una ruta que el panel no conoce redirige a su login: se trata como error, no se sigue.
      redirect: "manual",
      signal: AbortSignal.timeout(ESPERA_MS),
      next: { revalidate: REVALIDAR_S },
    });
    if (respuesta.status !== 200) throw new Error(`respondió ${respuesta.status}`);
    if (!respuesta.headers.get("content-type")?.includes("application/json")) throw new Error("no respondió JSON");
    const datos = leer(await respuesta.json(), base);
    if (datos === null) throw new Error("datos inválidos");
    return datos;
  } catch (error) {
    const motivo = `[panel] ${ruta}: ${error instanceof Error ? error.message : error}`;
    if (regenerando()) throw new Error(motivo, { cause: error });
    console.warn(`${motivo}; se usa content/`);
    return null;
  }
}

const esEnteroPositivo = (valor: unknown): valor is number => Number.isInteger(valor) && (valor as number) > 0;
const esTexto = (valor: unknown): valor is string => typeof valor === "string" && valor.trim() !== "";
const esObjeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === "object" && valor !== null;

const CLAVES_PRECIOS = ["unaVez", "dosVeces", "tresVeces", "paseLibre", "dia"] as const;

/** Los cinco precios, o null si falta alguno o no es un entero mayor que cero. */
export function leerPrecios(datos: unknown): Precios | null {
  if (!esObjeto(datos) || !CLAVES_PRECIOS.every((clave) => esEnteroPositivo(datos[clave]))) return null;
  return Object.fromEntries(CLAVES_PRECIOS.map((clave) => [clave, datos[clave]])) as Precios;
}

/** Planes y día suelto con el precio vigente. cache() evita repetir el cálculo dentro de un mismo render. */
export const tarifas = cache(async (): Promise<Tarifas> => {
  const precios = await pedir("/api/publico/precios", leerPrecios);
  return precios ? tarifasDe(precios) : { planes, claseSuelta };
});

function leerNovedad(dato: unknown, base: string): Novedad | null {
  if (!esObjeto(dato)) return null;
  const { titulo, fecha, texto, foto, foto_ancho: ancho, foto_alto: alto, tamano } = dato;
  if (!esTexto(titulo) || !esTexto(texto)) return null;
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fecha)) return null;
  const medida = TAMANOS_FOTO.find((t) => t === tamano);
  if (!medida) return null;
  if (foto !== null && (typeof foto !== "string" || !/^\/api\/publico\/fotos\/[\w-][\w.-]*$/.test(foto))) return null;
  // Sin las medidas no se puede reservar el lugar: la novedad sale igual, sin foto.
  const conFoto = foto !== null && esEnteroPositivo(ancho) && esEnteroPositivo(alto);
  return { titulo, fecha, texto, tamano: medida, ...(conFoto ? { foto: { src: `${base}${foto}`, ancho, alto } } : {}) };
}

/** La lista entera, o null si algo en ella no sirve. */
function leerNovedades(cuerpo: unknown, base: string): Novedad[] | null {
  if (!Array.isArray(cuerpo)) return null;
  const lista = cuerpo.map((dato) => leerNovedad(dato, base));
  return lista.includes(null) ? null : (lista as Novedad[]);
}

/** Las novedades publicadas según el panel, en su orden; null = usar content/. Un [] del panel es "no hay ninguna". */
export function novedadesDelPanel(): Promise<Novedad[] | null> {
  return pedir("/api/publico/novedades", leerNovedades);
}
