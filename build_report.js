// Runs n8n_report_en.js outside n8n by simulating $input,
// with meta_ds_fake.csv as input. Usage: node build_report.js
const fs = require('fs');
const path = require('path');
const aqui = f => path.join(__dirname, f);

function leerCSV(texto) {
  const filas = []; let fila = [], celda = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c !== '"') celda += c;
      else if (texto[i + 1] === '"') { celda += '"'; i++; }
      else comillas = false;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(celda); celda = ''; }
    else if (c === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = ''; }
    else if (c !== '\r') celda += c;
  }
  const [enc, ...resto] = filas;
  return resto.map(r => ({ json: Object.fromEntries(enc.map((h, i) => [h, r[i]])) }));
}

const items = leerCSV(fs.readFileSync(aqui('meta_ds_fake.csv'), 'utf8'));
const codigo = fs.readFileSync(aqui('n8n_report_en.js'), 'utf8');
const [{ json: { html } }] = new Function('$input', codigo)({ all: () => items });

// Only two things are added to the HTML: the fictional-data notice and a redraw once
// the web font loads (Chart.js measures the axes earlier and would clip the labels).
const aviso = '<p style="margin:0;padding:8px 20px;text-align:center;font-size:13px;background:var(--c-inversion);color:#fff">Demo with fictional data: programs, campaigns and figures are invented.</p>';
const redibujar = `<script>document.fonts.load('12px "Public Sans"').then(() => document.querySelector('[data-rango="0"]').click()).catch(() => {});</script>`;
fs.writeFileSync(aqui('report.html'), html
  .replace('<body>', () => '<body>\n' + aviso)
  .replace(/<\/body>\s*<\/html>\s*$/, () => redibujar + '\n</body>\n</html>'));

if (html.includes('These columns were not found')) throw new Error('Columns missing from the CSV');
console.log(`${items.length} rows; rows as JSON: ${JSON.stringify(items.map(i => i.json)).length} bytes; report.html: ${html.length} bytes`);
