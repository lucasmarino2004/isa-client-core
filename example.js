// Synthetic, local input for the navigation and focus modules.
const steps = [
  ['order', 'Compra', 'Crear pedido', 'Elegí los artículos y la cantidad.', 'Guardar una referencia para consultar el pedido.'],
  ['payment', 'Pago', 'Validar pago', 'Revisá el importe total.', 'Confirmar la recepción del pago.'],
  ['stock', 'Stock', 'Reservar', 'Comprobá la disponibilidad.', 'Asignar las unidades al pedido.'],
  ['package', 'Armado', 'Empaquetar', 'Reuní las unidades reservadas.', 'Verificar el contenido antes de cerrar la caja.'],
  ['shipping', 'Envío', 'Despachar', 'Coordiná la entrega.', 'Registrar la salida del paquete.'],
  ['delivery', 'Entrega', 'Confirmar', 'Revisá la entrega.', 'Cerrar el pedido una vez recibido.']
];
window.CLIENT_PRODUCTS = Object.create(null);
window.CLIENT_PRODUCT_ALIASES = Object.create(null);
window.CLIENT_CAPABILITY_RESOURCES = Object.create(null);
const grid = document.getElementById('pillarGrid');
for (const [id, area, name, description, action] of steps) {
  window.CLIENT_PRODUCTS[id] = { area, name, description, action };
  if (!grid) continue;
  const column = document.createElement('section');
  column.dataset.zoomNode = id;
  const heading = document.createElement('h2');
  heading.className = 'pillar-label';
  heading.textContent = area;
  const body = document.createElement('div');
  body.className = 'pillar-body';
  const link = document.createElement('span');
  link.className = 'product-tile';
  link.dataset.aiProduct = id;
  link.textContent = name;
  body.append(link);
  column.append(heading, body);
  grid.append(column);
}
window.renderClientCapabilities = (task, id, params, stage) => {
  const heading = document.createElement('h2');
  heading.textContent = 'Siguiente paso';
  const detail = document.createElement('p');
  detail.textContent = task.action;
  stage.replaceChildren(heading, detail);
};
const restored = new URLSearchParams(location.search).get('capabilityReturn');
if (grid && Object.hasOwn(window.CLIENT_PRODUCTS, restored)) {
  window.addEventListener('pageshow', () => {
    const link = grid.querySelector('[data-ai-product="' + CSS.escape(restored) + '"]');
    link?.focus();
  });
}

if (grid) document.getElementById('download').addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  const tasks = Object.values(window.CLIENT_PRODUCTS);
  canvas.width = 1440;
  canvas.height = 430;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6f7fa';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#132339';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(document.querySelector('h1').textContent, 40, 75);
  tasks.forEach((step, i) => {
    const x = 40 + i * 228;
    ctx.fillStyle = '#124d61';
    ctx.fillRect(x, 122, 216, 160);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(step.area, x + 20, 172);
    ctx.font = '20px sans-serif';
    ctx.fillText(step.name, x + 20, 245);
  });
  ctx.fillStyle = '#132339';
  [...document.querySelectorAll('#crossGrid > div')].forEach((row, i) => {
    ctx.fillText(row.textContent, 40, 335 + i * 40);
  });
  canvas.toBlob(blob => {
    if (blob) window.downloadArchitecturePng({ blob, filename: 'recorrido.png' });
  }, 'image/png');
});
