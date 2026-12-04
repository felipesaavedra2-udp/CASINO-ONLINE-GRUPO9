const crypto = require('crypto');
const { falla } = require('./errores');

const ID = /^[a-fA-F0-9]{24}$/;
const NUMEROS_ROJOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

function obtenerColorNumero(numero) {
  if (numero === 0) {
    return 'verde';
  }
  if (NUMEROS_ROJOS.has(numero)) {
    return 'rojo';
  }
  return 'negro';
}

function sortearNumeroRuleta() {
  return crypto.randomInt(0, 37);
}

function normalizarYValidarApuesta(tipoApuesta, valorApostado, monto) {
  if (typeof monto !== 'number' || !Number.isSafeInteger(monto) || monto <= 0) {
    throw falla(400, 'La apuesta debe ser un número entero mayor a 0');
  }
  if (typeof tipoApuesta !== 'string') {
    throw falla(400, 'Tipo de apuesta inválido. Usa: numero, color, paridad o mitad');
  }
  const tipo = tipoApuesta.trim().toLowerCase();

  if (tipo === 'numero') {
    const num = Number(valorApostado);
    if (
      valorApostado === '' ||
      valorApostado === null ||
      valorApostado === undefined ||
      typeof valorApostado === 'boolean' ||
      !Number.isInteger(num) ||
      num < 0 ||
      num > 36
    ) {
      throw falla(400, 'Para apuesta por número debes indicar un entero entre 0 y 36');
    }
    return { tipo, valorNormalizado: num };
  }

  if (typeof valorApostado !== 'string') {
    throw falla(400, 'Valor de apuesta inválido');
  }
  const valor = valorApostado.trim().toLowerCase();

  if (tipo === 'color') {
    if (valor !== 'rojo' && valor !== 'negro') {
      throw falla(400, 'Para apuesta por color debes indicar "rojo" o "negro"');
    }
    return { tipo, valorNormalizado: valor };
  }

  if (tipo === 'paridad') {
    if (valor !== 'par' && valor !== 'impar') {
      throw falla(400, 'Para apuesta por paridad debes indicar "par" o "impar"');
    }
    return { tipo, valorNormalizado: valor };
  }

  if (tipo === 'mitad') {
    if (valor !== 'bajo' && valor !== 'alto') {
      throw falla(400, 'Para apuesta por mitad debes indicar "bajo" (1-18) o "alto" (19-36)');
    }
    return { tipo, valorNormalizado: valor };
  }

  throw falla(400, 'Tipo de apuesta inválido. Usa: numero, color, paridad o mitad');
}

function evaluarResultado(tipo, valorNormalizado, numeroGanador, monto) {
  const colorGanador = obtenerColorNumero(numeroGanador);
  let gano = false;
  let multiplicador = 0;

  if (tipo === 'numero') {
    gano = numeroGanador === valorNormalizado;
    multiplicador = gano ? 36 : 0;
  } else if (tipo === 'color') {
    gano = colorGanador === valorNormalizado;
    multiplicador = gano ? 2 : 0;
  } else if (tipo === 'paridad') {
    gano = numeroGanador !== 0 && (valorNormalizado === 'par' ? numeroGanador % 2 === 0 : numeroGanador % 2 !== 0);
    multiplicador = gano ? 2 : 0;
  } else if (tipo === 'mitad') {
    gano = valorNormalizado === 'bajo'
      ? numeroGanador >= 1 && numeroGanador <= 18
      : numeroGanador >= 19 && numeroGanador <= 36;
    multiplicador = gano ? 2 : 0;
  }

  const pagoTotal = monto * multiplicador;
  const deltaSaldo = pagoTotal - monto;

  return {
    colorGanador,
    gano,
    multiplicador,
    pagoTotal,
    deltaSaldo,
  };
}

class PartidaService {
  constructor(partidaRepo, manoRepo = null) {
    this.partidaRepo = partidaRepo;
    this.manoRepo = manoRepo;
  }


  validarIdUsuario(usuarioId) {
    if (typeof usuarioId !== 'string' || !ID.test(usuarioId)) {
      throw falla(400, 'El id de usuario no es válido');
    }
  }

  validarIdPartida(partidaId) {
    if (typeof partidaId !== 'string' || !ID.test(partidaId)) {
      throw falla(400, 'El id de partida no es válido');
    }
  }

  async jugarRuleta(usuarioId, cuerpo) {
    this.validarIdUsuario(usuarioId);
    if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
      throw falla(400, 'El cuerpo debe ser un objeto JSON');
    }

    const { tipo, valorNormalizado } = normalizarYValidarApuesta(
      cuerpo.tipoApuesta,
      cuerpo.valorApostado,
      cuerpo.apuesta
    );

        const monto = cuerpo.apuesta;
    const reservado = this.manoRepo ? await this.manoRepo.sumarReservadoUsuario(usuarioId) : 0;
    const saldoResultante = await this.partidaRepo.aplicarCambioSaldo(
      usuarioId,
      -monto,
      monto + reservado
    );
    if (saldoResultante === null) {
      throw falla(409, 'Saldo insuficiente o usuario no encontrado');
    }


    const numeroGanador = sortearNumeroRuleta();
    const evaluacion = evaluarResultado(tipo, valorNormalizado, numeroGanador, monto);
    const pagoAdicional = evaluacion.pagoTotal;

    let saldoFinal = saldoResultante;
    if (pagoAdicional > 0) {
      let acreditado = null;
      let errorAcreditacion = null;
      try {
        acreditado = await this.partidaRepo.aplicarCambioSaldo(usuarioId, pagoAdicional, 0);
      } catch (error) {
        errorAcreditacion = error;
      }
      if (acreditado === null || errorAcreditacion) {
        let revertido = false;
        try {
          await this.partidaRepo.revertirCambioSaldo(usuarioId, -monto);
          revertido = true;
        } catch (errRevert) {
          console.error('CRÍTICO: no se pudo revertir apuesta tras fallo al acreditar premio', {
            usuarioId,
            monto,
            errRevert,
          });
        }
        if (revertido) {
          throw falla(500, 'No se pudo acreditar el premio de la partida; la apuesta fue restaurada');
        }
        throw falla(500, 'No se pudo acreditar el premio de la partida y no se pudo confirmar la restauración de la apuesta');
      }
      saldoFinal = acreditado;
    }

    try {
      const partida = await this.partidaRepo.crear({
        usuarioId,
        juego: 'ruleta',
        tipoApuesta: tipo,
        valorApostado: valorNormalizado,
        montoApuesta: monto,
        numeroGanador,
        colorGanador: evaluacion.colorGanador,
        gano: evaluacion.gano,
        multiplicador: evaluacion.multiplicador,
        pagoTotal: evaluacion.pagoTotal,
        deltaSaldo: evaluacion.deltaSaldo,
        saldoResultante: saldoFinal,
      });

      return {
        partida,
        saldo: saldoFinal,
      };
    } catch (error) {
      const netoAplicado = evaluacion.deltaSaldo;
      let revertido = false;
      try {
        await this.partidaRepo.revertirCambioSaldo(usuarioId, netoAplicado);
        revertido = true;
      } catch (errRevert) {
        console.error('CRÍTICO: no se pudo revertir saldo', { usuarioId, netoAplicado, errRevert });
      }
      if (revertido) {
        throw falla(500, 'Error al registrar la partida; el saldo fue restaurado');
      }
      throw falla(500, 'Error al registrar la partida y no se pudo confirmar la restauración del saldo');
    }
  }

  async historialUsuario(usuarioId) {
    this.validarIdUsuario(usuarioId);
    return this.partidaRepo.listarPorUsuario(usuarioId);
  }

  async obtenerPartidaPorId(partidaId, usuarioId) {
    this.validarIdUsuario(usuarioId);
    this.validarIdPartida(partidaId);

    const partida = await this.partidaRepo.buscarPorId(partidaId);
    if (!partida) {
      throw falla(404, 'La partida no existe');
    }
    if (partida.usuarioId !== usuarioId) {
      throw falla(403, 'No puedes consultar partidas de otro usuario');
    }
    return partida;
  }
}

module.exports = { PartidaService, obtenerColorNumero };