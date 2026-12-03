const express = require('express');

function crearRouterManos(manoService) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    res.json(await manoService.listar(req.usuario.id, req.query.estado));
  });

  router.post('/', async (req, res) => {
    const mano = await manoService.repartir(req.usuario.id, req.body?.monto);
    res.location(`/api/manos/${mano.id}`).status(201).json(mano);
  });

  router.post('/:id/cartas', async (req, res) => {
    const mano = await manoService.pedirCarta(req.params.id, req.usuario.id, req.body?.revision);
    res.location(`/api/manos/${mano.id}`).status(201).json(mano);
  });

  router.patch('/:id', async (req, res) => {
    res.json(await manoService.actualizar(req.params.id, req.usuario.id, req.body));
  });

  return router;
}

module.exports = crearRouterManos;
