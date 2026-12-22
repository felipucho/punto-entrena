import { afterEach, describe, expect, it, vi } from "vitest";
import { enlaceIngreso } from "@/lib/rutas";

describe("enlaceIngreso", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sin la variable no hay link", () => {
    vi.stubEnv("NEXT_PUBLIC_PANEL_URL", undefined);
    expect(enlaceIngreso()).toBeNull();
  });

  it.each(["", "   ", "gestion.puntoentrena.com", "/login", "javascript:alert(1)", "ftp://panel.example", "https://u:p@panel.example"])(
    "con un valor inválido (%j) no hay link",
    (valor) => {
      expect(enlaceIngreso(valor)).toBeNull();
    },
  );

  it.each([
    ["https://gestion.puntoentrena.com", "https://gestion.puntoentrena.com/login"],
    [" https://gestion.puntoentrena.com/ ", "https://gestion.puntoentrena.com/login"],
    ["http://127.0.0.1:8080", "http://127.0.0.1:8080/login"],
    ["https://panel.example/gestion/?a=1#b", "https://panel.example/gestion/login"],
  ])("con %j apunta a %j", (valor, href) => {
    vi.stubEnv("NEXT_PUBLIC_PANEL_URL", valor);
    expect(enlaceIngreso()).toEqual({ href, label: "Iniciar sesión" });
  });
});
