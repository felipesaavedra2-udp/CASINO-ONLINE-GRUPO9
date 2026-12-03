const express = require('express');

function crearRouterUsuarios(auth) {
  const router = express.Router();

  // La ruta fija va primero para que "me" no se interprete como un id.
  router.get('/me', async (req, res) => {
    res.json(await auth.obtenerUsuario(req.usuario.id, req.usuario.id));
  });

  router.get('/:id', async (req, res) => {
    res.json(await auth.obtenerUsuario(req.params.id, req.usuario.id));
  });

  return router;
}

module.exports = { crearRouterUsuarios };
