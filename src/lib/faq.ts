import { negocio, preguntas, type ClaveInterpolada, type Pregunta, type Tarifas } from "@/data/site";
import { formatearLista, formatearPrecio } from "@/lib/formato";

/** Línea del descuento familiar, usada en /faq y en /planes. */
export function textoDescuentoFamiliar(): string {
  const { porcentaje, familiares } = negocio.descuentoFamiliar;
  return `Si entrenás con un familiar, hay un ${porcentaje} % de descuento. Vale para ${formatearLista(familiares)}.`;
}

const respuestasInterpoladas: Record<ClaveInterpolada, (tarifas: Tarifas) => string> = {
  descuentoFamiliar: () => {
    const { porcentaje, familiares } = negocio.descuentoFamiliar;
    return `Sí, hay un ${porcentaje} % de descuento. Vale para ${formatearLista(familiares)}.`;
  },
  edadMinima: () =>
    `Desde los ${negocio.edadMinima} años.`,
  claseSuelta: ({ claseSuelta }) =>
    `Sí, con un ${claseSuelta.nombre.toLowerCase()}, que sale ${formatearPrecio(claseSuelta.precio)}. Si te gusta, después elegís el plan.`,
};

function respuestaDe(pregunta: Pregunta, tarifas: Tarifas): string {
  return typeof pregunta.respuesta === "string"
    ? pregunta.respuesta
    : respuestasInterpoladas[pregunta.respuesta.interpolar](tarifas);
}

/** Preguntas del FAQ con todas las respuestas ya armadas desde los datos. */
export function preguntasResueltas(tarifas: Tarifas): { pregunta: string; respuesta: string }[] {
  return preguntas.map((p) => ({ pregunta: p.pregunta, respuesta: respuestaDe(p, tarifas) }));
}
