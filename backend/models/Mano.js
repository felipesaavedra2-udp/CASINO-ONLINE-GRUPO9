const mongoose = require('mongoose');

const VALORES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PALOS = ['♠', '♥', '♦', '♣'];
const ESTADOS = ['jugando', 'terminada'];
const RESULTADOS = ['Ganó', 'Perdió', 'Empate'];

const cartaSchema = new mongoose.Schema(
  {
    valor: {
      type: String,
      required: [true, 'La carta necesita un valor.'],
      enum: { values: VALORES, message: 'El valor de la carta no es válido.' },
    },
    palo: {
      type: String,
      required: [true, 'La carta necesita un palo.'],
      enum: { values: PALOS, message: 'El palo de la carta no es válido.' },
    },
  },
  { _id: false }
);

const manoSchema = new mongoose.Schema(
  {
    usuarioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: [true, 'El usuarioId es obligatorio.'],
    },
    juegoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Juego',
      required: [true, 'El juegoId es obligatorio.'],
    },
    monto: {
      type: Number,
      required: [true, 'El monto es obligatorio.'],
      min: [1, 'El monto debe ser de al menos 1 crédito.'],
      validate: {
        validator: Number.isInteger,
        message: 'El monto debe ser un número entero.',
      },
    },
    jugador: { type: [cartaSchema], default: [] },
    crupier: { type: [cartaSchema], default: [] },
    estado: {
      type: String,
      enum: { values: ESTADOS, message: 'El estado debe ser jugando o terminada.' },
      default: 'jugando',
    },
    resultado: {
      type: String,
      enum: { values: RESULTADOS, message: 'El resultado debe ser Ganó, Perdió o Empate.' },
    },
    neto: {
      type: Number,
      validate: {
        validator: Number.isInteger,
        message: 'El neto debe ser un número entero.',
      },
    },
    revision: {
      type: Number,
      default: 0,
    },
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        ret.usuarioId = ret.usuarioId.toString();
        ret.juegoId = ret.juegoId.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

// Un jugador no puede tener dos manos en juego a la vez, ni aunque lleguen dos requests juntas.
manoSchema.index({ usuarioId: 1 }, { unique: true, partialFilterExpression: { estado: 'jugando' } });

const Mano = mongoose.model('Mano', manoSchema);

module.exports = { Mano, ESTADOS, RESULTADOS };
