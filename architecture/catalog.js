// Trusted, local sample content. Each row describes one capability and its fictional product.
// The six columns use the layout keys expected by the architecture renderer.
const catalog = [
  ['sources', '#525252', 'Orígenes|Sources', [
    ['Bases operativas|Operational data', 'Folio', 'Consulta pedidos y pagos sin modificar el sistema de origen.|Read orders and payments without changing the source system.'],
    ['Eventos de sensores|Sensor events', 'Pulse', 'Registra hora, dispositivo y lectura en cada medición.|Record the timestamp, device and value of each reading.'],
    ['Documentos|Documents', 'Paper', 'Recibe archivos y conserva las versiones originales.|Collect files and preserve their original versions.']
  ]],
  ['integration', '#0062ad', 'Integración|Integration', [
    ['Carga por lotes|Batch ingestion', 'Relay', 'Consolida las ventas de cada región durante la noche.|Consolidate sales from every region overnight.'],
    ['Flujos en vivo|Live streams', 'Current', 'Distribuye cambios de stock a las aplicaciones suscriptas.|Send stock updates to subscribed applications.'],
    ['Transformación|Transformation', 'Fold', 'Unifica fechas, monedas y unidades antes de cargar una tabla.|Standardize dates, currencies and units before loading a table.']
  ]],
  ['storage', '#0043ce', 'Almacenamiento|Storage', [
    ['Histórico de archivos|Archive storage', 'Glacier Bay', 'Agrupa los archivos por fecha de recepción para reproducir cargas.|Partition files by arrival date so imports can be replayed.'],
    ['Consultas SQL|SQL queries', 'Ledger', 'Publica tablas de ventas con datos consolidados por día.|Publish daily sales summaries as queryable tables.'],
    ['Búsqueda semántica|Semantic search', 'Index', 'Encuentra documentos que responden a una pregunta del equipo.|Find documents that answer a team member’s question.']
  ]],
  ['build', '#6929c4', 'Desarrollo de IA|AI development', [
    ['Experimentación|Experiments', 'Studio', 'Compara modelos sobre el mismo conjunto de datos de prueba.|Compare models on the same test dataset.'],
    ['Evaluación|Evaluation', 'Gauge', 'Mide precisión y latencia antes de aprobar una versión.|Measure accuracy and latency before approving a release.'],
    ['Publicación|Serving', 'Dock', 'Expone la versión aprobada a las aplicaciones de negocio.|Serve the approved model to business applications.']
  ]],
  ['automation', '#9f1853', 'Automatización|Automation', [
    ['Reglas de negocio|Decision rules', 'Rulebook', 'Selecciona la ruta de aprobación según el importe de la orden.|Select the approval path based on order value.'],
    ['Procesos|Workflows', 'Tempo', 'Coordina tareas manuales y avisa cuando se vence un plazo.|Coordinate manual tasks and send reminders for deadlines.'],
    ['Extracción de texto|Text extraction', 'Lens', 'Extrae referencias de facturas para que una persona las valide.|Extract invoice references for human review.']
  ]],
  ['applications', '#0e6027', 'Aplicaciones|Applications', [
    ['Análisis|Analytics', 'Vista', 'Compara las ventas con el objetivo de cada sucursal.|Compare each branch’s sales with its target.'],
    ['Pronósticos|Forecasts', 'Horizon', 'Estima el volumen de pedidos de la semana siguiente.|Estimate the number of orders for next week.'],
    ['Asistencia|Assistance', 'Scout', 'Responde dudas frecuentes usando el catálogo autorizado.|Answer common questions from the approved catalog.']
  ]],
  ['intelligence', '#6929c4', 'Gobierno y calidad|Governance and quality', [
    ['Catálogo|Catalog', 'Atlas', 'Describe los conjuntos disponibles y quién los mantiene.|List available datasets and their owners.'],
    ['Trazabilidad|Lineage', 'Thread', 'Muestra qué fuentes y procesos alimentan cada informe.|Show which sources and jobs feed each report.'],
    ['Calidad|Quality', 'Sieve', 'Separa registros incompletos antes de publicar las tablas.|Separate incomplete records before publishing tables.'],
    ['Observabilidad|Observability', 'Beacon', 'Avisa cuando una carga tarda más de lo esperado.|Flag jobs that take longer than expected.']
  ]],
  ['security', '#26268c', 'Seguridad y privacidad|Security and privacy', [
    ['Accesos|Access', 'Gate', 'Asigna permisos según la función de cada equipo.|Assign permissions according to each team’s role.'],
    ['Datos sensibles|Sensitive data', 'Veil', 'Oculta identificadores personales en las vistas de análisis.|Mask personal identifiers in analytical views.'],
    ['Auditoría|Audit', 'Record', 'Registra quién consultó un dato y cuándo.|Record who accessed a dataset and when.'],
    ['Retención|Retention', 'Clock', 'Aplica plazos de conservación por categoría de datos.|Apply retention periods by data category.']
  ]]
];
const domains = [
  ['data', 'Plataforma de datos|Data platform', [0, 1, 2]],
  ['build', 'Inteligencia artificial|Artificial intelligence', [3]],
  ['use', 'Soluciones de negocio|Business solutions', [4, 5]]
];
