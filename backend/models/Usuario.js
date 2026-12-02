const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
  nombre: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 40,
  },
  correo: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  hash: {
    type: String,
    required: true,
    select: false,
    minlength: 60,
    maxlength: 60,
  },
  rol: {
    type: String,
    required: true,
    enum: ['jugador', 'admin'],
    default: 'jugador',
  },
  saldo: {
    type: Number,
    required: true,
    min: 0,
    default: 1000,
    validate: {
      validator: Number.isSafeInteger,
      message: 'El saldo debe ser un entero no negativo',
    },
  },
  creado: {
    type: Date,
    required: true,
    default: Date.now,
  },
}, { collection: 'usuarios' });

module.exports = mongoose.model('Usuario', usuarioSchema);
