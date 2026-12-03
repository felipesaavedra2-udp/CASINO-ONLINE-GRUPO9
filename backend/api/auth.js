const express = require('express');

function crearRouterAuth(auth) {
  const router = express.Router();

  router.post('/registro', async (req, res) => {
    const resultado = await auth.registrar(req.body);
    res.location(`/api/usuarios/${resultado.usuario.id}`).status(201).json(resultado);
  });

  router.post('/login', async (req, res) => {
    res.json(await auth.login(req.body));
  });

  return router;
}

module.exports = { crearRouterAuth };
