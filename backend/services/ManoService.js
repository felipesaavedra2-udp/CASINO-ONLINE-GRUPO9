const { falla } = require('./errores');

const VALORES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PALOS = ['♠', '♥', '♦', '♣'];
const ESTADOS = ['jugando', 'terminada'];
const MENSAJE_REVISION = 'La mano cambió. Recarga para continuar con su estado actual.';

class ManoService {
  constructor(usuarioRepo, juegoRepo, manoRepo, partidaRepo = null, azar = Math.random) {
    this.usuarioRepo = usuarioRepo;
    this.juegoRepo = juegoRepo;
    this.manoRepo = manoRepo;
    this.partidaRepo = partidaRepo;
    this.azar = azar;
  }

  carta() {
    return {
      valor: VALORES[Math.floor(this.azar() * VALORES.length)],
      palo: PALOS[Math.floor(this.azar() * PALOS.length)],
    };
  }

  puntaje(cartas) {
    let total = 0;
    let ases = 0;
    for (const c of cartas) {
      if (c.valor === 'A') {
        ases++;
        total += 11;
      } else if (['J', 'Q', 'K'].includes(c.valor)) {
        total += 10;
      } else {
        total += Number(c.valor);
      }
    }
    while (total > 21 && ases > 0) {
      total -= 10;
      ases--;
    }
    return total;
  }

  esNatural(cartas) {
    return cartas.length === 2 && this.puntaje(cartas) === 21;
  }

  jugarCrupier(crupier) {
    const cartas = [...crupier];
    while (this.puntaje(cartas) < 17) cartas.push(this.carta());
    return cartas;
  }

  // Mientras la mano está en juego, el cliente solo ve la primera carta del crupier.
  presentar(mano, saldo) {
    const crupier = mano.estado === 'jugando' ? mano.crupier.slice(0, 1) : mano.crupier;
    return { ...mano, crupier, saldo };
  }

  validarRevision(revision) {
    if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
      throw falla(400, 'La revisión de la mano es obligatoria y debe ser un entero.');
    }
    return revision;
  }

  async obtenerUsuario(usuarioId) {
    const usuario = await this.usuarioRepo.buscarPorId(usuarioId);
    if (!usuario) throw falla(404, 'El usuario no existe.');
    return usuario;
  }

  async saldoDisponible(usuario) {
    const reservado = await this.manoRepo.sumarReservadoUsuario(usuario.id);
    return usuario.saldo - reservado;
  }

  async exigirBlackjackActivo() {
    const juego = await this.juegoRepo.obtenerPorNombre('Blackjack');
    if (!juego || juego.activo !== true) {
      throw falla(409, 'Blackjack no existe o está desactivado por el administrador.');
    }
    return juego;
  }

  async manoPropia(manoId, usuarioId) {
    const mano = await this.manoRepo.obtenerPorId(manoId);
    if (!mano) throw falla(404, 'La mano no existe.');
    if (mano.usuarioId !== String(usuarioId)) {
      throw falla(403, 'Esa mano pertenece a otro jugador.');
    }
    return mano;
  }

  async listar(usuarioId, estado = undefined) {
    if (estado !== undefined && !ESTADOS.includes(estado)) {
      throw falla(400, 'El estado debe ser jugando o terminada.');
    }
    if (estado === 'jugando') {
      const activa = await this.obtenerActiva(usuarioId);
      return activa ? [activa] : [];
    }

    const usuario = await this.obtenerUsuario(usuarioId);
    const saldo = await this.saldoDisponible(usuario);
    const manos = await this.manoRepo.listarPorUsuario(usuarioId, estado);
    return manos.map((m) => this.presentar(m, saldo));
  }

  async obtenerActiva(usuarioId) {
    const usuario = await this.obtenerUsuario(usuarioId);
    const mano = await this.manoRepo.obtenerActivaPorUsuario(usuarioId);
    if (!mano) return null;
    return this.presentar(mano, await this.saldoDisponible(usuario));
  }

  async repartir(usuarioId, monto) {
    const usuario = await this.obtenerUsuario(usuarioId);
    if (usuario.rol !== 'jugador') {
      throw falla(403, 'Solo los jugadores pueden apostar.');
    }

    if (typeof monto !== 'number' || !Number.isSafeInteger(monto) || monto < 1) {
      throw falla(400, 'El monto debe ser un número entero de al menos 1 crédito.');
    }
    const valor = monto;

    const juego = await this.exigirBlackjackActivo();

    if (await this.manoRepo.obtenerActivaPorUsuario(usuarioId)) {
      throw falla(409, 'Ya tienes una mano en juego. Recarga para continuarla.');
    }
    const disponible = await this.saldoDisponible(usuario);
    if (valor > disponible) {
      throw falla(409, 'Saldo insuficiente para esa apuesta.');
    }

    let mano;
    try {
      mano = await this.manoRepo.crear({
        usuarioId,
        juegoId: juego.id,
        monto: valor,
        jugador: [this.carta(), this.carta()],
        crupier: [this.carta(), this.carta()],
      });
    } catch (err) {
      if (err.code === 11000) {
        throw falla(409, 'Ya tienes una mano en juego. Recarga para continuarla.');
      }
      throw err;
    }

    if (this.esNatural(mano.jugador) || this.esNatural(mano.crupier)) {
      return this.finalizar(mano, usuario, mano.revision);
    }
    return this.presentar(mano, disponible - valor);
  }

  async pedirCarta(manoId, usuarioId, revision) {
    const mano = await this.manoPropia(manoId, usuarioId);
    const esperada = this.validarRevision(revision);
    const usuario = await this.obtenerUsuario(usuarioId);

    if (mano.estado === 'terminada') {
      return this.presentar(mano, await this.saldoDisponible(usuario));
    }
    if (esperada !== mano.revision) throw falla(409, MENSAJE_REVISION);

    const cambios = { jugador: [...mano.jugador, this.carta()] };
    const puntos = this.puntaje(cambios.jugador);
    if (puntos === 21) cambios.crupier = this.jugarCrupier(mano.crupier);
    if (puntos >= 21) return this.finalizar(mano, usuario, esperada, cambios);

    const actualizada = await this.manoRepo.actualizarConRevision(mano.id, esperada, cambios);
    if (!actualizada) throw falla(409, MENSAJE_REVISION);
    return this.presentar(actualizada, await this.saldoDisponible(usuario));
  }

  async plantarse(manoId, usuarioId, revision) {
    const mano = await this.manoPropia(manoId, usuarioId);
    const esperada = this.validarRevision(revision);
    const usuario = await this.obtenerUsuario(usuarioId);

    if (mano.estado === 'terminada') {
      return this.presentar(mano, await this.saldoDisponible(usuario));
    }
    if (esperada !== mano.revision) throw falla(409, MENSAJE_REVISION);

    const cambios = { crupier: this.jugarCrupier(mano.crupier) };
    return this.finalizar(mano, usuario, esperada, cambios);
  }

  // PATCH /api/manos/:id: por ahora el único cambio de estado permitido es plantarse.
  async actualizar(manoId, usuarioId, datos) {
    if (datos?.estado !== 'plantada') {
      throw falla(400, "Solo puedes cambiar el estado a 'plantada'.");
    }
    return this.plantarse(manoId, usuarioId, datos.revision);
  }

  liquidar(jugador, crupier, monto) {
    const pj = this.puntaje(jugador);
    const pc = this.puntaje(crupier);
    const naturalJ = this.esNatural(jugador);
    const naturalC = this.esNatural(crupier);
    let resultado;
    let neto;

    if (pj > 21) {
      resultado = 'Perdió';
      neto = -monto;
    } else if (naturalJ && naturalC) {
      resultado = 'Empate';
      neto = 0;
    } else if (naturalJ) {
      resultado = 'Ganó';
      neto = Math.floor(monto * 1.5);
    } else if (naturalC) {
      resultado = 'Perdió';
      neto = -monto;
    } else if (pc > 21 || pj > pc) {
      resultado = 'Ganó';
      neto = monto;
    } else if (pj < pc) {
      resultado = 'Perdió';
      neto = -monto;
    } else {
      resultado = 'Empate';
      neto = 0;
    }

    return { resultado, neto, detalle: `Jugador ${pj} - Crupier ${pc}` };
  }

    async finalizar(mano, usuario, revisionEsperada, cambios = {}) {
    const jugador = cambios.jugador ?? mano.jugador;
    const crupier = cambios.crupier ?? mano.crupier;
    const { resultado, neto, detalle } = this.liquidar(jugador, crupier, mano.monto);

    // Cerrar la mano es lo que "gana" la carrera: si otra request llegó antes, esto devuelve null.
    const terminada = await this.manoRepo.actualizarConRevision(mano.id, revisionEsperada, {
      ...cambios,
      estado: 'terminada',
      resultado,
      neto,
    });
    if (!terminada) throw falla(409, MENSAJE_REVISION);

    // Sin historial (pruebas aisladas) no hay saldo atómico compartido: se usa el repo de usuarios.
    if (!this.partidaRepo) {
      if (neto < 0 && usuario.saldo < -neto) {
        await this.manoRepo.reabrir(mano.id);
        throw falla(409, 'Saldo insuficiente para liquidar la pérdida.');
      }
      const saldo = Math.max(0, usuario.saldo + neto);
      await this.usuarioRepo.editar(usuario.id, { saldo });
      return this.presentar(terminada, saldo);
    }

    // Mismo $inc atómico que usa la ruleta: si es pérdida, exige saldo >= -neto para nunca quedar negativo.
    const montoRequerido = neto < 0 ? -neto : 0;
    const saldoFinal = await this.partidaRepo.aplicarCambioSaldo(usuario.id, neto, montoRequerido);
    if (saldoFinal === null) {
      await this.manoRepo.reabrir(mano.id);
      throw falla(409, 'Saldo insuficiente para liquidar la partida o usuario no encontrado.');
    }

    try {
      await this.partidaRepo.crear({
        usuarioId: usuario.id,
        juego: 'blackjack',
        montoApuesta: mano.monto,
        gano: resultado === 'Ganó',
        pagoTotal: neto > 0 ? mano.monto + neto : neto === 0 ? mano.monto : 0,
        deltaSaldo: neto,
        saldoResultante: saldoFinal,
        manoId: mano.id,
        detalle,
        manoJugador: jugador,
        manoCrupier: crupier,
      });
    } catch (error) {
      let revertido = false;
      try {
        revertido = Boolean(await this.partidaRepo.revertirCambioSaldo(usuario.id, neto));
      } catch (errRevert) {
        console.error('CRÍTICO: no se pudo revertir saldo', { usuarioId: usuario.id, neto, errRevert });
      }

      try {
        await this.manoRepo.reabrir(mano.id);
      } catch (errReabrir) {
        console.error('CRÍTICO: no se pudo reabrir la mano tras fallo de historial', { manoId: mano.id, errReabrir });
      }

      if (!revertido) {
        throw falla(500, 'Error al registrar la partida y no se pudo restaurar el saldo.');
      }
      throw falla(500, 'Error al registrar la partida; el saldo fue restaurado y la mano sigue abierta.');
    }

       return this.presentar(terminada, saldoFinal);
  }
}

module.exports = { ManoService };
