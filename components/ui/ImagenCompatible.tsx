import type { ImgHTMLAttributes } from "react";

/**
 * Safari en macOS 10.15 (Catalina) o anterior no abre WebP, ni siquiera con
 * Safari 14 o 15: lo trae el sistema desde macOS 11. Por eso cada imagen
 * WebP del propio sitio («/….webp» dentro de `public/`) tiene al lado una
 * copia «.png» con el mismo nombre, y aquí la usamos de respaldo.
 * Devuelve null si `src` no es un WebP del sitio (bucket, blob:, PNG, JPG…).
 */
export function respaldoSinWebp(src: string): string | null {
  return src.startsWith("/") && src.toLowerCase().endsWith(".webp") ? `${src.slice(0, -5)}.png` : null;
}

type ImagenCompatibleProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  /**
   * Clases del `<picture>` cuando hay respaldo. Si la imagen usa `h-full w-full`,
   * el `<picture>` también debe ocupar todo el cuadro (`block h-full w-full`),
   * o el alto en porcentaje no tiene de dónde medirse.
   */
  claseMarco?: string;
};

/**
 * `<img>` que también se ve en Mac antiguos: si `src` es un WebP del sitio,
 * el navegador moderno lo usa y el viejo cae al PNG del `<img>`.
 */
export function ImagenCompatible({ src, claseMarco, alt = "", ...resto }: ImagenCompatibleProps) {
  const respaldo = respaldoSinWebp(src);
  if (!respaldo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} {...resto} />;
  }
  return (
    <picture className={claseMarco}>
      <source srcSet={src} type="image/webp" />
      <img src={respaldo} alt={alt} {...resto} />
    </picture>
  );
}
