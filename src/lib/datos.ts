import { cache } from "react";
import { claseSuelta, planes, tarifasDe, type Precios, type Tarifas } from "@/data/site";
import type { Novedad } from "./novedades-datos.mjs";
import { TAMANOS_FOTO } from "./novedades-tamanos.mjs";
import { urlPanel } from "./rutas";

/*
 * Precios y novedades desde la API pública del panel (NEXT_PUBLIC_PANEL_URL). Sin la variable, o ante cualquier
 * respuesta que no sea un 200 con JSON válido, salen de content/, así el sitio compila y se ve aunque el panel no
 * esté. Solo se usa desde el servidor: la API no tiene CORS.
 */

/** Cada cuánto se vuelve a preguntar (el panel manda max-age=60) y cuánto se espera la respuesta. */
const REVALIDAR_S = 60;
const ESPERA_MS = 5000;

/** El cuerpo del 200, o undefined si no hay panel configurado o la respuesta no sirve. */
async function pedir(ruta: string): Promise<unknown> {
  const base = urlPanel();
  if (!base) return undefined;
  try {
    const respuesta = await fetch(`${base}${ruta}`, {
      // Una ruta que el panel no conoce redirige a su login: se trata como error, no se sigue.
      redirect: "manual",
      signal: AbortSignal.timeout(ESPERA_MS),
      next: { revalidate: REVALIDAR_S },
    });
    if (respuesta.status !== 200) throw new Error(`respondió ${respuesta.status}`);
    if (!respuesta.headers.get("content-type")?.includes("application/json")) throw new Error("no respondió JSON");
    return await respuesta.json();
  } catch (error) {
    console.warn(`[panel] ${ruta}: ${error instanceof Error ? error.message : error}; se usa content/`);
    return undefined;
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
  const datos = await pedir("/api/publico/precios");
  if (datos === undefined) return { planes, claseSuelta };
  const precios = leerPrecios(datos);
  if (!precios) {
    console.warn("[panel] precios inválidos; se usa content/");
    return { planes, claseSuelta };
  }
  return tarifasDe(precios);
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

/** Las novedades publicadas según el panel, en su orden; null = usar content/. Un [] del panel es "no hay ninguna". */
export async function novedadesDelPanel(): Promise<Novedad[] | null> {
  const base = urlPanel();
  const datos = await pedir("/api/publico/novedades");
  if (!base || datos === undefined) return null;
  const lista = Array.isArray(datos) ? datos.map((dato) => leerNovedad(dato, base)) : null;
  if (!lista || lista.includes(null)) {
    console.warn("[panel] novedades inválidas; se usa content/");
    return null;
  }
  return lista as Novedad[];
}
