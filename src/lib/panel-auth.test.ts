import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_FALLOS_USUARIO } from "./panel-bloqueo";
import { hashearClave } from "./panel-claves";

const { galletas } = vi.hoisted(() => ({ galletas: new Map<string, string>() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "1.1.1.1" }),
  cookies: async () => ({ get: (n: string) => (galletas.has(n) ? { value: galletas.get(n) } : undefined), set: (n: string, v: string) => galletas.set(n, v) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { iniciarSesion } from "./panel-auth";

type Fila = Record<string, unknown> & { id: number };
const CLAVE = "clave-inventada-para-la-prueba";
let intentos: Fila[];
let usuarios: Fila[];
let sesiones: Fila[];

/** Supabase en memoria, con demora: sin ella los pedidos simultáneos no se cruzarían. */
async function baseFalsa(url: string | URL | Request, init: RequestInit = {}): Promise<Response> {
  await new Promise((r) => setTimeout(r, 5));
  const u = new URL(String(url));
  const tabla = u.pathname.split("/").pop();
  const filas = tabla === "intentos" ? intentos : tabla === "usuarios" ? usuarios : sesiones;
  const cumple = (f: Fila) =>
    [...u.searchParams].every(([k, v]) => {
      if (k === "select" || k === "order" || k === "limit") return true;
      const [op, valor] = [v.slice(0, v.indexOf(".")), v.slice(v.indexOf(".") + 1)];
      if (op === "eq") return String(f[k]) === valor;
      const [a, b] = [Date.parse(String(f[k])), Date.parse(valor)];
      return op === "gt" ? a > b : a < b;
    });
  const json = (x: unknown) => new Response(JSON.stringify(x));
  if (init.method === "POST") {
    const fila = { id: filas.length + 1000, creado_el: new Date().toISOString(), ...JSON.parse(String(init.body)) } as Fila;
    filas.push(fila);
    return json([fila]);
  }
  const elegidas = filas.filter(cumple);
  if (init.method === "PATCH") elegidas.forEach((f) => Object.assign(f, JSON.parse(String(init.body))));
  if (init.method === "DELETE") elegidas.forEach((f) => filas.splice(filas.indexOf(f), 1));
  return json(elegidas);
}

beforeEach(async () => {
  galletas.clear();
  intentos = [];
  sesiones = [];
  usuarios = [{ id: 1, usuario: "mati", activo: true, clave_hash: await hashearClave(CLAVE) }];
  vi.stubEnv("SUPABASE_URL", "http://base.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "falsa");
  vi.stubGlobal("fetch", vi.fn(baseFalsa));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const esMala = (r: { ok: boolean; error?: string }) => r.error === "Usuario o contraseña incorrectos.";

describe("iniciarSesion", () => {
  it("con muchos pedidos a la vez no se prueban más claves que el límite", async () => {
    const r = await Promise.all(Array.from({ length: 30 }, (_, i) => iniciarSesion("mati", `mala-${i}`)));
    expect(r.filter(esMala).length).toBeLessThanOrEqual(MAX_FALLOS_USUARIO);
    expect(r.every((x) => !x.ok)).toBe(true);
  });

  it("con 5 fallos recientes bloquea, aunque la clave sea la correcta", async () => {
    intentos = Array.from({ length: MAX_FALLOS_USUARIO }, (_, i) => ({ id: i + 1, usuario: "mati", ip: "2.2.2.2", exito: false, creado_el: new Date().toISOString() }));
    const r = await iniciarSesion("mati", CLAVE);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Demasiados intentos") });
    // El rechazado por bloqueo no queda anotado: insistir no alarga la espera.
    expect(intentos).toHaveLength(MAX_FALLOS_USUARIO);
    expect(sesiones).toHaveLength(0);
  });

  it("con la clave correcta entra, y ese intento queda como éxito", async () => {
    expect(await iniciarSesion("Mati ", CLAVE)).toEqual({ ok: true });
    expect(intentos).toMatchObject([{ usuario: "mati", exito: true }]);
    expect(sesiones).toHaveLength(1);
    expect(galletas.get("punto_panel")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("si la base falla, no entra nadie", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    expect((await iniciarSesion("mati", CLAVE)).ok).toBe(false);
    expect(galletas.size).toBe(0);
  });
});
