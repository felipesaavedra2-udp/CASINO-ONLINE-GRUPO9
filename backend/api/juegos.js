const express = require('express');

function crearRouterJuegos(juegoService) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    const soloActivos = req.query.activo === 'true';
    res.json(await juegoService.listar({ soloActivos }));
  });

  router.get('/:id', async (req, res) => {
    res.json(await juegoService.obtener(req.params.id));
  });

  router.post('/', async (req, res) => {
    const juego = await juegoService.crear(req.body || {});
    res.status(201).location(`/api/juegos/${juego.id}`).json(juego);
  });

  router.put('/:id', async (req, res) => {
    res.json(await juegoService.reemplazar(req.params.id, req.body || {}));
  });

  router.patch('/:id', async (req, res) => {
    res.json(await juegoService.actualizar(req.params.id, req.body || {}));
  });

  router.delete('/:id', async (req, res) => {
    await juegoService.eliminar(req.params.id);
    res.status(204).end();
  });

  return router;
}

module.exports = crearRouterJuegos;
