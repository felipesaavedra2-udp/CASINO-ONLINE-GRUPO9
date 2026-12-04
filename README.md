# UDP Grand Casino — Grupo 9

Casino online que opera con **créditos virtuales** (sin dinero real). Los jugadores se registran,
juegan **ruleta** y **blackjack**, revisan su historial y compiten en un ranking. Los administradores
gestionan juegos, usuarios y partidas, y consultan estadísticas generales.

CIT2308 — Desarrollo Web y Móvil · UDP 2026-2 · Entrega 2 (frontend dinámico, MVC y PWA).

## Integrantes

- Domingo Avila
- Felipe Saavedra
- Benjamin Vergara

## Funcionalidades implementadas

- Registro e inicio de sesión con vistas y navegación según el rol de jugador o administrador.
- Gestión de créditos virtuales y catálogo de juegos activos.
- Ruleta con apuestas a número, color o rango y blackjack con opciones para pedir carta o plantarse.
- Historial de partidas, ranking de jugadores y estadísticas personales y generales.
- Herramientas de administración para juegos, usuarios, saldos y partidas.
- Interfaz adaptable, aviso de conexión y recursos para instalación como aplicación web.

El frontend de la Entrega 2 todavía guarda sus datos en el navegador. La API de la Entrega 3
implementa registro, login y consulta del perfil con MongoDB; su integración con la interfaz está
pendiente. Las cuentas locales del frontend no son cuentas de la API.

## Tecnologías

- HTML, CSS y JavaScript con módulos ES.
- Alpine.js 3.14.8, incluido localmente.
- Arquitectura MVC por dominios: vistas, controladores, servicios y repositorio.
- `localStorage` para persistencia y Web Locks para coordinar operaciones de partidas entre
  pestañas compatibles.
- Web App Manifest y Service Worker para las capacidades PWA.
- nginx en AWS EC2 para servir archivos estáticos.

## Acceso

| | |
|---|---|
| **Aplicación pública** | [https://52-70-77-187.sslip.io/](https://52-70-77-187.sslip.io/) |
| **IP elástica** | `52.70.77.187`, asociada a la instancia EC2 |
| **Versión publicada** | Commit `491503a` de `origin/develop` |
| **HTTPS** | Let's Encrypt; configurado en nginx |
| **PWA** | Service Worker registrado y activado en Chrome |

Usa el dominio HTTPS de la tabla para acceder a la aplicación y mantener un único origen para la
sesión, `localStorage` y el Service Worker.

## Rutas y vistas

| Ruta | Rol | Propósito |
|---|---|---|
| `/index.html` | público | Inicio de sesión |
| `/registro.html` | público | Alta de cuenta (recibe 1.000 créditos) |
| `/jugador/dashboard.html` | jugador | Mi cuenta: saldo y accesos rápidos |
| `/jugador/juegos.html` | jugador | Catálogo de juegos activos |
| `/jugador/ruleta.html` | jugador | Mesa de ruleta: apuesta a número, color o rango |
| `/jugador/blackjack.html` | jugador | Mesa de blackjack: pedir carta o plantarse |
| `/jugador/historial.html` | jugador | Historial de partidas propias y estadísticas |
| `/jugador/ranking.html` | jugador | Ranking por créditos netos |
| `/admin/panel.html` | admin | Resumen general y accesos |
| `/admin/juegos.html` | admin | CRUD de juegos, activar/desactivar |
| `/admin/usuarios.html` | admin | CRUD de usuarios y saldos |
| `/admin/partidas.html` | admin | Listar, corregir y anular partidas |
| `/admin/estadisticas.html` | admin | Estadísticas generales |

Las páginas privadas verifican sesión y rol antes de mostrar su contenido.

## Arquitectura

Cada dominio tiene **vista, controlador, servicio** y un único contrato de datos compartido.

```
index.html, registro.html, jugador/*.html, admin/*.html     VISTAS (Alpine, sin lógica)
js/
  main.js                       composition root: conecta servicios y componentes Alpine
  pwa.js                        registra el Service Worker
  inicializarJuegos.js          configura componentes de juegos
  controladores/                coordinan: reciben un servicio, traducen eventos en órdenes
  servicios/                    reglas de negocio: reciben el repositorio por constructor
  repositorio/
    Repository.js               contrato (clase base, métodos async)
    LocalStorageRepository.js   implementación: el único archivo que toca el almacenamiento
  componentes/                  piezas Alpine reutilizables (formularios, filas, menú, estados)
  estadoVista.js                estado de carga y error para vistas
  formato.js                    formato de créditos y fechas
  util/formato.js               compatibilidad: reexporta las funciones de formato
  vendor/                       Alpine 3.14.8 local y licencia MIT
tests/                          pruebas de regresión
sw.js · manifest.json · icons/  recursos PWA
```

| Dominio | Vistas | Controlador | Servicio |
|---|---|---|---|
| Usuarios | `index`, `registro`, `jugador/dashboard`, `admin/usuarios` | `UsuarioController.js` | `UsuarioService.js` |
| Juegos | `jugador/juegos`, `admin/juegos` | `JuegoController.js` | `JuegoService.js` |
| Partidas | `jugador/ruleta`, `jugador/blackjack`, `jugador/historial`, `admin/partidas` | `PartidaController.js` | `PartidaService.js` |
| Reportes | `jugador/ranking`, `admin/panel`, `admin/estadisticas` | `ReporteController.js` | `ReporteService.js` |

Flujo de una acción: **vista → controlador → servicio → repositorio**.
El HTML nunca valida ni guarda; el controlador nunca valida ni conoce el almacenamiento;
el servicio nunca sabe dónde se guardan los datos.

### Cambiar la fuente de datos

Hoy los datos viven en el navegador. Para pasar a una API (Entrega 3) se implementa el contrato
de repositorio y se adapta su creación en `js/main.js`. Las operaciones de partidas necesitan
además conservar la atomicidad de `transaccionPartidas`; una API debe proporcionar una transacción
equivalente en el servidor. No basta con sustituir lecturas y escrituras independientes.

Las vistas y controladores consumen los servicios mediante sus interfaces actuales.

## PWA

- `manifest.json` con nombre, íconos de 192 y 512 px, `display: standalone` y colores del tema.
- `sw.js` precarga las páginas, CSS, módulos JavaScript, íconos y Alpine local.
  Usa cachés `casino-shell-<VERSION>`, red primero y copia local cuando no hay conexión.
- `js/pwa.js` registra el Service Worker sin reutilizar su caché HTTP. Una actualización muestra
  un botón para recargar sin interrumpir automáticamente formularios o manos en curso.
- La activación elimina solo cachés anteriores propias, incluida la antigua `casino-v1`.
- **Al cambiar recursos esenciales, actualizar `VERSION` y revisar `SHELL` en `sw.js`.**
- Se necesita una primera instalación con conexión y servir el sitio por HTTPS o localhost.
  Una pestaña ya abierta conserva el JavaScript cargado hasta recargar.
- Se conservan los íconos de `icons/` y las copias aportadas en la raíz. El manifiesto utiliza `icons/`.
- El equipo confirmó HTTPS en el dominio público y que el Service Worker está registrado y
  activado en Chrome. El comportamiento offline debe probarse por separado en el navegador.

## Persistencia de partidas

El repositorio guarda usuarios, historial y manos de Blackjack en una sola escritura en
`casino:estadoPartidas` al confirmar la primera operación de partidas. Conserva las claves
anteriores y las interfaces de acceso para el resto de los módulos. Las manos reservan créditos,
se recuperan tras recargar y no se liquidan dos veces.

Las escrituras se coordinan con Web Locks entre pestañas. Sin soporte de Web Locks se rechazan
las operaciones de partidas. Los datos siguen siendo locales al navegador y al origen:
`localhost` y `127.0.0.1` mantienen almacenamientos distintos.

## Comprobaciones automatizadas

- Partidas, exclusivamente con almacenamiento simulado: servir el proyecto y abrir
  `/tests/partidas.regresion.html`.
- PWA y regresiones de partidas en un perfil y servidor temporales aislados:
  `py tests/pwa.regresion.py` (o `python3 tests/pwa.regresion.py`).
  Requiere Chrome; puede indicarse su ejecutable mediante la variable `CHROME_PATH`.
- `git diff --check` y `git diff --cached --check` comprueban espacios y marcadores de conflicto.

Estas pruebas no usan perfiles existentes ni modifican datos reales.

## Cómo correrlo en local

El Service Worker necesita que el sitio venga servido (no abierto como archivo):

```bash
python3 -m http.server 8080
# abrir http://localhost:8080
```

## Despliegue público (AWS)

La aplicación se sirve como archivos estáticos desde una instancia **AWS EC2 con Ubuntu 24.04**.
La Elastic IP `52.70.77.187` está asociada a la instancia y el sitio público es
[https://52-70-77-187.sslip.io/](https://52-70-77-187.sslip.io/). La versión publicada corresponde
al commit `491503a` de `origin/develop`.

nginx sirve `/var/www/casino-nueva-version` como raíz del sitio. El archivo de sitio habilitado es
`/etc/nginx/sites-enabled/udp-grand-casino`. HTTPS está configurado con un certificado de Let's
Encrypt. nginx debe servir desde la raíz los recursos `/sw.js`, `/manifest.json`, `/icons/`,
`/css/` y `/js/`.

El Service Worker fue registrado y activado en Chrome. Antes de una entrega, comprueba también la
renovación del certificado y el comportamiento offline desde el dominio público; el registro del
worker por sí solo no confirma que todas las rutas funcionen sin conexión.

## Video de presentación

Enlace al video final: https://drive.google.com/file/d/1lNTEKhhgP4o9xIzwWQ-5w-vq5KhX2SsC/view?usp=sharing

## Flujo Git

Ramas `feature/*` integradas a `develop` mediante pull request. Sin commits directos a `main`.

### Notas de desarrollo

El diseño "responsive" del dashboard y de las mesas de juego está pensado principalmente para pantallas de escritorio. En celulares con pantallas muy pequeñas podría requerir algo de "scroll" o ajustes visuales.

Como los datos actualmente viven en el "localStorage" del navegador, las cuentas y el saldo volverán a su estado inicial si se prueba la aplicación usando el modo incógnito.


## Instalación y ejecución de la API

Requisitos: Node.js 22 y MongoDB 8 corriendo en `127.0.0.1:27017`.

```bash
git clone https://github.com/felipesaavedra2-udp/CASINO-ONLINE-GRUPO9.git
cd CASINO-ONLINE-GRUPO9/backend
npm ci
cp .env.example .env     # completar JWT_SECRET con un secreto largo
```

Variables de entorno (`backend/.env.example` trae solo nombres y valores de ejemplo):

| Variable | Para qué sirve | Ejemplo |
|---|---|---|
| `PORT` | Puerto de la API (por defecto 8001) | `8001` |
| `MONGODB_URI` | Conexión a MongoDB (obligatoria) | `mongodb://127.0.0.1:27017/casino` |
| `JWT_SECRET` | Secreto para firmar los tokens (obligatoria) | `cambia-esto-por-un-secreto-largo` |
| `JWT_EXPIRA` | Duración del token | `1h` |

Si falta `MONGODB_URI` o `JWT_SECRET`, el servidor se detiene al arrancar y dice cuál falta.
`JWT_EXPIRA` admite un entero positivo y una unidad (`s`, `m`, `h`, `d`, `w`, `y`), como `30m`
o `1h`. Sin unidad o con una duración inválida, la app también se detiene antes de escuchar.

### Desarrollo local

```bash
cd backend
npm start                # node --env-file-if-exists=.env server.js
npm run dev              # node --watch --env-file=.env server.js
```

### Producción (EC2 con systemd)

El repositorio vive en `/home/ubuntu/CASINO-ONLINE-GRUPO9` (carpeta `backend/`), mientras que
nginx sirve el frontend desde `/var/www/casino-nueva-version` (configurado en
`/etc/nginx/sites-enabled/udp-grand-casino`) y reenvía `/api/` al puerto `8001` (ver
`backend/deploy/nginx-casino.conf`):

```bash
sudo cp backend/deploy/api.service /etc/systemd/system/api.service
sudo systemctl daemon-reload
sudo systemctl enable --now api
systemctl status api
journalctl -u api -f
```

El servicio se reinicia solo si se cae (`Restart=always`).

### Probar que la API responde

```bash
curl -i http://localhost:8001/api/salud        # 200 {"estado":"ok","baseDatos":"conectada"}
curl -i http://localhost:8001/api/no-existe    # 404 {"error":"No existe GET /api/no-existe"}
```

### Autenticación y usuarios — API de la Entrega 3

La API usa `ruta → servicio → repositorio → modelo`. `app.js` construye el repositorio Mongo,
lo inyecta en `AuthService` y `UsuarioService`, y entrega los servicios a los routers y al
middleware JWT según corresponda. Los servicios usan el contrato asíncrono del repositorio.

| Método | Ruta | Cuerpo JSON | Éxito | Errores esperados | Acceso |
|---|---|---|---|---|---|
| GET | `/api/salud` | Ninguno | 200 `{ estado, baseDatos }` | 500 interno | Público |
| POST | `/api/auth/registro` | `{ nombre, correo, clave, confirmar }` | 201 `{ token, usuario }`, `Location: /api/usuarios/<id>` | 400 entrada inválida, 409 correo duplicado | Público |
| POST | `/api/auth/login` | `{ correo, clave }` | 200 `{ token, usuario }` | 400 entrada inválida, 401 credenciales incorrectas | Público |
| GET | `/api/usuarios/me` | Ninguno | 200 perfil propio | 404 cuenta inexistente | Perfil propio |
| GET | `/api/usuarios` | Ninguno | 200 lista de usuarios | 403 sin permiso | Admin |
| GET | `/api/usuarios/:id` | Ninguno | 200 usuario | 400 ID inválido, 403 usuario ajeno, 404 cuenta inexistente | Dueño o admin |
| POST | `/api/usuarios` | `{ nombre, correo, clave, rol, saldo }` | 201 usuario, `Location: /api/usuarios/<id>` | 400 entrada inválida, 403 sin permiso, 409 correo duplicado | Admin |
| PUT | `/api/usuarios/:id` | `{ nombre, correo, rol, saldo }`, con `clave` opcional | 200 usuario editado | 400 entrada o ID inválido, 403 sin permiso, 404 cuenta inexistente, 409 conflicto | Admin |
| PATCH | `/api/usuarios/:id` | Uno o más de `nombre`, `correo`, `rol`, `saldo`, `clave` | 200 usuario editado | 400 entrada o ID inválido, 403 sin permiso, 404 cuenta inexistente, 409 conflicto | Admin |
| DELETE | `/api/usuarios/:id` | Ninguno | 204 sin cuerpo | 400 ID inválido, 403 sin permiso, 404 cuenta inexistente, 409 conflicto | Admin |

Las respuestas con cuerpo son JSON. Los errores tienen la forma `{ "error": "mensaje" }`.
Una ruta inexistente responde 404 y un JSON mal formado responde 400 con esa misma forma.
Las rutas protegidas devuelven 401 cuando el token falta, es inválido o ha vencido, con
`WWW-Authenticate: Bearer`. Los errores internos devuelven 500 sin detalles.

El CRUD acepta los roles `jugador` y `admin` y requiere un saldo entero no negativo.
`PUT` exige todos los campos editables del perfil. `PATCH` conserva los campos omitidos.
En ambos, omitir la clave o enviarla como cadena vacía conserva la contraseña. La API responde
409 al intentar eliminar la cuenta propia o dejar la aplicación sin administradores.

Registro exige un nombre de 2 a 40 caracteres después de quitar espacios de los extremos,
correo válido y clave de al menos 4 caracteres, no completamente en blanco. La clave se conserva
tal como se escribió, sin recortarla. Se rechazan claves de más de 72 bytes UTF-8 para evitar el
truncamiento de bcrypt. `confirmar` debe coincidir con `clave`. Cuerpos vacíos, tipos inválidos y
campos adicionales se rechazan con 400 antes de guardar. El cliente no puede asignar `rol`,
`saldo`, `hash`, `id` ni fecha: registro fija `jugador`, 1.000 créditos y fecha del servidor.
El correo se guarda sin espacios externos y en minúsculas, con índice único en MongoDB.

Un login bien formado con correo inexistente o clave incorrecta responde siempre
401 `{ "error": "Correo o contraseña incorrectos" }`. El mínimo de cuatro caracteres se aplica
al registro; una clave incorrecta corta en login también responde 401.

Registro y login devuelven el mismo contrato para permitir la futura sesión automática tras el alta:

```json
{
  "token": "<JWT firmado>",
  "usuario": {
    "id": "<id de MongoDB como texto>",
    "nombre": "Benjamin",
    "correo": "benjamin@example.com",
    "rol": "jugador",
    "saldo": 1000,
    "creado": "<fecha ISO 8601>"
  }
}
```

El hash bcrypt con costo 10 se guarda en MongoDB y nunca sale en una respuesta. Tampoco se
devuelven clave, confirmación, `_id` ni `__v`. El JWT se firma con HS256, usa el ID del usuario
en `sub`, incluye correo, fecha de emisión y vencimiento, y no contiene claves ni hashes.

Para consultar datos se envía `Authorization: Bearer <token>`. El middleware verifica firma,
algoritmo y vencimiento, deja `{ id, correo }` en `req.usuario` y permite continuar.
Los demás routers de datos deben montarse con el mismo middleware en `app.js`, igual que usuarios;
`/api/auth` queda público. `/api/salud` es un diagnóstico público, no una colección de datos de usuarios.
No hay cierre de sesión ni renovación de tokens en el servidor en esta rama.

### Comprobación manual de autenticación y persistencia

Con MongoDB local activo y el `.env` configurado, ejecutar desde `backend/`:

1. Arrancar la API con `npm start` y registrar una cuenta de desarrollo por `/api/auth/registro`.
2. Guardar el ID recibido y comprobar `/api/usuarios/me` usando su token.
3. Detener la API con Ctrl+C y volver a arrancarla con `npm start`.
4. Hacer login con la misma cuenta y comprobar que conserva ID, saldo y fecha.

Ejemplo de registro local (si el correo ya existe, responde 409):

```bash
curl -i http://localhost:8001/api/auth/registro \
  -H 'Content-Type: application/json' \
  -d '{"nombre":"Benjamin","correo":"benjamin@example.com","clave":"1234","confirmar":"1234"}'
```

La cuenta de prueba publicada para evaluación, la integración del frontend y la comprobación
de estas rutas en EC2 quedan pendientes de las siguientes ramas; este ejemplo no crea una cuenta
automáticamente al arrancar el servidor.

Para probar las operaciones administrativas en una base de desarrollo, registra una segunda
cuenta por la API y asigna el rol `admin` a esa cuenta en MongoDB. Vuelve a iniciar sesión con
ella y usa su token para listar, consultar, crear, reemplazar, editar y eliminar una cuenta
de prueba. Comprueba que el token de la primera cuenta permite consultar su perfil y recibe
403 en las operaciones administrativas. Tras reiniciar la API, verifica que se conserva
una edición y que una cuenta eliminada sigue devolviendo 404.
