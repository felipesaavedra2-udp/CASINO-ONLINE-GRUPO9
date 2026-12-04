import { ApiRepository, guardarToken, limpiarToken, obtenerToken } from './ApiRepository.js';

const RECURSOS = { usuarios: '/usuarios', juegos: '/juegos' };

function rutaRecurso(coleccion) {
  if (!Object.hasOwn(RECURSOS, coleccion)) {
    throw new Error(`La operación sobre ${coleccion} no está disponible en la API.`);
  }
  return RECURSOS[coleccion];
}

export class CasinoApiRepository extends ApiRepository {
  async peticion(ruta, { method = 'GET', body, publica = false } = {}) {
    const token = publica ? null : obtenerToken();
    if (!publica && !token) {
      const error = new Error('Inicia sesión para continuar.');
      error.status = 401;
      throw error;
    }

    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const respuesta = await fetch(`/api${ruta}`, { method, headers, body, cache: 'no-store' });
    if (respuesta.status === 204) return null;

    const datos = await respuesta.json().catch(() => null);
    if (!respuesta.ok) {
      const error = new Error(datos?.error ?? `Error del servidor (${respuesta.status}).`);
      // Las credenciales incorrectas deben quedarse en el formulario de login.
      if (respuesta.status === 401 && token && obtenerToken() === token) {
        limpiarToken();
        error.status = 401;
      }
      throw error;
    }
    if (datos === null) throw new Error('La API no devolvió una respuesta JSON válida.');
    return datos;
  }

  async autenticar(operacion, cuerpo) {
    const { token, usuario } = await this.peticion(`/auth/${operacion}`, {
      method: 'POST', body: JSON.stringify(cuerpo), publica: true,
    });
    if (!usuario || !token) throw new Error('La API no devolvió una sesión válida.');
    guardarToken(token);
    if (obtenerToken() !== token) throw new Error('No se pudo guardar la sesión.');
    return usuario;
  }

  async sesionActual() {
    if (!obtenerToken()) return null;
    try {
      return await this.peticion('/usuarios/me');
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  }

  cerrarSesion() {
    limpiarToken();
  }

  async listar(coleccion) {
    if (coleccion === 'partidas') return super.listar(coleccion);
    return this.peticion(rutaRecurso(coleccion));
  }

  async buscar(coleccion, id) {
    if (coleccion === 'partidas') return super.buscar(coleccion, id);
    return this.peticion(`${rutaRecurso(coleccion)}/${encodeURIComponent(id)}`);
  }

  async crear(coleccion, item) {
    if (coleccion === 'partidas') return super.crear(coleccion, item);
    return this.peticion(rutaRecurso(coleccion), { method: 'POST', body: JSON.stringify(item) });
  }

  async editar(coleccion, { id, ...campos }) {
    if (coleccion === 'partidas') return super.editar(coleccion, { id, ...campos });
    return this.peticion(`${rutaRecurso(coleccion)}/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify(campos),
    });
  }

  async eliminar(coleccion, id) {
    if (coleccion === 'partidas') return super.eliminar(coleccion, id);
    return this.peticion(`${rutaRecurso(coleccion)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async obtenerManoActiva() {
    const [mano] = await this.peticion('/manos?estado=jugando');
    return mano ?? null;
  }

  async repartir(monto) {
    return this.peticion('/manos', { method: 'POST', body: JSON.stringify({ monto: Number(monto) }) });
  }

  async pedirCarta({ id, revision }) {
    return this.peticion(`/manos/${encodeURIComponent(id)}/cartas`, {
      method: 'POST', body: JSON.stringify({ revision }),
    });
  }

  async plantarse({ id, revision }) {
    return this.peticion(`/manos/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify({ estado: 'plantada', revision }),
    });
  }
}
