import { describe, expect, it } from "vitest";
import { portadaDeVideo } from "@/components/pantallas/ListaConvenios";

describe("portadaDeVideo", () => {
  it("usa el .jpg de al lado para los videos del sitio", () => {
    expect(portadaDeVideo("/convenios/amb-movil.mp4")).toBe("/convenios/amb-movil.jpg");
  });
  it("no inventa portada para enlaces externos ni otras rutas", () => {
    expect(portadaDeVideo("https://ejemplo.com/video.mp4")).toBeUndefined();
    expect(portadaDeVideo("/otra/carpeta/video.mp4")).toBeUndefined();
  });
});
