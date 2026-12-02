const mongoose = require('mongoose');

const ROLES = ['jugador', 'admin'];
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const usuarioSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio.'],
      trim: true,
      minlength: [2, 'El nombre debe tener al menos 2 caracteres.'],
    },
    correo: {
      type: String,
      required: [true, 'El correo es obligatorio.'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [CORREO, 'Ingresa un correo válido.'],
    },
    clave: {
      type: String,
      required: [true, 'La contraseña es obligatoria.'],
      minlength: [4, 'La contraseña debe tener al menos 4 caracteres.'],
    },
    rol: {
      type: String,
      enum: {
        values: ROLES,
        message: 'El rol debe ser jugador o admin.',
      },
      default: 'jugador',
    },
    saldo: {
      type: Number,
      default: 1000,
      min: [0, 'El saldo debe ser mayor o igual a 0.'],
      validate: {
        validator: Number.isInteger,
        message: 'El saldo debe ser un entero mayor o igual a 0.',
      },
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
        delete ret._id;
        delete ret.clave;
        return ret;
      },
    },
  }
);

const Usuario = mongoose.model('Usuario', usuarioSchema);

module.exports = { Usuario, ROLES, CORREO };