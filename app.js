
// GESTOR DE SOLICITUDES.
// Comandos:
//   - alta --nombre "Pepe" --email "pepe@gmail.com" --telefono "6006660001..." --nota "opcional"
//   - listar [--estado pendiente|aceptada|rechazada]
//   - aceptar --id <uuid>
//   - rechazar --id <uuid>

// 1) Importar módulos de npm
const yargs = require('yargs');              // leer y validar argumentos de consola
const chalk = require('chalk');              // colorear mensajes en la consola
const { v4: uuidv4 } = require('uuid');      // generar IDs únicos

// 2) Importar módulos nativos
const fs = require('fs');                    // trabajar con archivos
const path = require('path');                // construir rutas seguras (Windows/Mac/Linux)

// 3) Rutas importantes
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'solicitudes.json');
const LOGS_DIR = path.join(__dirname, 'logs');
const LOG_PATH = path.join(LOGS_DIR, 'actividad.log');

// 4) Asegurar carpetas y archivo JSON
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });
if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, '[]', 'utf8'); // base vacía

// 5) Helper: leer BD (JSON) y escribir BD
function leerBD() {
  try {
    const contenido = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(contenido);
  } catch (err) {
    console.error(chalk.red('Error leyendo la base de datos:'), err.message);
    return [];
  }
}

function escribirBD(lista) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(lista, null, 2), 'utf8');
  } catch (err) {
    console.error(chalk.red('Error escribiendo la base de datos:'), err.message); // 
  }
}

// 6) Helper: escribir una línea en el log
function logLinea(texto) {
  const ahora = new Date().toISOString();
  const linea = `[${ahora}] ${texto}\n`;
  fs.appendFile(LOG_PATH, linea, (err) => {
    if (err) console.error(chalk.red('Error escribiendo log:'), err.message);
  });
}

// 7) Operaciones del dominio (CRUD simplificado)
function crearSolicitud({ nombre, email, telefono, nota }) {
  const solicitud = { // UUID
    id: uuidv4(),
    nombre,
    email,
    telefono,
    nota: nota || '',
    estado: 'pendiente', // estados posibles: pendiente | aceptada | rechazada
    fechaAlta: new Date().toISOString()
  };

  const lista = leerBD();
  lista.push(solicitud);
  escribirBD(lista);
  logLinea(`ALTA id=${solicitud.id} nombre="${nombre}" email="${email}"`);
  return solicitud;
}

function listarSolicitudes(estado) {
  const lista = leerBD();
  if (!estado) return lista;
  return lista.filter((s) => s.estado === estado);
}

function cambiarEstado(id, nuevoEstado) {
  const lista = leerBD();
  const idx = lista.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  lista[idx].estado = nuevoEstado;
  lista[idx].fechaCambio = new Date().toISOString();
  escribirBD(lista);
  logLinea(`CAMBIO id=${id} estado=${nuevoEstado}`);
  return lista[idx];
}

// 8) Configurar yargs (comandos y opciones)
yargs
  .command(
    'alta',
    'Dar de alta una nueva solicitud',
    (y) => {
      return y
        .option('nombre', { alias: 'n', type: 'string', demandOption: true, describe: 'Nombre de la persona' })
        .option('email', { alias: 'e', type: 'string', demandOption: true, describe: 'Email de contacto' })
        .option('telefono', { alias: 't', type: 'string', demandOption: true, describe: 'Teléfono de contacto' })
        .option('nota', { alias: 'o', type: 'string', demandOption: false, describe: 'Comentario opcional' });
    },
    (argv) => {
      const solicitud = crearSolicitud(argv);
      console.log(chalk.green('Solicitud creada con éxito:')); // CHALK
      console.log(solicitud);
    }
  )
  .command(
    'listar',
    'Listar solicitudes (todas o por estado)',
    (y) => {
      return y.option('estado', {
        alias: 's',
        choices: ['pendiente', 'aceptada', 'rechazada'],
        describe: 'Filtrar por estado'
      });
    },
    (argv) => {
      const lista = listarSolicitudes(argv.estado);
      if (lista.length === 0) {
        console.log(chalk.yellow('No hay solicitudes para mostrar.')); // CHALK
        return;
      }
      console.log(chalk.cyan(`Mostrando ${lista.length} solicitud(es):`)); // CHALK 
      for (const s of lista) {
        const color = s.estado === 'pendiente' ? chalk.white : s.estado === 'aceptada' ? chalk.green : chalk.red;
        console.log(color(`- [${s.estado}] ${s.nombre} <${s.email}> id=${s.id}`)); 
      }
    }
  )
  .command(
    'aceptar',
    'Aceptar una solicitud por id',
    (y) => y.option('id', { type: 'string', demandOption: true, describe: 'ID de la solicitud' }),
    (argv) => {
      const s = cambiarEstado(argv.id, 'aceptada');
      if (!s) {
        console.log(chalk.red('No se encontró la solicitud con ese ID.')); // CHALK
      } else {
        console.log(chalk.green('Solicitud aceptada:')); // CHALK
        console.log(s);
      }
    }
  )
  .command(
    'rechazar',
    'Rechazar una solicitud por id',
    (y) => y.option('id', { type: 'string', demandOption: true, describe: 'ID de la solicitud' }),
    (argv) => {
      const s = cambiarEstado(argv.id, 'rechazada');
      if (!s) {
        console.log(chalk.red('No se encontró la solicitud con ese ID.')); // CHALK
      } else {
        console.log(chalk.red('Solicitud rechazada:')); // CHALK
        console.log(s);
      }
    }
  )
  .demandCommand(1, 'Debes indicar un comando. Usa --help para ver opciones.')
  .help()
  .strict() // evita comandos u opciones desconocidos
  .parse();
