const { falla } = require('./errores');

const RUTA = /^\/[\w\-./]*\.html$/;

class JuegoService {
  constructor(juegoRepo, manoRepo) {
    this.juegoRepo = juegoRepo;
    this.manoRepo = manoRepo;
    this.listo = null;
  }

  asegurar() {
    if (!this.listo) {
      this.listo = this.sembrar().catch((err) => {
        this.listo = null;
        throw err;
      });
    }
    return this.listo;
  }

  async sembrar() {
    const existentes = await this.juegoRepo.listar();
    if (existentes.length > 0) return;

    await this.juegoRepo.crear({
      nombre: 'Ruleta',
      descripcion: 'Apuesta a un número, color o rango y veamos si es tu día de suerte.',
      ruta: '/jugador/ruleta.html',
      activo: true,
    });
    await this.juegoRepo.crear({
      nombre: 'Blackjack',
      descripcion: 'Suma lo más cerca posible de 21 sin pasarte.',
      ruta: '/jugador/blackjack.html',
      activo: true,
    });
  }

  async validar(datos, idActual = null) {
    const nombre = String(datos?.nombre ?? '').trim();
    const descripcion = String(datos?.descripcion ?? '').trim();
    const ruta = String(datos?.ruta ?? '').trim();

    if (nombre.length < 2) {
      throw falla(400, 'El nombre del juego debe tener al menos 2 caracteres.');
    }
    if (nombre.length > 40) {
      throw falla(400, 'El nombre del juego no puede superar los 40 caracteres.');
    }
    if (descripcion.length > 200) {
      throw falla(400, 'La descripción no puede superar los 200 caracteres.');
    }
    if (ruta !== '' && !RUTA.test(ruta)) {
      throw falla(400, 'La ruta debe comenzar con / y terminar en .html (ej: /jugador/ruleta.html).');
    }
    if (await this.juegoRepo.existeNombre(nombre, idActual)) {
      throw falla(409, 'Ya existe un juego con ese nombre.');
    }

    return { nombre, descripcion, ruta };
  }

  validarActivo(activo) {
    if (typeof activo !== 'boolean') {
      throw falla(400, 'El campo activo debe ser verdadero o falso.');
    }
    return activo;
  }

  async listar({ soloActivos = false } = {}) {
    await this.asegurar();
    return soloActivos ? this.juegoRepo.listarActivos() : this.juegoRepo.listar();
  }

  async obtener(id) {
    await this.asegurar();
    const juego = await this.juegoRepo.obtenerPorId(id);
    if (!juego) throw falla(404, 'El juego no existe.');
    return juego;
  }

  async crear(datos) {
    await this.asegurar();
    const limpio = await this.validar(datos);
    const activo = datos?.activo === undefined ? true : this.validarActivo(datos.activo);
    return this.juegoRepo.crear({ ...limpio, activo });
  }

  // PUT: reemplaza todos los campos editables; lo que no venga vuelve a su valor por defecto.
  async reemplazar(id, datos) {
    await this.obtener(id);
    const limpio = await this.validar(datos, id);
    const activo = datos?.activo === undefined ? true : this.validarActivo(datos.activo);
    return this.juegoRepo.editar(id, { ...limpio, activo });
  }

  // PATCH: cambia solo los campos que lleguen (por ejemplo { activo: false }).
  async actualizar(id, datos) {
    const actual = await this.obtener(id);

    const campos = ['nombre', 'descripcion', 'ruta', 'activo'].filter((c) => datos?.[c] !== undefined);
    if (campos.length === 0) {
      throw falla(400, 'Envía al menos un campo para actualizar: nombre, descripcion, ruta o activo.');
    }

    const combinado = { ...actual };
    for (const campo of campos) combinado[campo] = datos[campo];

    const limpio = await this.validar(combinado, id);
    const activo = this.validarActivo(combinado.activo);
    return this.juegoRepo.editar(id, { ...limpio, activo });
  }

  async eliminar(id) {
    await this.obtener(id);
    if (await this.manoRepo.existePorJuego(id)) {
      throw falla(409, 'No puedes eliminar el juego mientras haya manos en juego.');
    }
    await this.juegoRepo.eliminar(id);
  }
}

module.exports = { JuegoService };
