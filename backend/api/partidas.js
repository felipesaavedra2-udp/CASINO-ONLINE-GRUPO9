const express = require('express');
const { extraerToken } = require('./sesiones');

function crearRouterPartidas(partidaService, usuarioService) {
  const router = express.Router();

  async function obtenerUsuarioAutenticado(req) {
    const token = extraerToken(req);
    const actual = await usuarioService.sesionActual(token);
    if (!actual) {
      const err = new Error('Sesión inválida o expirada.');
      err.status = 401;
      throw err;
    }
    return actual;
  }

  router.post('/ruleta', async (req, res, next) => {
    try {
      const usuario = await obtenerUsuarioAutenticado(req);
      const resultado = await partidaService.jugarRuleta(usuario.id, req.body || {});
      res.status(201).json(resultado);
    } catch (err) {
      next(err);
    }
  });

  router.get('/historial', async (req, res, next) => {
    try {
      const usuario = await obtenerUsuarioAutenticado(req);
      const partidas = await partidaService.historialUsuario(usuario.id);
      res.json(partidas);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (_req, res, next) => {
    try {
      const partidas = await partidaService.listarRecientes();
      res.json(partidas);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { crearRouterPartidas };