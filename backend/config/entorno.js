const requeridas = ['MONGODB_URI', 'JWT_SECRET'];
const faltan = requeridas.filter((nombre) => !process.env[nombre]);

if (faltan.length > 0) {
  console.error(`Faltan variables de entorno: ${faltan.join(', ')}.`);
  console.error('Copia .env.example a .env y complétalo antes de arrancar.');
  process.exit(1);
}

module.exports = {
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpira: process.env.JWT_EXPIRA || '1h',
};
