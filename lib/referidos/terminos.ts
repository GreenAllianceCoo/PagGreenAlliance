/**
 * Términos y condiciones del programa de referidos.
 * BORRADOR redactado por el equipo técnico el 2026-12-02 a partir de las
 * reglas que decidió Sebas. Debe revisarlo el área jurídica de la
 * cooperativa antes de tomarlo como definitivo. «[[PD]]» = por definir.
 * {meta} y {monto} se reemplazan con la configuración vigente.
 */

export const VERSION_TERMINOS_REFERIDOS = "0.1 (borrador)";
export const FECHA_TERMINOS_REFERIDOS = "2 de diciembre de 2026";

export type SeccionTerminos = { titulo: string; parrafos: string[] };

export const SECCIONES_TERMINOS_REFERIDOS: SeccionTerminos[] = [
  {
    titulo: "1. Organizador",
    parrafos: [
      "El programa de referidos (en adelante, «el Programa») lo organiza la Cooperativa Green Alliance (en adelante, «la Cooperativa»), NIT 902.103.335-7, con domicilio en la Cr 78 No. 16 D 71, Bogotá D.C.",
    ],
  },
  {
    titulo: "2. Quién puede participar",
    parrafos: [
      "Pueden participar como referentes los asociados de la Cooperativa cuya afiliación esté aprobada, que estén activos y que tengan acceso a la plataforma web.",
      "No participan como referentes los asesores, administradores, secretarios, empleados ni empresas en convenio de la Cooperativa.",
    ],
  },
  {
    titulo: "3. El código de referido",
    parrafos: [
      "Cada asociado que puede participar recibe un código de referido aleatorio, que ve en su cuenta de la plataforma.",
      "El asociado puede personalizar su código una sola vez, con 4 a 12 letras o números. El código personalizado debe ser único y no puede contener palabras ofensivas, reservadas o que se presten a confusión con la Cooperativa. La Cooperativa puede rechazar o cambiar un código que incumpla estas reglas. Al personalizarlo, el código anterior deja de funcionar.",
      "El código es personal e intransferible. El asociado puede compartirlo con compañeros de la Policía Nacional y del Ejército Nacional, sin hacer ofrecimientos distintos a los de este Programa ni dar información falsa sobre la Cooperativa.",
    ],
  },
  {
    titulo: "4. Cómo se registra un referido",
    parrafos: [
      "La persona referida debe escribir el código en la casilla «Código de referido» del formulario de afiliación, o entrar con el enlace que comparte el asociado. La casilla es opcional.",
      "Cada solicitud de afiliación admite un solo código. Mientras la solicitud está en revisión, la Cooperativa puede agregar o corregir el código a pedido de la persona referida. Después de aprobada o rechazada la solicitud, el código no se puede cambiar.",
      "Nadie puede usar su propio código. La persona referida no debe haber estado afiliada antes a la Cooperativa.",
    ],
  },
  {
    titulo: "5. Cuándo cuenta un referido",
    parrafos: [
      "Un referido cuenta para el bono (en adelante, «referido válido») cuando se cumplen todas estas condiciones: su solicitud de afiliación fue aprobada; su proceso ejecutivo llegó a la etapa «Operando»; sigue activo como asociado; y no tiene un retiro anticipado atendido.",
      "El asociado ve en su cuenta cuántos referidos válidos lleva y cuántos están en proceso. Por privacidad, no ve los datos de las personas que refirió.",
    ],
  },
  {
    titulo: "6. El bono",
    parrafos: [
      "Cuando el asociado completa {meta} referidos válidos, gana un bono de {monto} pesos colombianos.",
      "Cada asociado puede ganar el bono una sola vez, aunque complete más referidos. El bono no es acumulable, no se puede ceder a otra persona y no se puede cambiar por otros beneficios de la Cooperativa.",
    ],
  },
  {
    titulo: "7. Verificación y pago",
    parrafos: [
      "Antes de pagar, la Cooperativa revisa que los referidos sean válidos y que se hayan cumplido estos términos.",
      "Después de la verificación, la Cooperativa y el asociado acuerdan de mutuo acuerdo la forma y la fecha de pago. La Cooperativa contactará al asociado por los medios que tiene registrados. Plazo máximo para el pago: [[PD]].",
      "Del valor del bono se descontarán las retenciones e impuestos que correspondan según la ley.",
    ],
  },
  {
    titulo: "8. Cuándo no se paga el bono",
    parrafos: [
      "La Cooperativa puede no pagar o anular el bono, y no contar uno o varios referidos, si encuentra fraude o intento de fraude; datos falsos; personas o registros inexistentes o duplicados; pagos, regalos o acuerdos con los referidos a cambio de usar el código; uso del código contrario a estos términos; o si el asociado referente deja de estar activo antes del pago.",
      "La decisión se comunicará al asociado, quien podrá pedir una explicación a la Cooperativa.",
    ],
  },
  {
    titulo: "9. Vigencia y cambios",
    parrafos: [
      "El Programa rige desde su publicación en la plataforma y hasta que la Cooperativa decida terminarlo.",
      "La Cooperativa puede cambiar la meta, el valor del bono o estas condiciones, o suspender o terminar el Programa, avisando en la plataforma. Los bonos ya ganados antes del cambio se pagan en las condiciones en que se ganaron. Las personas que se registraron con un código mientras el Programa estaba vigente siguen contando para su referente.",
    ],
  },
  {
    titulo: "10. Datos personales",
    parrafos: [
      "Los datos de los asociados y de las personas referidas se tratan según la política de tratamiento de datos de la Cooperativa (Ley 1581 de 2012). Para el Programa solo se usa la relación entre el referente y sus referidos, para contar los referidos válidos y pagar el bono.",
    ],
  },
  {
    titulo: "11. Aceptación",
    parrafos: [
      "Al compartir su código, el asociado acepta estos términos. Al escribir un código en el formulario de afiliación, la persona referida acepta que la Cooperativa registre quién la refirió.",
    ],
  },
];

export function aplicarValores(texto: string, valores: { meta: number; monto: string }): string {
  return texto.replaceAll("{meta}", String(valores.meta)).replaceAll("{monto}", valores.monto);
}
