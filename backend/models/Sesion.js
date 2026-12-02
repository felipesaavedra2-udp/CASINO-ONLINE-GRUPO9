const mongoose = require('mongoose');

const sesionSchema = new mongoose.Schema(
  {
    claveSesion: {
      type: String,
      required: true,
      unique: true,
      default: 'actual',
    },
    usuarioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: [true, 'El usuarioId es obligatorio.'],
    },
    creadaEn: {
      type: String,
      default: () => new Date().toISOString(),
    },
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret.claveSesion;
        ret.usuarioId = ret.usuarioId.toString();
        delete ret._id;
        delete ret.claveSesion;
        return ret;
      },
    },
  }
);

const Sesion = mongoose.model('Sesion', sesionSchema);

module.exports = { Sesion };