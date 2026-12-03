const mongoose = require('mongoose');

const JUEGOS_PERMITIDOS = ['ruleta', 'blackjack'];
const RESULTADOS_PERMITIDOS = ['ganada', 'perdida', 'empatada'];

const partidaSchema = new mongoose.Schema(
  {
    usuarioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: [true, 'El usuario es obligatorio.'],
      index: true,
    },
    juego: {
      type: String,
      required: [true, 'El juego es obligatorio.'],
      enum: {
        values: JUEGOS_PERMITIDOS,
        message: 'El juego debe ser ruleta o blackjack.',
      },
    },
    apuesta: {
      type: Number,
      required: [true, 'La apuesta es obligatoria.'],
      min: [1, 'La apuesta debe ser mayor o igual a 1.'],
      validate: {
        validator: Number.isInteger,
        message: 'La apuesta debe ser un número entero.',
      },
    },
    ganancia: {
      type: Number,
      default: 0,
      min: [0, 'La ganancia no puede ser negativa.'],
      validate: {
        validator: Number.isInteger,
        message: 'La ganancia debe ser un número entero.',
      },
    },
    resultado: {
      type: String,
      required: [true, 'El resultado es obligatorio.'],
      enum: {
        values: RESULTADOS_PERMITIDOS,
        message: 'El resultado debe ser ganada, perdida o empatada.',
      },
    },
    detalle: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    creado: {
      type: String,
      default: () => new Date().toISOString(),
    },
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        ret.usuarioId = ret.usuarioId.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const Partida = mongoose.model('Partida', partidaSchema);

module.exports = { Partida, JUEGOS_PERMITIDOS, RESULTADOS_PERMITIDOS };