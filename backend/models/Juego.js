const mongoose = require('mongoose');

const RUTA = /^\/[\w\-./]*\.html$/;

const juegoSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre del juego es obligatorio.'],
      trim: true,
      unique: true,
      minlength: [2, 'El nombre del juego debe tener al menos 2 caracteres.'],
      maxlength: [40, 'El nombre del juego no puede superar los 40 caracteres.'],
    },
    descripcion: {
      type: String,
      trim: true,
      maxlength: [200, 'La descripción no puede superar los 200 caracteres.'],
      default: '',
    },
    ruta: {
      type: String,
      trim: true,
      match: [RUTA, 'La ruta debe comenzar con / y terminar en .html (ej: /jugador/ruleta.html).'],
      default: '',
    },
    activo: {
      type: Boolean,
      default: true,
    },
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const Juego = mongoose.model('Juego', juegoSchema);

module.exports = { Juego, RUTA };
