import "server-only";
import { WHATSAPP_NUMERO } from "@/lib/config";
import { enviarCorreoTexto } from "@/lib/correo/resend";
import { registrar } from "@/lib/servidor/registro";

/**
 * Auditoría de seguridad 2026-12-17 (SEC-CB-01): cuando alguien cambia la
 * cuenta bancaria desde /cuenta/perfil, el asociado recibe un aviso en su
 * correo de ingreso. Si quien la cambió no fue él (sesión robada o correo
 * comprometido), se entera antes del próximo pago y puede avisar.
 *
 * Sin datos: ni entidad, ni tipo, ni número de cuenta (texto plano, como el
 * aviso genérico de RS-02). Nunca lanza: si falla, se registra y sigue.
 */
export function textoAvisoCambioCuenta(nombre: string): { asunto: string; texto: string } {
  const limpio = nombre.replace(/[\r\n]+/g, " ").trim() || "asociado";
  return {
    asunto: "Tu cuenta bancaria en Green Alliance cambió",
    texto: [
      `Hola, ${limpio}.`,
      "",
      "Acabamos de registrar un cambio en la cuenta bancaria donde recibes los pagos de Green Alliance.",
      "",
      `Si no fuiste tú, escríbenos de inmediato por WhatsApp al ${WHATSAPP_NUMERO} para detener el cambio antes del próximo pago.`,
      "",
      "Cooperativa Green Alliance",
    ].join("\n"),
  };
}

export async function avisarCambioCuentaAlAsociado(datos: { correo: string | null | undefined; nombre: string }) {
  if (!datos.correo) return;
  const { asunto, texto } = textoAvisoCambioCuenta(datos.nombre);
  try {
    await enviarCorreoTexto({ para: [datos.correo], asunto, texto });
  } catch (e) {
    registrar("error", {
      evento: "cambio_cuenta_aviso_asociado_fallo",
      mensaje: (e instanceof Error ? e.message : String(e)).replace(/[^\s<>"]+@[^\s<>"]+/g, "[correo]"),
    });
  }
}
