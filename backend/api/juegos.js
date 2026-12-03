
const express = require('express');

function crearRouterJuegos(juegoService, exigirToken, exigirAdmin) {
  const router = express.Router();

  router.get('/', exigirToken, async (req, res) => {
    const soloActivos = req.query.activo === 'true';
    res.json(await juegoService.listar({ soloActivos }));
  });

  router.get('/:id', exigirToken, async (req, res) => {
    res.json(await juegoService.obtener(req.params.id));
  });

  router.post('/', exigirToken, exigirAdmin, async (req, res) => {
    const juego = await juegoService.crear(req.body);
    res.location(`/api/juegos/${juego.id}`).status(201).json(juego);
  });

  router.put('/:id', exigirToken, exigirAdmin, async (req, res) => {
    res.json(await juegoService.reemplazar(req.params.id, req.body));
  });

  router.patch('/:id', exigirToken, exigirAdmin, async (req, res) => {
    res.json(await juegoService.actualizar(req.params.id, req.body));
  });

  router.delete('/:id', exigirToken, exigirAdmin, async (req, res) => {
    await juegoService.eliminar(req.params.id);
    res.status(204).end();
  });

  return router;
}

module.exports = crearRouterJuegos;

