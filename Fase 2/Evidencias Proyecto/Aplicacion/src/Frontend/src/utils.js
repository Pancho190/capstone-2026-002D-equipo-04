export function parseCedula(text) {
  // Extraer parámetros del texto crudo (sin decodificación UTF-8 de URLSearchParams)
  const getParam = (key) => {
    const m = text.match(new RegExp(key + '=([^&\\s]+)'));
    return m ? m[1] : '';
  };

  let run = getParam('RUN');
  const rawName = getParam('name');
  let mrz = getParam('mrz');
  let apellido = '';

  // PDF417 de la cédula antigua: campos de ancho fijo, sin "clave=valor".
  // RUN [0,9), nº de trámite [9,19), apellidos [19,49) rellenados con puntos.
  if (!run && (text.length >= 419 || text.includes('EABCDEFGHIJKLMNOPQRSTUVWXYZ'))) {
    run = text.slice(0, 9).replace(/^0+/, '').replace(/\s+/g, '');
    apellido = text.slice(19, 49).replace(/[.\uFFFD]/g, '').replace(/\s+/g, ' ').trim();
    mrz = '';
  }

  // Decodificar Latin-1 (el PDF417 de la cédula chilena usa ISO-8859-1)
  const name = rawName
    .replace(/%([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\s+/g, ' ')
    .trim();

  const parts = name.split(' ');
  const nombres = parts.slice(0, 2).join(' ').trim();
  if (!apellido) apellido = parts.slice(2).join(' ').trim();

  let fecha = '';
  if (mrz.length >= 16) {
    // mrz = serial(9) + dígito + YYMMDD nacimiento + ...
    const yy = Number(mrz.slice(10, 12));
    const mm = mrz.slice(12, 14);
    const dd = mrz.slice(14, 16);
    if (yy >= 0 && Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      const century = yy > (new Date().getFullYear() % 100) ? 1900 : 2000;
      fecha = `${century + yy}-${mm}-${dd}`;
    }
  }

  return { rut: run, nombres, apellido, fecha };
}

export function formatRut(value) {
  const cleaned = value.replace(/[^0-9kK]/g, '').toUpperCase();
  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return cleaned;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${dv}`;
}
export function formatFecha(value) {
  const cleaned = value.replace(/\D/g, '');
  if (cleaned.length === 0) return '';
  if (cleaned.length <= 2) return cleaned;
  if (cleaned.length <= 4) return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
  return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 4)}-${cleaned.slice(4, 8)}`;
}
// Convertir fecha UTC a hora local de Chile para mostrar
export function formatDateCL(dateString, includeTime = false) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  const options = {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  };
  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return date.toLocaleString('es-CL', options);
}

export function toISODate(input) {
  if (!input) return null;
  const m = input.trim().match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2}|\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    let yyyy = m[3];
    if (yyyy.length === 2) yyyy = '20' + yyyy;
    return `${yyyy}-${mm}-${dd}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  return null;
}
