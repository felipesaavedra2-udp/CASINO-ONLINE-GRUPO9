const express = require('express');

function crearRouterPartidas(partidaService) {
  const router = express.Router();

  router.post('/ruleta', async (req, res) => {
    const resultado = await partidaService.jugarRuleta(req.usuario.id, req.body);
    res.status(201).json(resultado);
  });

  router.get('/historial', async (req, res) => {
    const partidas = await partidaService.historialUsuario(req.usuario.id);
    res.json(partidas);
  });

  router.get('/', async (req, res) => {
    const partidas = await partidaService.historialUsuario(req.usuario.id);
    res.json(partidas);
  });

  router.get('/:id', async (req, res) => {
    const partida = await partidaService.obtenerPartidaPorId(req.params.id, req.usuario.id);
    res.json(partida);
  });

  return router;
}

module.exports = { crearRouterPartidas };
