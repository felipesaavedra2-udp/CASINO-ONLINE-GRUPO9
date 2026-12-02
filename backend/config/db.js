const mongoose = require('mongoose');
const { mongoUri } = require('./entorno');

async function conectarBD() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log('Conectado a MongoDB');
}

function estadoBD() {
  return mongoose.connection.readyState === 1 ? 'conectada' : 'desconectada';
}

module.exports = { conectarBD, estadoBD };
