import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { planes } from "@/data/site";
import { novedadesDelPanel, tarifas } from "@/lib/datos";
import { novedades } from "@/lib/novedades";

const PANEL = "https://panel.example";
const PRECIOS = { unaVez: 1000, dosVeces: 2000, tresVeces: 3000, paseLibre: 4000, dia: 500 };
const ITEM = {
  slug: "finde-largo",
  titulo: "Finde Largo",
  fecha: "2026-12-04T12:31",
  texto: "Lunes abierto",
  foto: "/api/publico/fotos/img_1.webp",
  foto_ancho: 1600,
  foto_alto: 1067,
  tamano: "mediana",
};

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

const fetchFalso = vi.fn<typeof fetch>();
const responder = (respuesta: () => Response) => fetchFalso.mockImplementation(async () => respuesta());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_PANEL_URL", PANEL);
  vi.stubGlobal("fetch", fetchFalso);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchFalso.mockReset();
});

const locales = planes.map((plan) => plan.precio);
const preciosVigentes = async () => (await tarifas()).planes.map((plan) => plan.precio);

/** Respuestas que no sirven: en todas se usa content/. */
const FALLAS: [string, () => Response][] = [
  ["503", () => json({ error: "Sin precios cargados." }, 503)],
  ["redirección", () => new Response(null, { status: 303, headers: { location: "/login" } })],
  ["HTML", () => new Response("<!doctype html>", { headers: { "content-type": "text/html" } })],
  ["JSON roto", () => new Response("{", { headers: { "content-type": "application/json" } })],
  ["objeto vacío", () => json({})],
];

describe("sin panel configurado", () => {
  it("no pide nada y usa content/", async () => {
    vi.stubEnv("NEXT_PUBLIC_PANEL_URL", "");
    expect(await preciosVigentes()).toEqual(locales);
    expect(await novedadesDelPanel()).toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe("precios del panel", () => {
  it("usa los de la API, sin seguir redirecciones y revalidando cada 60 s", async () => {
    responder(() => json(PRECIOS));
    expect(await preciosVigentes()).toEqual([1000, 2000, 3000, 4000]);
    expect((await tarifas()).claseSuelta.precio).toBe(500);
    expect(fetchFalso).toHaveBeenCalledWith(
      `${PANEL}/api/publico/precios`,
      expect.objectContaining({ redirect: "manual", next: { revalidate: 60 } }),
    );
  });

  it.each([
    ...FALLAS,
    ["un cero", () => json({ ...PRECIOS, dia: 0 })],
    ["un precio como texto", () => json({ ...PRECIOS, unaVez: "1000" })],
  ] as [string, () => Response][])("con %s usa content/", async (_caso, respuesta) => {
    responder(respuesta);
    expect(await preciosVigentes()).toEqual(locales);
  });

  it("si no contesta usa content/", async () => {
    fetchFalso.mockRejectedValue(new TypeError("fetch failed"));
    expect(await preciosVigentes()).toEqual(locales);
  });
});

describe("novedades del panel", () => {
  it("arma la foto con la URL del panel y sus medidas", async () => {
    responder(() => json([ITEM]));
    expect(await novedades()).toEqual([
      {
        titulo: ITEM.titulo,
        fecha: ITEM.fecha,
        texto: ITEM.texto,
        tamano: "mediana",
        foto: { src: `${PANEL}${ITEM.foto}`, ancho: 1600, alto: 1067 },
      },
    ]);
  });

  it.each([
    ["sin foto", { foto: null, foto_ancho: null, foto_alto: null }],
    ["sin medidas", { foto_ancho: null, foto_alto: undefined }],
  ])("%s sale sin foto", async (_caso, cambios) => {
    responder(() => json([{ ...ITEM, ...cambios }]));
    const [novedad] = await novedades();
    expect(novedad.titulo).toBe(ITEM.titulo);
    expect(novedad).not.toHaveProperty("foto");
  });

  it("una lista vacía es que no hay ninguna", async () => {
    responder(() => json([]));
    expect(await novedades()).toEqual([]);
  });

  it.each([
    ...FALLAS,
    ["fecha mal escrita", () => json([{ ...ITEM, fecha: "4/12" }])],
    ["foto de otro host", () => json([{ ...ITEM, foto: "https://otro.example/a.webp" }])],
    ["foto fuera de la ruta", () => json([{ ...ITEM, foto: "/api/publico/fotos/../x" }])],
    ["tamaño desconocido", () => json([{ ...ITEM, tamano: "enorme" }])],
  ] as [string, () => Response][])("con %s usa content/", async (_caso, respuesta) => {
    responder(respuesta);
    expect(await novedadesDelPanel()).toBeNull();
  });
});

describe("con la página ya publicada", () => {
  beforeEach(() => vi.stubEnv("NODE_ENV", "production"));

  it.each([
    ...FALLAS,
    ["panel caído", () => { throw new TypeError("fetch failed"); }],
  ] as [string, () => Response][])("con %s propaga el error para conservar la última buena", async (_caso, respuesta) => {
    responder(respuesta);
    await expect(tarifas()).rejects.toThrow("[panel] /api/publico/precios");
    await expect(novedadesDelPanel()).rejects.toThrow("[panel] /api/publico/novedades");
  });

  it("al compilar usa content/", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    responder(() => json({}, 503));
    expect(await preciosVigentes()).toEqual(locales);
    expect(await novedadesDelPanel()).toBeNull();
  });
});
