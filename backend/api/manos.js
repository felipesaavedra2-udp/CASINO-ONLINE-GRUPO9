const express = require('express');
const { falla } = require('../services/errores');
const { extraerToken } = require('./sesiones');

function crearRouterManos(manoService, usuarioService) {
  const router = express.Router();

  // Todas las rutas de manos son del jugador logueado. Sin token no se llama a sesionActual,
  // porque sin token esa función cae en la sesión global 'actual'.
  router.use(async (req, res, next) => {
    const token = extraerToken(req);
    if (!token) throw falla(401, 'Debes iniciar sesión.');

    const usuario = await usuarioService.sesionActual(token);
    if (!usuario) throw falla(401, 'La sesión no es válida. Inicia sesión de nuevo.');

    req.usuario = usuario;
    next();
  });

  router.get('/', async (req, res) => {
    res.json(await manoService.listar(req.usuario.id, req.query.estado));
  });

  router.post('/', async (req, res) => {
    const mano = await manoService.repartir(req.usuario.id, req.body?.monto);
    res.status(201).location(`/api/manos/${mano.id}`).json(mano);
  });

  router.post('/:id/cartas', async (req, res) => {
    const mano = await manoService.pedirCarta(req.params.id, req.usuario.id, req.body?.revision);
    res.status(201).location(`/api/manos/${mano.id}`).json(mano);
  });

  router.patch('/:id', async (req, res) => {
    res.json(await manoService.actualizar(req.params.id, req.usuario.id, req.body || {}));
  });

  return router;
}

module.exports = crearRouterManos;
