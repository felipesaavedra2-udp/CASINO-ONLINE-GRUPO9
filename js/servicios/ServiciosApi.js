import { JuegoService } from './JuegoService.js';
import { PartidaService } from './PartidaService.js';

export class UsuarioApiService {
  constructor(repo) {
    this.repo = repo;
  }

  async registrar({ nombre, correo, clave, confirmar }) {
    return this.repo.autenticar('registro', { nombre, correo, clave, confirmar });
  }

  async iniciarSesion(correo, clave) {
    return this.repo.autenticar('login', { correo, clave });
  }

  async sesionActual() {
    return this.repo.sesionActual();
  }

  async cerrarSesion() {
    this.repo.cerrarSesion();
  }

  async listar() {
    return this.repo.listar('usuarios');
  }

  async obtener(id) {
    return this.repo.buscar('usuarios', id);
  }

  async crear({ nombre, correo, clave, rol, saldo }) {
    return this.repo.crear('usuarios', { nombre, correo, clave, rol, saldo: Number(saldo) });
  }

  async editar({ id, nombre, correo, clave, rol, saldo }) {
    return this.repo.editar('usuarios', { id, nombre, correo, clave, rol, saldo: Number(saldo) });
  }

  async eliminar(id) {
    return this.repo.eliminar('usuarios', id);
  }
}

export class JuegoApiService extends JuegoService {
  async asegurar() {
    // El servidor inicializa el catálogo antes de listarlo.
  }
}

export class PartidaApiService extends PartidaService {
  async saldoDe() {
    const manoActiva = await this.repo.obtenerManoActiva();
    return manoActiva?.saldo ?? this.repo.obtenerSaldo();
  }

  async obtenerManoBlackjack() {
    return this.repo.obtenerManoActiva();
  }

  async repartirBlackjack(_usuarioId, monto) {
    return this.repo.repartir(monto);
  }

  async pedirCarta(mano) {
    return this.repo.pedirCarta(mano);
  }

  async plantarse(mano) {
    return this.repo.plantarse(mano);
  }
}
