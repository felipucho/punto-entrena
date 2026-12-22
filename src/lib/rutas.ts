export type Enlace = { href: string; label: string };

/** Links de la nav principal, en orden. "Contacto" va aparte: es el botón destacado mientras no haya ingreso al panel. */
export const navegacion: readonly Enlace[] = [
  { href: "/planes", label: "Planes" },
  { href: "/horarios", label: "Horarios" },
  { href: "/instalaciones", label: "Instalaciones" },
  { href: "/equipo", label: "Equipo" },
  { href: "/objetivos", label: "Objetivos" },
  { href: "/novedades", label: "Novedades" },
  { href: "/faq", label: "Preguntas" },
];

export const enlaceContacto: Enlace = { href: "/contacto", label: "Contacto" };

/**
 * Acceso al panel de socios y profes, que es otra aplicación en otro dominio (no confundir con /panel, el de este
 * sitio). Sale de NEXT_PUBLIC_PANEL_URL, que queda fija al compilar. Sin una URL http(s) válida devuelve null y el
 * link no se dibuja: el sitio nunca publica un enlace roto.
 */
export function enlaceIngreso(base: string | undefined = process.env.NEXT_PUBLIC_PANEL_URL): Enlace | null {
  const url = URL.parse(base?.trim() ?? "");
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
  return { href: `${url.origin}${url.pathname.replace(/\/+$/, "")}/login`, label: "Iniciar sesión" };
}

/** Las 11 rutas del sitio, para el sitemap. */
export const rutas = [
  "/",
  "/planes",
  "/horarios",
  "/instalaciones",
  "/equipo",
  "/objetivos",
  "/novedades",
  "/faq",
  "/contacto",
  "/privacidad",
  "/terminos",
] as const;

export type Ruta = (typeof rutas)[number];
