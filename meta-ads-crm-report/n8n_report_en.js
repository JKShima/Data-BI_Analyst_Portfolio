// =====================================================================
//  n8n · "Code" node  (Mode: Run Once for All Items · Language: JavaScript)
//  Input  : rows from the "Meta DS" sheet (Google Sheets node)
//  Output : [{ json: { html } }]  → pass it to "Respond to Webhook"
// =====================================================================

// ---------- 1. CONFIGURATION ----------
const CONFIG = {
  titulo: 'Meta Ads performance report',
  moneda: 'USD',
  locale: 'en-US',
  zonaHoraria: 'America/Lima',
  // Exact sheet headers (row 1). Change them here if you rename a column.
  col: {
    // Dimensions
    area: 'Area',                       // A
    programa: 'Program',               // B
    fecha: 'Date',                      // E
    campana: 'Campaign name',           // F
    ad: 'Ad name',                      // J
    objetivo: 'Objective',               // AI
    tipo: 'Type',                       // AJ
    formato: 'Format',                 // AK
    ticket: 'Ticket',                   // AG
    // Ad metrics (Dataslayer)
    impresiones: 'Impressions',         // L
    clics: 'Clicks',                    // N
    lpv: 'Landing page views',          // P
    leadsMeta: 'On Facebook Leads',     // S
    leadsWeb: 'Website leads',          // U
    contactos: 'Contacts',              // V
    coste: 'Total Cost',                // W
    leads: 'Total Leads',                // Y
    // CRM
    crmLead: 'Lead',                    // Z
    crmPrimerContacto: 'First Contact', // AA
    crmInteres: 'Validated Interest',     // AB
    crmInscrito: 'Enrolled',            // AC
    crmNoInteresado: 'Not Interested',   // AD
    crmNoCumple: 'Profile Mismatch',    // AE
    crmNoContesta: 'No Answer',       // AF
  },
};

// ---------- 2. UTILITIES ----------
const DIM = ['area', 'programa', 'campana', 'ad', 'objetivo', 'tipo', 'formato', 'ticket'];
const MET = ['impresiones', 'clics', 'lpv', 'leadsMeta', 'leadsWeb', 'contactos', 'coste', 'leads',
  'crmLead', 'crmPrimerContacto', 'crmInteres', 'crmInscrito', 'crmNoInteresado', 'crmNoCumple', 'crmNoContesta'];
const SIN = {
  area: '(No area)', programa: '(No program)', campana: '(No campaign)', ad: '(No ad)',
  objetivo: '(No objective)', tipo: '(No type)', formato: '(No format)', ticket: '(No ticket)',
};

const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

const num = v => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v).replace(/[^\d,.\-]/g, '');
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if ((s.match(/,/g) || []).length > 1) {
    s = s.replace(/,/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};

// Accepts Sheets serials, ISO (2026-09-10 / 2026-09-10T00:00) and d/m/yyyy
const toDate = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' && v > 20000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
};

const limpiar = (v, k) => {
  const s = v === null || v === undefined ? '' : String(v).trim();
  return (!s || /^(null|#n\/a|#ref!|#value!|#error!|undefined)$/i.test(s)) ? SIN[k] : s;
};

// ---------- 3. READ ROWS ----------
const items = $input.all();
const headers = [...new Set(items.slice(0, 50).flatMap(i => Object.keys(i.json)))];
const C = {};
const faltan = [];
for (const [k, nombre] of Object.entries(CONFIG.col)) {
  C[k] = headers.find(h => h === nombre) || headers.find(h => norm(h) === norm(nombre)) || null;
  if (!C[k]) faltan.push(nombre);
}

const parsed = [];
for (const it of items) {
  const r = it.json;
  const f = C.fecha ? toDate(r[C.fecha]) : null;
  if (!f) continue;
  const m = MET.map(k => (C[k] ? num(r[C[k]]) : 0));
  if (m.every(v => v === 0)) continue;
  parsed.push({ f, d: DIM.map(k => limpiar(C[k] ? r[C[k]] : null, k)), m });
}

// ---------- 4. COMPACT ENCODING (dictionaries + numeric rows) ----------
const fechas = [...new Set(parsed.map(p => p.f))].sort();
const fIdx = new Map(fechas.map((f, i) => [f, i]));
const dims = {}, dIdx = {};
DIM.forEach(k => { dims[k] = []; dIdx[k] = new Map(); });
const codigo = (k, v) => {
  let i = dIdx[k].get(v);
  if (i === undefined) { i = dims[k].length; dims[k].push(v); dIdx[k].set(v, i); }
  return i;
};
const campProg = [], adCamp = [], campObj = [];
const filas = parsed.map(p => {
  const di = DIM.map((k, j) => codigo(k, p.d[j]));
  if (campProg[di[2]] === undefined) campProg[di[2]] = di[1];
  if (campObj[di[2]] === undefined) campObj[di[2]] = di[4];
  if (adCamp[di[3]] === undefined) adCamp[di[3]] = di[2];
  return [fIdx.get(p.f), ...di, ...p.m.map(v => Math.round(v * 100) / 100)];
});

const SIM = new Intl.NumberFormat(CONFIG.locale, { style: 'currency', currency: CONFIG.moneda })
  .formatToParts(0).find(p => p.type === 'currency').value;

const DATA = {
  cfg: {
    titulo: CONFIG.titulo, moneda: CONFIG.moneda, simbolo: SIM, locale: CONFIG.locale,
    generado: new Date().toLocaleString(CONFIG.locale, { timeZone: CONFIG.zonaHoraria, dateStyle: 'long', timeStyle: 'short' }),
  },
  hasCRM: ['crmInteres', 'crmInscrito'].every(k => C[k]),
  faltan,
  fechas, dims, campProg, adCamp, campObj, filas,
};

// =====================================================================
// ---------- 5. BROWSER APP ----------
// This function does NOT run in n8n: it is turned into text and runs in the browser.
// =====================================================================
function app(D) {
  const DIM = ['area', 'programa', 'campana', 'ad', 'objetivo', 'tipo', 'formato', 'ticket'];
  const MET = ['impresiones', 'clics', 'lpv', 'leadsMeta', 'leadsWeb', 'contactos', 'coste', 'leads',
    'crmLead', 'crmPrimerContacto', 'crmInteres', 'crmInscrito', 'crmNoInteresado', 'crmNoCumple', 'crmNoContesta'];
  const OD = 1, OM = 1 + DIM.length;
  const FILTROS = ['area', 'programa', 'objetivo', 'tipo', 'formato', 'ticket'];
  const L = D.cfg.locale;
  const SIM = D.cfg.simbolo;

  const fMon = new Intl.NumberFormat(L, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fMon0 = new Intl.NumberFormat(L, { maximumFractionDigits: 0 });
  const fNum = new Intl.NumberFormat(L, { maximumFractionDigits: 0 });
  const fMonTip = new Intl.NumberFormat(L, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fNumTip = new Intl.NumberFormat(L, { maximumFractionDigits: 2 });
  const fPct = new Intl.NumberFormat(L, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmt = (v, t) => (v === null || v === undefined || !isFinite(v)) ? '—'
    : t === 'mon' ? fMon.format(v) : t === 'mon0' ? fMon0.format(v) : t === 'pct' ? fPct.format(v) : fNum.format(v);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = s => document.querySelector(s);
  const corto = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const fecha = (iso, conAnio) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(L, { day: 'numeric', month: 'short', year: conAnio ? 'numeric' : undefined, timeZone: 'UTC' });
  };

  // ---------- State ----------
  const st = { area: -1, programa: -1, objetivo: -1, tipo: -1, formato: -1, ticket: -1, desde: 0, hasta: D.fechas.length - 1, detalle: false };
  const tablas = {
    programa: { sort: 'coste', dir: -1, q: '', limite: Infinity },
    campana: { sort: 'coste', dir: -1, q: '', limite: 50 },
    ad: { sort: 'coste', dir: -1, q: '', limite: 50 },
  };

  // ---------- Calculations ----------
  const pasa = (r, ignorar) => {
    if (r[0] < st.desde || r[0] > st.hasta) return false;
    for (const k of FILTROS) {
      if (k !== ignorar && st[k] >= 0 && r[OD + DIM.indexOf(k)] !== st[k]) return false;
    }
    return true;
  };
  const sumar = (rows, keyFn) => {
    const m = new Map();
    for (const r of rows) {
      const k = keyFn ? keyFn(r) : 0;
      let a = m.get(k);
      if (!a) { a = new Array(MET.length).fill(0); m.set(k, a); }
      for (let j = 0; j < MET.length; j++) a[j] += r[OM + j];
    }
    return m;
  };
  const kpi = a => {
    const o = {};
    MET.forEach((k, j) => { o[k] = a ? a[j] : 0; });
    const div = (x, y) => (y ? x / y : null);
    o.ctr = div(o.clics, o.impresiones);
    o.cpc = div(o.coste, o.clics);
    o.cpm = o.impresiones ? o.coste / o.impresiones * 1000 : null;
    o.cplpv = div(o.coste, o.lpv);
    o.cpl = div(o.coste, o.leads);
    // CRM leads = Z + AA + AB + AC + AD + AE. "No answer" (AF) is already inside "Not interested", so it is not added.
    o.leadsCRM = o.crmLead + o.crmPrimerContacto + o.crmInteres + o.crmInscrito + o.crmNoInteresado + o.crmNoCumple;
    o.pctCRM = div(o.leadsCRM, o.leads);
    o.brechaCRM = o.leads - o.leadsCRM;
    o.cplCRM = div(o.coste, o.leadsCRM);
    o.calificados = o.crmInteres + o.crmInscrito;
    o.pctCalif = div(o.calificados, o.leads);
    o.cpcalif = div(o.coste, o.calificados);
    o.cpi = div(o.coste, o.crmInscrito);
    return o;
  };

  // ---------- Table columns ----------
  const COLS = [
    { k: 'coste', l: 'Spend', t: 'mon' },
    { k: 'impresiones', l: 'Impressions', t: 'num' },
    { k: 'cpm', l: 'CPM', t: 'mon' },
    { k: 'clics', l: 'Clicks', t: 'num' },
    { k: 'ctr', l: 'CTR', t: 'pct' },
    { k: 'cpc', l: 'CPC', t: 'mon' },
    { k: 'lpv', l: 'LP views', t: 'num' },
    { k: 'cplpv', l: 'Cost/view', t: 'mon' },
    { k: 'leads', l: 'Ad leads', t: 'num' },
    { k: 'cpl', l: 'CPL', t: 'mon' },
    { k: 'leadsCRM', l: 'CRM leads', t: 'num', crm: 1 },
    { k: 'pctCRM', l: '% in CRM', t: 'pct', crm: 1 },
    { k: 'brechaCRM', l: 'Missing from CRM', t: 'num', crm: 1 },
    { k: 'crmInteres', l: 'Validated interest', t: 'num', crm: 1 },
    { k: 'crmInscrito', l: 'Enrolled', t: 'num', crm: 1 },
    { k: 'pctCalif', l: '% qualified', t: 'pct', crm: 1 },
    { k: 'cpi', l: 'Cost/enrollment', t: 'mon', crm: 1 },
  ];
  const COLS_DETALLE = [
    { k: 'crmLead', l: 'Not yet contacted', t: 'num', crm: 1 },
    { k: 'crmPrimerContacto', l: 'First contact', t: 'num', crm: 1 },
    { k: 'crmNoInteresado', l: 'Not interested', t: 'num', crm: 1 },
    { k: 'crmNoCumple', l: 'Profile mismatch', t: 'num', crm: 1 },
    { k: 'crmNoContesta', l: 'No answer (incl. in Not interested)', t: 'num', crm: 1 },
  ];
  const columnas = () => [...COLS, ...(st.detalle ? COLS_DETALLE : [])].filter(c => !c.crm || D.hasCRM);

  // ---------- Filters ----------
  function pintarFiltros() {
    for (const k of FILTROS) {
      const sel = $('#f-' + k);
      const j = OD + DIM.indexOf(k);
      const presentes = new Set();
      for (const r of D.filas) if (pasa(r, k)) presentes.add(r[j]);
      if (st[k] >= 0 && !presentes.has(st[k])) st[k] = -1;
      const ops = [...presentes].map(i => [i, D.dims[k][i]]).sort((a, b) => a[1].localeCompare(b[1], L));
      sel.innerHTML = '<option value="-1">All</option>' +
        ops.map(([i, n]) => `<option value="${i}"${i === st[k] ? ' selected' : ''}>${esc(n)}</option>`).join('');
    }
    $('#f-desde').value = D.fechas[st.desde];
    $('#f-hasta').value = D.fechas[st.hasta];
    const activos = FILTROS.some(k => st[k] >= 0) || st.desde > 0 || st.hasta < D.fechas.length - 1;
    $('#f-limpiar').hidden = !activos;
  }
  function fechaAIndice(v, desde) {
    if (!v) return desde ? 0 : D.fechas.length - 1;
    if (desde) { const i = D.fechas.findIndex(f => f >= v); return i < 0 ? D.fechas.length - 1 : i; }
    for (let i = D.fechas.length - 1; i >= 0; i--) if (D.fechas[i] <= v) return i;
    return 0;
  }

  // ---------- Summary ----------
  function pintarResumen(T) {
    const grandes = [
      { k: 'coste', l: 'Spend', t: 'mon' },
      { k: 'leads', l: 'Ad leads', t: 'num' },
      { k: 'cpl', l: 'Cost per lead', t: 'mon' },
    ];
    if (D.hasCRM) grandes.splice(2, 0, { k: 'leadsCRM', l: 'CRM leads', t: 'num' });
    const resto = [
      { k: 'impresiones', l: 'Impressions', t: 'num' },
      { k: 'clics', l: 'Clicks', t: 'num' },
      { k: 'ctr', l: 'CTR', t: 'pct' },
      { k: 'cpc', l: 'CPC', t: 'mon' },
      { k: 'lpv', l: 'Landing page views', t: 'num' },
      { k: 'cplpv', l: 'Cost per view', t: 'mon' },
      { k: 'pctCRM', l: '% of leads that reached the CRM', t: 'pct', crm: 1, nota: 'CRM leads / Ad leads' },
      { k: 'brechaCRM', l: 'Leads missing from the CRM', t: 'num', crm: 1, nota: 'Ad leads − CRM leads' },
      { k: 'cplCRM', l: 'Cost per CRM lead', t: 'mon', crm: 1 },
      { k: 'calificados', l: 'Qualified leads', t: 'num', crm: 1, nota: 'Validated interest + Enrolled' },
      { k: 'pctCalif', l: '% qualified', t: 'pct', crm: 1 },
      { k: 'crmInscrito', l: 'Enrolled', t: 'num', crm: 1 },
      { k: 'cpi', l: 'Cost per enrollment', t: 'mon', crm: 1 },
    ].filter(c => !c.crm || D.hasCRM);
    $('#kpi-grandes').innerHTML = grandes.map(c => `<div><dt>${c.l}</dt><dd>${fmt(T[c.k], c.t)}</dd></div>`).join('');
    $('#kpi-resto').innerHTML = resto.map(c =>
      `<div${c.nota ? ` title="${esc(c.nota)}"` : ''}><dt>${c.l}</dt><dd>${fmt(T[c.k], c.t)}</dd></div>`).join('');
    const sel = FILTROS.filter(k => st[k] >= 0).map(k => D.dims[k][st[k]]);
    $('#contexto').textContent = (sel.length ? sel.join(' / ') : 'All programs') +
      ', ' + fecha(D.fechas[st.desde], true) + ' to ' + fecha(D.fechas[st.hasta], true);
  }

  // ---------- Tables ----------
  function pintarTabla(id, rows) {
    const t = tablas[id];
    const j = OD + DIM.indexOf(id);
    const cont = $('#t-' + id);
    let items = [...sumar(rows, r => r[j])].map(([i, a]) => ({ i, nombre: D.dims[id][i], k: kpi(a) }));
    const totalGrupos = items.length;
    if (t.q) { const q = t.q.toLowerCase(); items = items.filter(x => x.nombre.toLowerCase().includes(q)); }
    items.sort((a, b) => {
      if (t.sort === 'nombre') return t.dir * a.nombre.localeCompare(b.nombre, L);
      const x = a.k[t.sort], y = b.k[t.sort];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return t.dir * (x - y);
    });
    const cols = columnas();
    const T = kpi(sumar(rows).get(0));
    const max = Math.max(1, ...items.map(x => x.k.coste));
    const sub = x => id === 'campana' ? D.dims.programa[D.campProg[x.i]]
      : id === 'ad' ? D.dims.campana[D.adCamp[x.i]] : '';
    const visibles = items.slice(0, t.limite);
    const flecha = k => t.sort === k ? (t.dir > 0 ? ' ▲' : ' ▼') : '';
    const aria = k => t.sort === k ? ` aria-sort="${t.dir > 0 ? 'ascending' : 'descending'}"` : '';
    const primera = id === 'programa' ? 'Program' : id === 'campana' ? 'Campaign' : 'Ad';

    cont.innerHTML = `
      <table>
        <thead><tr>
          <th scope="col" class="nom" data-sort="nombre"${aria('nombre')}>${primera}${flecha('nombre')}</th>
          ${cols.map(c => `<th scope="col" data-sort="${c.k}"${aria(c.k)}${c.crm ? ' class="crm"' : ''}>${c.l}${flecha(c.k)}</th>`).join('')}
        </tr></thead>
        <tbody>${visibles.map(x => `
          <tr>
            <td class="nom">
              <i class="barra" style="width:${(x.k.coste / max * 100).toFixed(1)}%"></i>
              ${id === 'programa' && x.nombre.charAt(0) !== '('
                ? `<button class="enlace" data-programa="${x.i}" title="Filter by this program">${esc(x.nombre)}</button>`
                : `<span class="n" title="${esc(x.nombre)}">${esc(id === 'programa' ? x.nombre : corto(x.nombre, 70))}</span>`}
              ${sub(x) ? `<span class="sub" title="${esc(sub(x))}">${esc(corto(sub(x), 60))}</span>` : ''}
            </td>
            ${cols.map(c => `<td${c.crm ? ' class="crm"' : ''}>${fmt(x.k[c.k], c.t)}</td>`).join('')}
          </tr>`).join('') || `<tr><td class="nom" colspan="${cols.length + 1}">No results for this search.</td></tr>`}
        </tbody>
        <tfoot><tr>
          <th scope="row" class="nom">Total</th>
          ${cols.map(c => `<td${c.crm ? ' class="crm"' : ''}>${fmt(T[c.k], c.t)}</td>`).join('')}
        </tr></tfoot>
      </table>`;
    const pie = $('#p-' + id);
    if (pie) {
      pie.innerHTML = items.length > visibles.length
        ? `Showing ${visibles.length} of ${items.length}. <button class="enlace" data-mas="${id}">Show all</button>`
        : `${items.length} of ${totalGrupos}`;
    }
  }

  // ---------- Charts ----------
  const css = getComputedStyle(document.documentElement);
  const v = n => css.getPropertyValue(n).trim();
  const COL = {
    inversion: v('--c-inversion'), leads: v('--c-leads'), calif: v('--c-calif'), inscrito: v('--c-inscrito'),
    descarte: v('--c-descarte'), neutro: v('--c-neutro'), texto: v('--gris'), rejilla: v('--linea'),
  };
  const PALETA = [COL.inversion, COL.leads, COL.calif, COL.inscrito, COL.descarte, '#7A5BA8', COL.neutro];
  const graficos = {};
  if (window.Chart) {
    Chart.defaults.font.family = '"Public Sans", system-ui, sans-serif';
    Chart.defaults.font.size = 12;
    Chart.defaults.color = COL.texto;
    Chart.defaults.borderColor = COL.rejilla;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.maintainAspectRatio = false;
  }
  function dibujar(id, config, vacio) {
    const caja = document.getElementById('g-' + id);
    if (!caja) return;
    if (graficos[id]) { graficos[id].destroy(); delete graficos[id]; }
    const aviso = caja.querySelector('.vacio');
    if (vacio || !window.Chart) {
      caja.querySelector('canvas').hidden = true;
      aviso.hidden = false;
      aviso.textContent = !window.Chart ? 'The chart library could not be loaded.' : vacio;
      return;
    }
    caja.querySelector('canvas').hidden = false;
    aviso.hidden = true;
    config.options = config.options || {};
    config.options.events = ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove'];
    config.options.interaction = Object.assign({ mode: 'nearest', intersect: false }, config.options.interaction || {});
    config.options.plugins = Object.assign({}, config.options.plugins || {});
    config.options.plugins.tooltip = Object.assign({
      enabled: true,
      displayColors: true,
      backgroundColor: 'rgba(21, 34, 56, .95)',
      padding: 10,
      cornerRadius: 6
    }, config.options.plugins.tooltip || {});
    graficos[id] = new Chart(caja.querySelector('canvas'), config);
  }
  const ejeMon = { ticks: { callback: x => fMon0.format(x) } };
  const ejeNum = { ticks: { callback: x => fNum.format(x) } };
  const tipMon = ctx => ` ${ctx.dataset.label}: ${ctx.dataset.yAxisID === 'y' || ctx.dataset.mon ? fMonTip.format(ctx.parsed.y ?? ctx.parsed.x) : fNumTip.format(ctx.parsed.y ?? ctx.parsed.x)}`;

  function pintarGraficos(rows, T) {
    // 1. Daily trend
    const porDia = sumar(rows, r => r[0]);
    const idx = [];
    for (let i = st.desde; i <= st.hasta; i++) idx.push(i);
    const serie = k => idx.map(i => { const a = porDia.get(i); return a ? Math.round(a[MET.indexOf(k)] * 100) / 100 : 0; });
    const dsTend = [
      { type: 'bar', label: 'Spend', data: serie('coste'), backgroundColor: COL.inversion, yAxisID: 'y', order: 3, borderRadius: 2 },
      { type: 'line', label: 'Ad leads', data: serie('leads'), borderColor: COL.leads, backgroundColor: COL.leads, yAxisID: 'y1', tension: .3, pointRadius: 0, borderWidth: 2, order: 1 },
    ];
    if (D.hasCRM) {
      const iv = serie('crmInteres'), ins = serie('crmInscrito');
      const crmKeys = ['crmLead', 'crmPrimerContacto', 'crmInteres', 'crmInscrito', 'crmNoInteresado', 'crmNoCumple'].map(serie);
      dsTend.push({ type: 'line', label: 'CRM leads', data: idx.map((_, i) => crmKeys.reduce((s, a) => s + a[i], 0)), borderColor: COL.inscrito, backgroundColor: COL.inscrito, borderDash: [5, 4], yAxisID: 'y1', tension: .3, pointRadius: 0, borderWidth: 2, order: 1 });
      dsTend.push({ type: 'line', label: 'Qualified', data: iv.map((x, i) => x + ins[i]), borderColor: COL.calif, backgroundColor: COL.calif, yAxisID: 'y1', tension: .3, pointRadius: 0, borderWidth: 2, order: 2 });
    }
    dibujar('tendencia', {
      data: { labels: idx.map(i => fecha(D.fechas[i])), datasets: dsTend },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { tooltip: { callbacks: { label: tipMon } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } },
          y: { ...ejeMon, beginAtZero: true, title: { display: true, text: 'Spend' } },
          y1: { ...ejeNum, beginAtZero: true, position: 'right', grid: { display: false }, title: { display: true, text: 'Leads' } },
        },
      },
    }, rows.length ? null : 'No data for the selected filters.');

    // 2. Lead status in the CRM
    if (D.hasCRM) {
      // "No answer" is not shown separately: it is already included in "Not interested".
      const estados = [
        ['leads', 'Ad leads', COL.inversion],
        ['leadsCRM', 'CRM leads', COL.leads],
        ['crmLead', 'Not yet contacted', COL.neutro],
        ['crmPrimerContacto', 'First contact', COL.leads],
        ['crmInteres', 'Validated interest', COL.calif],
        ['crmInscrito', 'Enrolled', COL.inscrito],
        ['crmNoInteresado', 'Not interested (incl. no answer)', COL.descarte],
        ['crmNoCumple', 'Profile mismatch', COL.descarte],
      ];
      dibujar('crm', {
        type: 'bar',
        data: {
          labels: estados.map(e => e[1]),
          datasets: [{ label: 'Leads', data: estados.map(e => T[e[0]]), backgroundColor: estados.map(e => e[2]), borderRadius: 3 }],
        },
        options: {
          indexAxis: 'y',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: c => {
                  const k = estados[c.dataIndex][0], n = c.parsed.x;
                  if (k === 'leads') return ` ${fNumTip.format(n)} ad leads`;
                  if (k === 'leadsCRM') return ` ${fNumTip.format(n)} leads (${fPct.format(T.leads ? n / T.leads : 0)} of ad leads)`;
                  return ` ${fNumTip.format(n)} leads (${fPct.format(T.leadsCRM ? n / T.leadsCRM : 0)} of CRM leads)`;
                },
              },
            },
          },
          scales: { x: { ...ejeNum, beginAtZero: true }, y: { grid: { display: false } } },
        },
      }, T.leadsCRM ? null : 'The CRM has no statuses recorded for these leads yet.');

      // 2b. Ad leads vs CRM leads by program (or by campaign if a program is selected)
      const porCamp = st.programa >= 0;
      const dimC = porCamp ? 'campana' : 'programa';
      const jCmp = OD + DIM.indexOf(dimC);
      const cmp = [...sumar(rows, r => r[jCmp])].map(([i, a]) => ({ n: D.dims[dimC][i], k: kpi(a) }))
        .filter(x => x.k.leads > 0 || x.k.leadsCRM > 0).sort((a, b) => b.k.leads - a.k.leads).slice(0, 15);
      $('#h-pautacrm').textContent = porCamp ? 'Ad leads vs CRM leads by campaign' : 'Ad leads vs CRM leads by program';
      dibujar('pautacrm', {
        type: 'bar',
        data: {
          labels: cmp.map(x => corto(x.n, 40)),
          datasets: [
            { label: 'Ad leads', data: cmp.map(x => x.k.leads), backgroundColor: COL.inversion, borderRadius: 3 },
            { label: 'CRM leads', data: cmp.map(x => x.k.leadsCRM), backgroundColor: COL.leads, borderRadius: 3 },
          ],
        },
        options: {
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom' },
            tooltip: {
              callbacks: {
                title: c => cmp[c[0].dataIndex].n,
                label: c => ` ${c.dataset.label}: ${fNumTip.format(c.parsed.y)}`,
                footer: c => { const k = cmp[c[0].dataIndex].k; return `Reached the CRM: ${fmt(k.pctCRM, 'pct')} · Missing: ${fNum.format(k.brechaCRM)}`; },
              },
            },
          },
          scales: { x: { grid: { display: false }, ticks: { maxRotation: 45, font: { size: 11 } } }, y: { ...ejeNum, beginAtZero: true } },
        },
      }, cmp.length ? null : 'No leads in this period.');
    }

    // 3. Spend by objective
    const porObj = [...sumar(rows, r => r[OD + DIM.indexOf('objetivo')])]
      .map(([i, a]) => ({ n: D.dims.objetivo[i], k: kpi(a) })).filter(x => x.k.coste > 0).sort((a, b) => b.k.coste - a.k.coste);
    dibujar('objetivo', {
      type: 'doughnut',
      data: { labels: porObj.map(x => x.n), datasets: [{ data: porObj.map(x => +x.k.coste.toFixed(2)), backgroundColor: PALETA, borderColor: v('--hoja'), borderWidth: 2 }] },
      options: {
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: c => ` ${SIM} ${fMonTip.format(c.parsed)} (${fPct.format(c.parsed / (T.coste || 1))})` } },
        },
      },
    }, porObj.length ? null : 'No spend in this period.');

    // 4. CPL by program (or by campaign if a program is selected)
    const porCampana = st.programa >= 0;
    const jCpl = OD + DIM.indexOf(porCampana ? 'campana' : 'programa');
    const dimCpl = porCampana ? 'campana' : 'programa';
    const cpl = [...sumar(rows, r => r[jCpl])].map(([i, a]) => ({ n: D.dims[dimCpl][i], k: kpi(a) }))
      .filter(x => x.k.leads > 0).sort((a, b) => a.k.cpl - b.k.cpl).slice(0, 15);
    $('#h-cpl').textContent = porCampana ? 'Cost per lead by campaign' : 'Cost per lead by program';
    dibujar('cpl', {
      type: 'bar',
      data: {
        labels: cpl.map(x => corto(x.n, porCampana ? 34 : 40)),
        datasets: [{ label: 'CPL', data: cpl.map(x => +x.k.cpl.toFixed(2)), backgroundColor: cpl.map(x => (T.cpl && x.k.cpl > T.cpl) ? COL.descarte : COL.leads), borderRadius: 3 }],
      },
      options: {
        indexAxis: 'y',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { title: c => cpl[c[0].dataIndex].n, label: c => ` CPL ${SIM} ${fMonTip.format(c.parsed.x)}, ${fNumTip.format(cpl[c.dataIndex].k.leads)} leads` } },
        },
        scales: { x: { ...ejeMon, beginAtZero: true }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } },
      },
    }, cpl.length ? null : 'No group generated leads in this period.');

    // 5. Campaign matrix: spend vs leads
    const jC = OD + DIM.indexOf('campana');
    const camps = [...sumar(rows, r => r[jC])].map(([i, a]) => ({ i, n: D.dims.campana[i], k: kpi(a) })).filter(x => x.k.coste > 0);
    const objetivos = [...new Set(camps.map(c => D.campObj[c.i]))];
    dibujar('matriz', {
      type: 'scatter',
      data: {
        datasets: objetivos.map((o, oi) => {
          const lista = camps.filter(c => D.campObj[c.i] === o);
          return {
            label: D.dims.objetivo[o],
            data: lista.map(c => ({ x: +c.k.coste.toFixed(2), y: c.k.leads, n: c.n, cpl: c.k.cpl })),
            backgroundColor: PALETA[oi % PALETA.length], pointRadius: 5, pointHoverRadius: 7,
          };
        }),
      },
      options: {
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { title: c => corto(c[0].raw.n, 60), label: c => ` ${SIM} ${fMonTip.format(c.raw.x)}, ${fNumTip.format(c.raw.y)} leads, CPL ${SIM} ${fMonTip.format(c.raw.cpl)}` } },
        },
        scales: {
          x: { ...ejeMon, beginAtZero: true, title: { display: true, text: 'Spend' } },
          y: { ...ejeNum, beginAtZero: true, title: { display: true, text: 'Leads' } },
        },
      },
    }, camps.length ? null : 'No campaigns with spend.');

    // 6. Leads and CPL by format
    const jF = OD + DIM.indexOf('formato');
    const form = [...sumar(rows, r => r[jF])].map(([i, a]) => ({ n: D.dims.formato[i], k: kpi(a) })).filter(x => x.k.coste > 0).sort((a, b) => b.k.coste - a.k.coste);
    dibujar('formato', {
      data: {
        labels: form.map(x => x.n),
        datasets: [
          { type: 'bar', label: 'Spend', data: form.map(x => +x.k.coste.toFixed(2)), backgroundColor: COL.inversion, yAxisID: 'y', borderRadius: 3, order: 2 },
          { type: 'bar', label: 'Leads', data: form.map(x => x.k.leads), backgroundColor: COL.leads, yAxisID: 'y1', borderRadius: 3, order: 1 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { tooltip: { callbacks: { label: tipMon, footer: c => `CPL ${SIM} ${fMonTip.format(form[c[0].dataIndex].k.cpl)}` } } },
        scales: {
          x: { grid: { display: false } },
          y: { ...ejeMon, beginAtZero: true },
          y1: { ...ejeNum, beginAtZero: true, position: 'right', grid: { display: false } },
        },
      },
    }, form.length ? null : 'No spend in this period.');

    // 7. Spend and leads by area
    const jA = OD + DIM.indexOf('area');
    const areas = [...sumar(rows, r => r[jA])].map(([i, a]) => ({ n: D.dims.area[i], k: kpi(a) })).filter(x => x.k.coste > 0).sort((a, b) => b.k.coste - a.k.coste);
    dibujar('area', {
      data: {
        labels: areas.map(x => corto(x.n, 22)),
        datasets: [
          { type: 'bar', label: 'Spend', data: areas.map(x => +x.k.coste.toFixed(2)), backgroundColor: COL.inversion, yAxisID: 'y', borderRadius: 3, order: 2 },
          { type: 'line', label: 'Leads', data: areas.map(x => x.k.leads), borderColor: COL.leads, backgroundColor: COL.leads, yAxisID: 'y1', pointRadius: 4, showLine: false, order: 1 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { tooltip: { callbacks: { title: c => areas[c[0].dataIndex].n, label: tipMon, footer: c => `CPL ${SIM} ${fMonTip.format(areas[c[0].dataIndex].k.cpl)}` } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 45, minRotation: 0, font: { size: 11 } } },
          y: { ...ejeMon, beginAtZero: true },
          y1: { ...ejeNum, beginAtZero: true, position: 'right', grid: { display: false } },
        },
      },
    }, areas.length ? null : 'No spend in this period.');
  }

  // ---------- Main render ----------
  function render() {
    pintarFiltros();
    const rows = D.filas.filter(r => pasa(r));
    const T = kpi(sumar(rows).get(0));
    pintarResumen(T);
    pintarGraficos(rows, T);
    ['programa', 'campana', 'ad'].forEach(id => pintarTabla(id, rows));
  }

  // ---------- Events ----------
  FILTROS.forEach(k => $('#f-' + k).addEventListener('change', e => { st[k] = +e.target.value; render(); }));
  $('#f-desde').addEventListener('change', e => { st.desde = fechaAIndice(e.target.value, true); if (st.desde > st.hasta) st.hasta = st.desde; render(); });
  $('#f-hasta').addEventListener('change', e => { st.hasta = fechaAIndice(e.target.value, false); if (st.hasta < st.desde) st.desde = st.hasta; render(); });
  $('#f-limpiar').addEventListener('click', () => {
    FILTROS.forEach(k => { st[k] = -1; });
    st.desde = 0; st.hasta = D.fechas.length - 1;
    render();
  });
  document.querySelectorAll('[data-rango]').forEach(b => b.addEventListener('click', () => {
    const dias = +b.dataset.rango;
    st.hasta = D.fechas.length - 1;
    const limite = new Date(D.fechas[st.hasta] + 'T00:00:00Z');
    limite.setUTCDate(limite.getUTCDate() - dias + 1);
    st.desde = dias ? fechaAIndice(limite.toISOString().slice(0, 10), true) : 0;
    render();
  }));
  const det = $('#f-detalle');
  if (det) det.addEventListener('change', e => { st.detalle = e.target.checked; render(); });

  document.addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const id = th.closest('.tabla').dataset.tabla, t = tablas[id], k = th.dataset.sort;
      if (t.sort === k) t.dir *= -1; else { t.sort = k; t.dir = k === 'nombre' || /^(cp|cpl|cpc|cpm|cpi)/.test(k) ? 1 : -1; }
      render();
      return;
    }
    const p = e.target.closest('[data-programa]');
    if (p) { st.programa = +p.dataset.programa; render(); document.getElementById('resumen').scrollIntoView({ behavior: 'smooth' }); return; }
    const m = e.target.closest('[data-mas]');
    if (m) { tablas[m.dataset.mas].limite = Infinity; render(); }
  });
  document.querySelectorAll('input[data-buscar]').forEach(inp => inp.addEventListener('input', e => {
    const id = e.target.dataset.buscar;
    tablas[id].q = e.target.value.trim();
    pintarTabla(id, D.filas.filter(r => pasa(r)));
  }));

  if (!D.filas.length) {
    document.getElementById('contenido').innerHTML =
      '<p class="aviso">The sheet returned no rows with a date and metrics. Check that Dataslayer has refreshed the tab and that the Google Sheets node reads the right one.</p>';
    return;
  }
  render();
}

// ---------- 6. HTML ----------
const CSS = `
:root{
  --papel:#F3F5F8; --hoja:#FFFFFF; --tinta:#152238; --gris:#5A6880; --linea:#DFE4EC; --suave:#EEF2F7;
  --c-inversion:#24508F; --c-leads:#2B9C8E; --c-calif:#D9962B; --c-inscrito:#3C8A4A; --c-descarte:#C0564A; --c-neutro:#9AA6B6;
  --barra:rgba(36,80,143,.10);
}
@media (prefers-color-scheme: dark){
  :root{
    --papel:#0F151E; --hoja:#171F2B; --tinta:#E6ECF4; --gris:#98A5B9; --linea:#283243; --suave:#1E2735;
    --c-inversion:#5E8FD6; --c-leads:#3DB8A8; --c-calif:#E6AA48; --c-inscrito:#5CB06A; --c-descarte:#DE7468; --c-neutro:#6F7C8F;
    --barra:rgba(94,143,214,.16);
  }
}
*{box-sizing:border-box}
[hidden]{display:none!important}
html{scroll-padding-top:90px}
body{margin:0;background:var(--papel);color:var(--tinta);font:14px/1.5 "Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
.ancho{max-width:1320px;margin:0 auto;padding:0 20px}
header.cab{padding:32px 0 20px}
header.cab .ancho{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px 32px}
h1{font-size:clamp(26px,3.4vw,36px);line-height:1.1;font-weight:700;letter-spacing:-.02em;margin:0}
#contexto{margin:6px 0 0;color:var(--gris);font-size:15px}
.actualizado{color:var(--gris);font-size:12.5px;text-align:right}
.filtros{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--papel) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--linea)}
.filtros .ancho{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;padding-top:12px;padding-bottom:12px}
.filtros label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--gris);min-width:0}
.filtros select,.filtros input[type=date]{font:inherit;font-size:13.5px;color:var(--tinta);background:var(--hoja);border:1px solid var(--linea);border-radius:7px;padding:6px 8px;max-width:260px}
.filtros label.prog select{max-width:340px}
.rangos{display:flex;gap:4px}
button{font:inherit;cursor:pointer}
.chip{font-size:12.5px;border:1px solid var(--linea);background:var(--hoja);color:var(--tinta);border-radius:999px;padding:5px 10px}
.chip:hover{border-color:var(--c-inversion)}
#f-limpiar{border:0;background:none;color:var(--c-inversion);font-weight:600;padding:6px 4px;font-size:13px}
:focus-visible{outline:2px solid var(--c-inversion);outline-offset:2px}
main{padding:24px 0 64px}
#resumen{display:grid;grid-template-columns:minmax(0,1fr);background:var(--hoja);border:1px solid var(--linea);border-radius:12px;margin-bottom:22px;overflow:hidden}
#kpi-grandes{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin:0;background:var(--c-inversion);color:#fff}
#kpi-grandes div{min-width:0;container-type:inline-size;padding:20px 24px;border-right:1px solid rgba(255,255,255,.18)}
#kpi-grandes div:last-child{border-right:0}
#kpi-grandes dt{font-size:13px;opacity:.85}
#kpi-grandes dd{margin:6px 0 0;font-size:clamp(18px,11cqi,34px);font-weight:700;letter-spacing:-.02em;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#kpi-resto{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin:0;padding:16px 24px;gap:12px 18px;align-content:center}
#kpi-resto dt{font-size:12px;color:var(--gris)}
#kpi-resto dd{margin:1px 0 0;font-size:17px;font-weight:600}
#kpi-resto div[title] dt{text-decoration:underline dotted;text-underline-offset:3px;cursor:help}
.graficos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-bottom:22px}
.panel{background:var(--hoja);border:1px solid var(--linea);border-radius:12px;padding:18px 18px 14px;min-width:0}
.panel.ancho-total{grid-column:1/-1}
.panel h2{font-size:15px;font-weight:650;margin:0}
.panel .desc{margin:2px 0 12px;color:var(--gris);font-size:12.5px}
.lienzo{position:relative;height:280px}
.lienzo.alto{height:320px}
.vacio{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;color:var(--gris);font-size:13px;margin:0;padding:20px;pointer-events:none}
.tabla{margin-bottom:22px}
.tabla .cab-tabla{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:10px;margin-bottom:12px}
.tabla input[type=search]{font:inherit;font-size:13px;color:var(--tinta);background:var(--papel);border:1px solid var(--linea);border-radius:7px;padding:6px 10px;width:min(300px,100%)}
.scroll{overflow-x:auto;border:1px solid var(--linea);border-radius:8px;max-height:640px;overflow-y:auto}
table{border-collapse:separate;border-spacing:0;width:100%;font-size:13px;white-space:nowrap}
th,td{padding:8px 10px;text-align:right;border-bottom:1px solid var(--linea)}
thead th{position:sticky;top:0;z-index:2;background:var(--suave);font-weight:600;font-size:12px;color:var(--gris);cursor:pointer;user-select:none}
thead th:hover{color:var(--tinta)}
thead th[aria-sort]{color:var(--tinta)}
th.crm,td.crm{background-image:linear-gradient(var(--barra),var(--barra))}
thead th.crm{background:color-mix(in srgb,var(--c-calif) 14%,var(--suave))}
.nom{text-align:left;position:sticky;left:0;z-index:1;background:var(--hoja);min-width:260px;max-width:420px;white-space:normal}
thead .nom{z-index:3;background:var(--suave)}
td.nom{overflow:hidden}
.barra{position:absolute;left:0;top:5px;bottom:5px;background:var(--barra);border-radius:0 3px 3px 0;pointer-events:none}
.nom .n,.nom .enlace{position:relative;display:block;line-height:1.35}
.nom .sub{position:relative;display:block;font-size:11.5px;color:var(--gris);line-height:1.3;margin-top:1px}
.enlace{background:none;border:0;padding:0;color:var(--c-inversion);text-align:left;font-weight:500}
.enlace:hover{text-decoration:underline}
tbody tr:hover td,tbody tr:hover .nom{background-color:var(--suave)}
tfoot th,tfoot td{position:sticky;bottom:0;background:var(--suave);font-weight:700;border-top:1px solid var(--linea);border-bottom:0}
tfoot .nom{z-index:3}
.pie-tabla{margin-top:8px;font-size:12.5px;color:var(--gris)}
.interruptor{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--gris)}
.aviso{background:var(--hoja);border:1px dashed var(--linea);border-radius:10px;padding:14px 18px;color:var(--gris)}
footer{color:var(--gris);font-size:12px}
@media (max-width:1000px){ .graficos{grid-template-columns:1fr} }
@media (max-width:640px){ #kpi-grandes{grid-template-columns:1fr} #kpi-grandes div{border-right:0;border-bottom:1px solid rgba(255,255,255,.18)} .nom{min-width:190px} .actualizado{text-align:left} }
@media (prefers-reduced-motion: reduce){ html{scroll-behavior:auto} }
`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const panelGrafico = (id, titulo, desc, extra = '') =>
  `<section class="panel ${extra}" id="g-${id}"><h2 id="h-${id}">${titulo}</h2><p class="desc">${desc}</p>
   <div class="lienzo${extra ? ' alto' : ''}"><canvas aria-label="${esc(titulo)}"></canvas><p class="vacio" hidden></p></div></section>`;
const panelTabla = (id, titulo, desc, buscar) =>
  `<section class="panel tabla" data-tabla="${id}">
     <div class="cab-tabla"><div><h2>${titulo}</h2><p class="desc">${desc}</p></div>
     ${buscar ? `<input type="search" data-buscar="${id}" placeholder="Search ${buscar}" aria-label="Search ${buscar}">` : ''}</div>
     <div class="scroll" id="t-${id}"></div>
     <p class="pie-tabla" id="p-${id}"></p>
   </section>`;

const datosJSON = JSON.stringify(DATA).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(CONFIG.titulo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<header class="cab"><div class="ancho">
  <div><h1>${esc(CONFIG.titulo)}</h1><p id="contexto"></p></div>
  <p class="actualizado">Updated ${esc(DATA.cfg.generado)}<br>${filas.length.toLocaleString(CONFIG.locale)} ad-per-day records</p>
</div></header>

<div class="filtros"><div class="ancho">
  <label>Area<select id="f-area"></select></label>
  <label class="prog">Program<select id="f-programa"></select></label>
  <label>Objective<select id="f-objetivo"></select></label>
  <label>Type<select id="f-tipo"></select></label>
  <label>Format<select id="f-formato"></select></label>
  <label>Ticket<select id="f-ticket"></select></label>
  <label>From<input type="date" id="f-desde" min="${fechas[0] || ''}" max="${fechas[fechas.length - 1] || ''}"></label>
  <label>To<input type="date" id="f-hasta" min="${fechas[0] || ''}" max="${fechas[fechas.length - 1] || ''}"></label>
  <div class="rangos" role="group" aria-label="Quick ranges">
    <button class="chip" data-rango="7">7 days</button><button class="chip" data-rango="30">30 days</button><button class="chip" data-rango="0">All</button>
  </div>
  <button id="f-limpiar" hidden>Clear filters</button>
</div></div>

<main class="ancho" id="contenido">
  <section id="resumen" aria-label="Metrics for the period">
    <dl id="kpi-grandes"></dl>
    <dl id="kpi-resto"></dl>
  </section>

  <div class="graficos">
    ${panelGrafico('tendencia', 'Daily spend and leads', DATA.hasCRM ? 'Bars: daily spend. Lines: ad leads, CRM leads (dashed) and qualified leads.' : 'Bars: daily spend. Line: ad leads.', 'ancho-total')}
    ${DATA.hasCRM ? panelGrafico('pautacrm', 'Ad leads vs CRM leads by program', 'CRM leads = Not yet contacted + First contact + Validated interest + Enrolled + Not interested + Profile mismatch. Top 15 by ad leads.', 'ancho-total') : ''}
    ${DATA.hasCRM ? panelGrafico('crm', 'From ads to CRM', 'Ad leads, how many reached the CRM and their current status. "No answer" is included in "Not interested".') : ''}
    ${panelGrafico('objetivo', 'Spend by objective', 'Awareness, traffic, engagement and lead generation.')}
    ${panelGrafico('cpl', 'Cost per lead by program', 'The 15 most efficient. Red marks those above the average CPL.')}
    ${panelGrafico('matriz', 'Spend vs leads by campaign', 'Each dot is a campaign. The most efficient sit at the top left.')}
    ${panelGrafico('formato', 'Spend and leads by format', 'Hover to see the CPL of each format.')}
    ${panelGrafico('area', 'Spend and leads by area', 'Hover to see the CPL of each area.')}
  </div>

  ${DATA.hasCRM ? `<label class="interruptor" style="margin:0 0 12px"><input type="checkbox" id="f-detalle"> Show all CRM statuses in the tables</label>` : ''}
  ${panelTabla('programa', 'KPIs by program (' + SIM + ')', 'Click a program to filter the whole report. Click a header to sort.', '')}
  ${panelTabla('campana', 'KPIs by campaign (' + SIM + ')', 'Each campaign shows its program underneath.', 'campaigns')}
  ${panelTabla('ad', 'KPIs by ad (' + SIM + ')', 'Each ad shows its campaign underneath.', 'ads')}

  ${faltan.length ? `<p class="aviso">These columns were not found in the sheet: ${faltan.map(esc).join(', ')}. Check the names in CONFIG.col.</p>` : ''}
  <footer>Source: Meta Ads via Dataslayer, plus CRM statuses. CPM, CPC, CTR and cost per result are recalculated from totals; daily values are not averaged.</footer>
</main>

<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"></script>
<script>
(${app.toString()})(${datosJSON});
</script>
</body>
</html>`;

return [{ json: { html } }];