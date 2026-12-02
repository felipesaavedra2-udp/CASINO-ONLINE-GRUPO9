const { conectarBD } = require('./config/db');
const app = require('./app');

const PORT = process.env.PORT || 8001;

async function iniciar() {
  await conectarBD();
  app.listen(PORT, (error) => {
    if (error) throw error;
    console.log(`API escuchando en el puerto ${PORT}`);
  });
}

iniciar().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err.message);
  process.exit(1);
});
