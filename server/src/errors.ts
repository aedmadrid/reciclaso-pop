/**
 * Error de aplicación con código estable (`snake_case`) y mensaje legible en
 * español. El manejador global lo convierte en `{ error, message }`.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const errors = {
  sinSesion: () =>
    new AppError(
      401,
      "sin_sesion",
      "Necesitas iniciar sesión con VerificASO para hacer esto.",
    ),
  noAutorizado: () =>
    new AppError(
      403,
      "no_autorizado",
      "Solo el autor puede realizar esta acción.",
    ),
  soloAdmin: () =>
    new AppError(
      403,
      "solo_admin",
      "Solo los administradores de VerificASO pueden hacer esto.",
    ),
  itemNoEncontrado: () =>
    new AppError(
      404,
      "item_no_encontrado",
      "El reciclaje no existe o ya no está disponible.",
    ),
  personaNoEncontrada: () =>
    new AppError(
      404,
      "persona_no_encontrada",
      "No existe ninguna persona con ese usuario.",
    ),
  receptorDesconocido: () =>
    new AppError(
      404,
      "receptor_desconocido",
      "El receptor no existe en VerificASO.",
    ),
  autoregalo: () =>
    new AppError(
      422,
      "autoregalo",
      "No puedes entregarte tu propio reciclaje.",
    ),
  yaRegalado: () =>
    new AppError(409, "ya_regalado", "Este reciclaje ya está entregado."),
  itemNoDisponible: () =>
    new AppError(
      409,
      "item_no_disponible",
      "Este reciclaje ya no está disponible.",
    ),
  tituloInvalido: () =>
    new AppError(
      422,
      "titulo_invalido",
      "El título debe tener entre 3 y 80 caracteres.",
    ),
  descripcionInvalida: () =>
    new AppError(
      422,
      "descripcion_invalida",
      "La descripción debe tener entre 3 y 600 caracteres.",
    ),
  fotosInvalidas: () =>
    new AppError(
      422,
      "fotos_invalidas",
      "Debes subir entre 1 y 4 fotos.",
    ),
  fotoInvalida: () =>
    new AppError(
      422,
      "foto_invalida",
      "No se pudo procesar una de las fotos.",
    ),
  fotoDemasiadoGrande: () =>
    new AppError(
      413,
      "foto_demasiado_grande",
      "Cada foto puede pesar como máximo 8 MB.",
    ),
  receptorInvalido: () =>
    new AppError(
      422,
      "receptor_invalido",
      "Indica el receptor con @usuario o con su identificador.",
    ),
  cursorInvalido: () =>
    new AppError(
      422,
      "cursor_invalido",
      "El cursor de paginación no es válido.",
    ),
  peticionInvalida: () =>
    new AppError(422, "peticion_invalida", "La solicitud no es válida."),
  demasiadasSolicitudes: () =>
    new AppError(
      429,
      "demasiadas_solicitudes",
      "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.",
    ),
  karmaNoDisponible: () =>
    new AppError(
      503,
      "karma_no_disponible",
      "El karma de VerificASO no responde. Inténtalo de nuevo más tarde.",
    ),
  noEncontrado: () =>
    new AppError(404, "no_encontrado", "Ruta no encontrada."),
  errorInterno: () =>
    new AppError(
      500,
      "error_interno",
      "Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.",
    ),
} as const;
