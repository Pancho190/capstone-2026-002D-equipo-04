import assert from 'node:assert/strict';
import { parseCedula } from '../src/utils.js';

// QR real de la cédula (portal.sidiv.registrocivil.cl): trae RUN, serie y fechas, no nombres.
const qr = 'https://portal.sidiv.registrocivil.cl/docstatus?RUN=1916473-K&type=CEDULA&serial=516339654&mrz=516339654460121882312189';
assert.deepEqual(parseCedula(qr), {
  rut: '1916473-K',
  nombres: '',
  apellido: '',
  fecha: '1960-12-18'
});

// PDF417 real de la cédula antigua: campos de ancho fijo (RUN, trámite, apellidos, país...).
const pdf417 = (
  '71334937 ' +
  '321640182 ' +
  'ALARCON'.padEnd(30, '.') +
  'CHL230602010637148611.' +
  'EABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi'
).padEnd(500, '.');
assert.deepEqual(parseCedula(pdf417), {
  rut: '71334937',
  nombres: '',
  apellido: 'ALARCON',
  fecha: ''
});

// Formato de prueba anterior (clave=valor).
assert.deepEqual(
  parseCedula('RUN=12345678-9&type=CEDULA&serial=123456789&mrz=1234567890123456&name=JUAN%20PEREZ%20GONZALEZ'),
  { rut: '12345678-9', nombres: 'JUAN PEREZ', apellido: 'GONZALEZ', fecha: '' }
);

// Un QR cualquiera no debe llenar nada.
assert.deepEqual(parseCedula('https://ejemplo.cl/promo?x=1'), {
  rut: '', nombres: '', apellido: '', fecha: ''
});

console.log('parseCedula OK');
