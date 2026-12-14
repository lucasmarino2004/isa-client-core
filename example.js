import { createMap, downloadArchitecturePng } from './core.js';

// Synthetic examples. Each output is the next step's input.
const examples = {
  order: {
    title: ['Del pedido a la entrega', 'From order to delivery'],
    initial: ['Carrito de compra', 'Shopping cart'],
    steps: [
      ['order', 'Pedido', 'Order', 'Reunir los artículos y confirmar cantidades.', 'Collect the items and confirm quantities.', 'Pedido registrado', 'Order record'],
      ['payment', 'Pago', 'Payment', 'Comprobar el importe y registrar el pago.', 'Check the total and record the payment.', 'Pago confirmado', 'Payment confirmation'],
      ['stock', 'Reserva', 'Inventory', 'Separar las unidades en el depósito.', 'Reserve the units in the warehouse.', 'Stock reservado', 'Reserved items'],
      ['package', 'Embalaje', 'Packing', 'Revisar el contenido y etiquetar la caja.', 'Check the contents and label the box.', 'Paquete listo', 'Labeled package'],
      ['shipping', 'Envío', 'Shipping', 'Asignar una ruta y despachar el paquete.', 'Assign a route and dispatch the package.', 'Pedido en tránsito', 'Order in transit'],
      ['delivery', 'Entrega', 'Delivery', 'Entregar el paquete y registrar la recepción.', 'Deliver the package and record receipt.', 'Comprobante de entrega', 'Delivery receipt']
    ]
  },
  data: {
    title: ['De los datos al informe', 'From data to report'],
    initial: ['Ventas del día', 'Daily sales'],
    steps: [
      ['source', 'Origen', 'Source', 'Extraer las ventas de cada sucursal.', 'Extract sales from each store.', 'Datos de origen', 'Raw sales data'],
      ['collect', 'Ingesta', 'Ingestion', 'Reunir los archivos en una tabla temporal.', 'Load the files into a staging table.', 'Lote de registros', 'Staged records'],
      ['review', 'Validación', 'Validation', 'Separar duplicados y registros incompletos.', 'Separate duplicate and incomplete records.', 'Filas válidas', 'Valid rows'],
      ['model', 'Cálculo', 'Modeling', 'Calcular los totales por región y producto.', 'Compute totals by region and product.', 'Totales de ventas', 'Sales totals'],
      ['store', 'Catálogo', 'Catalog', 'Describir las columnas y publicar la tabla.', 'Describe the columns and publish the table.', 'Tabla documentada', 'Documented table'],
      ['report', 'Informe', 'Report', 'Comparar las ventas de cada región.', 'Compare sales across regions.', 'Informe diario', 'Daily sales report']
    ]
  }
};

const strings = {
  guide: ['Arquitectura', 'Architecture'],
  subtitle: ['Seleccioná una etapa para ver qué recibe, qué hace y qué entrega.', 'Choose a step to explore its input, action and output.'],
  download: ['Descargar PNG', 'Download PNG'],
  example: ['Ejemplo', 'Example'],
  keys: ['Usá las flechas para moverte, Enter para abrir y Escape para volver.', 'Use arrow keys to move, Enter to open and Escape to return.'],
  close: ['Cerrar', 'Close'],
  input: ['Entrada', 'Input'],
  action: ['Acción', 'Action'],
  output: ['Salida', 'Output'],
  next: ['Siguiente', 'Next'],
  previous: ['Anterior', 'Previous'],
  synthetic: ['Ejemplos con datos ficticios', 'Examples use synthetic data'],
  issue: ['Informar un problema', 'Report an issue'],
  error: ['Error al descargar. Probá otra vez.', 'Download failed. Please try again.']
};

// Small vector diagrams. The screen and the PNG use the same drawing code.
function draw(ctx, id) {
  const ink = '#112f3c', teal = '#08756e', mint = '#8ce5ce', ice = '#d9f3ee';
  const gold = '#ffc05a', paper = '#fff', blue = '#acc8ef';
  ctx.save();
  ctx.lineWidth = 2.5;
  ctx.lineJoin = ctx.lineCap = 'round';
  function path(d, fill, stroke = ink) {
    const shape = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(shape); }
  }
  function box(x,y,w,h,r,fill) {
    const shape = new Path2D();
    shape.roundRect(x,y,w,h,r);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    ctx.strokeStyle = ink;
    ctx.stroke(shape);
  }
  function dot(x,y,r,fill) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.stroke();
  }
  function check(x,y) {
    dot(x,y,15,mint);
    path('M' + (x-7) + ' ' + y + 'l5 5 9-10');
  }
  function parcel(x, y, scale) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.lineWidth = 2.5 / scale;
    path('M0 24 45 0l45 24-45 24Z', '#ffe2a7');
    path('M0 24 45 48v49L0 73Z', gold);
    path('M45 48 90 24v49L45 97Z', '#f1a534');
    path('M16 15 29 8l45 24v19l-13 7V39Z', paper);
    path('M10 59l17 9m-17-3 10 6');
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(80,119,56,7,0,0,Math.PI*2);
  ctx.fillStyle = '#deebe9';
  ctx.fill();
  switch (id) {
    case 'order':
      path('M37 46h83l11 69H27Z', mint);
      path('M120 46 108 115h23Z', teal);
      path('M52 52V36a20 20 0 0 1 40 0v16');
      dot(52,53,3,ink); dot(92,53,3,ink);
      path('M48 76h44m-44 10h31m-31 10h20');
      break;
    case 'payment':
      ctx.save();ctx.translate(15,30);ctx.rotate(-.13);
      box(0,13,103,65,8,blue);path('M0 24h103v13H0Z',ink);ctx.restore();
      box(38,49,103,64,8,mint);
      box(50,63,20,14,3,gold);
      path('M50 94h15m7 0h15m7 0h15');
      check(122,97);
      break;
    case 'stock':
      path('M21 118V48l59-29 59 29v70Z',ice);
      path('M14 45 80 11l66 34v10L80 22 14 55Z', teal);
      box(38,53,84,65,1,paper);
      path('M38 64h84M38 72h84');
      for (const x of [48,82]) {
        box(x,87,30,31,1,gold);
        path('M'+(x+12)+' 87v10h6V87',paper);
      }
      box(68,36,24,9,2,mint);
      break;
    case 'package':
      parcel(35,18,1);
      path('M131 19v16m-8-8h16M20 55v12m-6-6h12',null,teal);
      break;
    case 'shipping':
      path('M94 57h30l20 27v21H94Z',gold);
      path('M105 65h15l12 17h-27Z',paper);
      box(17,34,79,71,5,mint);
      path('M36 69h38m-12-12 12 12-12 12M17 95h78M5 49h23M10 57h15');
      for (const x of [43,117]) { dot(x,105,13,ink); dot(x,105,6,paper); }
      break;
    case 'delivery':
      path('M27 59 80 19l53 40v59H27Z',ice);
      path('M16 57 80 9l64 48-6 9-58-44-58 44Z',teal);
      box(44,69,30,49,2,paper);
      dot(66,95,2,ink);
      box(86,60,26,25,2,blue);
      parcel(92,75,.49);check(125,37);
      break;
    case 'source':
    case 'store':
      for (const y of [80,54,28]) {
        ctx.save(); ctx.translate(0,y);
        path('M35 6v22a45 11 0 0 0 90 0V6Z', id === 'source' ? mint : blue);
        path('M35 6a45 11 0 1 0 90 0 45 11 0 1 0-90 0', paper);
        dot(110,24,2,teal);
        ctx.restore();
      }
      if (id === 'store') check(124,99);
      break;
    case 'collect':
      for (const [i,x] of [41,80,119].entries()) {
        box(x-9,15,18,19,3,[gold,blue,mint][i]);
        path('M'+x+' 36v8');
      }
      path('M17 51h126L94 93v19l-28 9V93Z',mint);
      path('M17 51h126v10H17Z',teal);
      break;
    case 'review':
      box(39,24,83,92,6,paper);box(60,15,41,17,4,blue);
      for (const y of [49,69,89]) path('M50 '+y+'l4 4 8-9m8 5h31');
      check(111,96);
      break;
    case 'model':
      path('M49 32h64M40 40l40 57 40-57M80 32v63');
      dot(40,32,18,mint);dot(120,32,18,blue);dot(80,97,21,gold);
      path('M32 32h16m-8-8v16m72-8h16M71 93h18m-18 8h18');
      break;
    case 'report':
      box(19,26,122,79,5,paper);
      path('M71 105h18l5 12H66Z',blue);
      path('M54 117h52M29 92h101');
      for (const [i,h] of [24,43,34,55].entries()) box(36+i*24,92-h,14,h,2,[blue,mint,gold,teal][i]);
      break;
  }
  ctx.restore();
}

function icon(step) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 429;
  const ctx = canvas.getContext('2d');
  ctx.scale(3,3);
  draw(ctx, step.id);
  return canvas;
}

const byId = id => document.getElementById(id);
const picker = byId('scenario');
const lang = byId('language');
const params = new URLSearchParams(location.search);
let locale = params.get('lang') === 'en' || (!params.has('lang') && !navigator.language.startsWith('es')) ? 1 : 0;
let steps, map;
const text = key => strings[key][locale];
const title = () => examples[picker.value].title[locale];

function route() {
  const [name, step] = location.hash.slice(1).split('/');
  return { name: Object.hasOwn(examples, name) ? name : 'order', step };
}

function writeRoute(id) {
  const url = new URL(location.href);
  url.searchParams.set('lang', locale ? 'en' : 'es');
  url.hash = picker.value + (id ? '/' + id : '');
  history.replaceState(null, '', url);
}

function showDetail(step, index) {
  byId('detail').hidden = !step;
  byId('hint').hidden = Boolean(step);
  byId('progress').textContent = step
    ? (locale ? 'Step ' : 'Etapa ') + (index + 1) + (locale ? ' of ' : ' de ') + steps.length
    : steps.length + (locale ? ' steps' : ' etapas');
  if (!step) return;
  byId('detail-title').textContent = step.label;
  byId('input').textContent = steps[index].input;
  byId('action').textContent = step.description;
  byId('output').textContent = steps[index].output;
  byId('prev').disabled = index === 0;
  byId('next').disabled = index === steps.length - 1;
  byId('detail-title').focus({ preventScroll: true });
  byId('detail').scrollIntoView({ block: 'nearest' });
}

function mount({ name, step }) {
  map?.destroy();
  document.documentElement.lang = locale ? 'en' : 'es';
  picker.value = name;
  byId('architecture-link').href = './architecture/?lang=' + (locale ? 'en' : 'es') + '#products';
  lang.lang = locale ? 'es' : 'en';
  lang.textContent = locale ? 'ES' : 'EN';
  lang.setAttribute('aria-label', locale ? 'ES · Cambiar a español' : 'EN · Switch to English');
  document.title = title() + ' · ISA Client Core';
  byId('title').textContent = title();
  byId('subtitle').textContent = text('subtitle');
  document.querySelectorAll('[data-string]').forEach(el => { el.textContent = text(el.dataset.string); });
  picker.options[0].textContent = locale ? 'Logistics' : 'Logística';
  picker.options[1].textContent = locale ? 'Data pipeline' : 'Flujo de datos';
  const model = examples[name];
  steps = model.steps.map((row, i) => ({
    id: row[0], label: row[1+locale], description: row[3+locale],
    input: i ? model.steps[i-1][5+locale] : model.initial[locale], output: row[5+locale]
  }));
  map = createMap(byId('map'), {
    steps, renderIcon: icon, controls: 'detail', label: title(),
    onChange(current, index) {
      showDetail(current, index);
      writeRoute(current?.id);
    }
  });
  if (steps.some(s => s.id === step)) map.select(step);
  else showDetail(null, -1);
  byId('map').dataset.mapReady = '';
}

function advance(delta) {
  const index = steps.findIndex(s => s.id === map.selectedId);
  const step = steps[index + delta];
  if (index >= 0 && step) map.select(step.id);
}

lang.addEventListener('click', () => {
  locale = 1 - locale;
  mount(route());
  writeRoute(map.selectedId);
});
picker.addEventListener('change', () => {
  mount({ name: picker.value });
  writeRoute();
});
window.addEventListener('hashchange', () => mount(route()));
byId('back').addEventListener('click', () => map.reset({ restoreFocus: true }));
byId('prev').addEventListener('click', () => advance(-1));
byId('next').addEventListener('click', () => advance(1));
byId('detail').addEventListener('keydown', event => {
  if (event.key === 'Escape') map.reset({ restoreFocus: true });
});
mount(route());

function renderPng() {
  const canvas = document.createElement('canvas');
  canvas.width = 2400;
  canvas.height = 1160;
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0,0,1200,580);
  ctx.fillStyle = '#112f3c';
  ctx.font = 'bold 36px system-ui';
  ctx.fillText(title(), 42, 68);
  ctx.strokeStyle = '#89adaf';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(135,275); ctx.lineTo(1065,275); ctx.stroke();
  steps.forEach((step, i) => {
    const x = 135 + i*186;
    ctx.save();
    ctx.translate(x-80,102);
    draw(ctx, step.id);
    ctx.restore();
    ctx.fillStyle = '#00685f';
    ctx.beginPath();ctx.arc(x,275,17,0,Math.PI*2);ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(String(i+1),x,280);
    ctx.fillStyle = '#112f3c';
    ctx.font = 'bold 21px system-ui';
    ctx.fillText(step.label,x,331);
    ctx.font = '16px system-ui';
    ctx.fillStyle = '#405a66';
    let line = '', y = 370;
    for (const word of step.description.split(' ')) {
      if (ctx.measureText((line + ' ' + word).trim()).width > 158) {
        ctx.fillText(line,x,y);
        line = '';
        y += 22;
      }
      line = (line + ' ' + word).trim();
    }
    ctx.fillText(line,x,y);
  });
  ctx.fillStyle = '#112f3c';
  ctx.font = '16px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('ISA Client Core   /   ' + text('synthetic'), 42, 544);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

byId('download').addEventListener('click', async () => {
  byId('error').hidden = true;
  const filename = 'map-' + picker.value + (locale ? '-en.png' : '-es.png');
  try {
    downloadArchitecturePng({ blob: await renderPng(), filename });
  } catch {
    byId('error').textContent = text('error');
    byId('error').hidden = false;
  }
});
