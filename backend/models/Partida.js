const mongoose = require('mongoose');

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
    enum: ['ruleta'],
    default: 'ruleta',
  },
  tipoApuesta: {
    type: String,
    required: true,
    enum: ['numero', 'color', 'paridad', 'mitad'],
  },
  valorApostado: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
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
    required: true,
    min: 0,
    max: 36,
  },
  colorGanador: {
    type: String,
    required: true,
    enum: ['verde', 'rojo', 'negro'],
  },
  gano: {
    type: Boolean,
    required: true,
  },
  multiplicador: {
    type: Number,
    required: true,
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
  creado: {
    type: Date,
    required: true,
    default: Date.now,
  },
}, { collection: 'partidas' });

function partidaPublica(documento) {
  return {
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
}

module.exports = { Partida: mongoose.model('Partida', partidaSchema), partidaPublica };
