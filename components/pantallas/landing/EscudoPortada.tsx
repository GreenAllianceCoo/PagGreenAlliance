import { IconoBilletera, IconoLocal } from "@/components/ui/Iconos";
import { MatrizCirculos } from "./MatrizCirculos";
import styles from "./Portada.module.css";

export function EscudoPortada() {
  return (
    <div className={styles.escena}>
      <div className={styles.halo} />
      <svg aria-hidden="true" className={styles.orbitas} viewBox="0 0 560 360" fill="none" focusable="false">
        <g transform="rotate(-19 280 180)" stroke="currentColor">
          <ellipse cx="280" cy="180" rx="280" ry="131" opacity=".45" />
          <ellipse cx="280" cy="180" rx="266" ry="119" opacity=".2" />
          <circle cx="0" cy="180" r="6" fill="currentColor" stroke="none" />
          <circle cx="560" cy="180" r="6" fill="currentColor" stroke="none" />
        </g>
        <path d="M76 48Q77 65 94 66Q77 67 76 84Q75 67 58 66Q75 65 76 48" fill="#eab55c" />
        <circle cx="49" cy="93" r="4" fill="currentColor" />
        <circle cx="528" cy="228" r="8" fill="#f5c476" />
      </svg>
      <MatrizCirculos />
      <span aria-hidden="true" className={`${styles.etiqueta} ${styles.convenios}`}><IconoLocal tamano={21} />Convenios</span>
      <span aria-hidden="true" className={`${styles.etiqueta} ${styles.creditos}`}><IconoBilletera tamano={21} />Microcréditos</span>
    </div>
  );
}
