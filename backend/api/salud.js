const express = require('express');

function crearRouterSalud(estadoBD) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json({ estado: 'ok', baseDatos: estadoBD() });
  });

  return router;
}

module.exports = crearRouterSalud;
