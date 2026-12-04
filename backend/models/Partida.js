const mongoose = require('mongoose');

// Estos campos solo tienen sentido en la ruleta; Blackjack guarda su propio detalle.
function esRuleta() {
  return this.juego === 'ruleta';
}

const cartaSchema = new mongoose.Schema(
  {
    valor: { type: String },
    palo: { type: String },
  },
  { _id: false }
);

const partidaSchema = new mongoose.Schema({
  usuarioId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    required: true,
    index: true,
  },
  juego: {
    type: String,
    required: true,
    enum: ['ruleta', 'blackjack'],
    default: 'ruleta',
  },
  tipoApuesta: {
    type: String,
    required: esRuleta,
    enum: ['numero', 'color', 'paridad', 'mitad'],
  },
  valorApostado: {
    type: mongoose.Schema.Types.Mixed,
    required: esRuleta,
  },
  montoApuesta: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: Number.isSafeInteger,
      message: 'El monto de apuesta debe ser un entero positivo',
    },
  },
  numeroGanador: {
    type: Number,
    required: esRuleta,
    min: 0,
    max: 36,
  },
  colorGanador: {
    type: String,
    required: esRuleta,
    enum: ['verde', 'rojo', 'negro'],
  },
  gano: {
    type: Boolean,
    required: true,
  },
  multiplicador: {
    type: Number,
    required: esRuleta,
    min: 0,
  },
  pagoTotal: {
    type: Number,
    required: true,
    min: 0,
  },
  deltaSaldo: {
    type: Number,
    required: true,
  },
  saldoResultante: {
    type: Number,
    required: true,
    min: 0,
  },
  // Solo Blackjack: la mano que originó la partida y cómo terminó.
  manoId: {
    type: String,
    trim: true,
  },
  detalle: {
    type: String,
    trim: true,
    maxlength: 200,
  },
  manoJugador: {
    type: [cartaSchema],
    default: undefined,
  },
  manoCrupier: {
    type: [cartaSchema],
    default: undefined,
  },
  creado: {
    type: Date,
    required: true,
    default: Date.now,
  },
}, { collection: 'partidas' });

function cartasPublicas(cartas) {
  return cartas.map((carta) => ({ valor: carta.valor, palo: carta.palo }));
}

function partidaPublica(documento) {
  const partida = {
    id: documento.id,
    usuarioId: documento.usuarioId.toString(),
    juego: documento.juego,
    tipoApuesta: documento.tipoApuesta,
    valorApostado: documento.valorApostado,
    montoApuesta: documento.montoApuesta,
    numeroGanador: documento.numeroGanador,
    colorGanador: documento.colorGanador,
    gano: documento.gano,
    multiplicador: documento.multiplicador,
    pagoTotal: documento.pagoTotal,
    deltaSaldo: documento.deltaSaldo,
    saldoResultante: documento.saldoResultante,
    creado: documento.creado.toISOString(),
  };

  if (documento.manoId) {
    partida.manoId = documento.manoId;
  }
  if (documento.detalle) {
    partida.detalle = documento.detalle;
  }
  if (documento.manoJugador && documento.manoJugador.length > 0) {
    partida.manoJugador = cartasPublicas(documento.manoJugador);
  }
  if (documento.manoCrupier && documento.manoCrupier.length > 0) {
    partida.manoCrupier = cartasPublicas(documento.manoCrupier);
  }

  return partida;
}

module.exports = { Partida: mongoose.model('Partida', partidaSchema), partidaPublica };
