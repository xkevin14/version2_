export type Matter = 'vivienda' | 'contratos' | 'trabajo' | 'herencias'

export const person = {
  name: 'Carlos Alfredo Arismendi',
  title: ['Carlos Alfredo', 'Arismendi'],
  role: 'Abogado litigante y consultor jurídico',
  intro: 'Quince años de ejercicio en derecho inmobiliario, contractual, laboral y sucesorio, al servicio de personas, familias y empresas.',
  portrait: 'Abogado de unos 40 años, con traje azul de tres piezas, de pie con los brazos cruzados ante las columnas iluminadas de un tribunal',
  desk: 'El mismo abogado sentado en su escritorio de noche, con un bolígrafo sobre un contrato y estantes de libros detrás',
}

/** Color de la carpeta de cada materia. */
const folders = { vivienda: '#7d2a30', contratos: '#c9953f', trabajo: '#1f5a6e', herencias: '#1f654c' }

/** Fondo, acento y luz de cada parada del recorrido, en orden. */
export const stops = [
  { bg: '#06110e', accent: '#e5b567', glow: '#0d5a4a' },
  { bg: '#1c080c', accent: '#ff9f8a', glow: '#a5303c' },
  { bg: '#1a1105', accent: '#f6c65f', glow: '#a8741c' },
  { bg: '#05161e', accent: '#86d9f2', glow: '#1c7492' },
  { bg: '#051a12', accent: '#8df0c1', glow: '#1c8560' },
  { bg: '#06110e', accent: '#e5b567', glow: '#0d5a4a' },
  { bg: '#130e08', accent: '#f0bd6c', glow: '#7d5320' },
  { bg: '#071712', accent: '#e5b567', glow: '#17644f' },
  { bg: '#05141b', accent: '#86d9f2', glow: '#1a6480' },
  { bg: '#06110e', accent: '#e5b567', glow: '#0f6a56' },
] as const

export type Service = { id: Matter; name: string; short: string; color: string; title: [string, string]; text: string; items: string[]; result: string; papers: string[]; notes: { text: string; at: [number, number, number]; left?: boolean; reach?: number; /** En vertical: hacia dónde sale el texto, a lo ancho y a lo alto del objeto. */ tall: [number, number] }[] }

export const services: Service[] = [
  {
    id: 'vivienda',
    name: 'Derecho inmobiliario',
    short: 'Inmobiliario',
    color: folders.vivienda,
    title: ['Derecho', 'inmobiliario'],
    text: 'Asesoría y representación en compraventas, arrendamientos y conflictos de propiedad, desde el estudio de títulos hasta la vía judicial.',
    items: ['Compraventas y estudio de títulos', 'Arrendamientos, mora y desalojos', 'Propiedad horizontal y linderos'],
    result: 'Situación legal del inmueble, riesgos identificados y acciones recomendadas.',
    papers: ['Escritura o contrato de arrendamiento', 'Comprobantes de pago', 'Comunicaciones con la otra parte', 'Fotografías del inmueble'],
    notes: [{ text: 'Escritura pública', at: [0.95, 0.62, 0.5], tall: [1.9, 2.35] }, { text: 'Contrato de arrendamiento', at: [-0.13, -1.05, 0.95], tall: [-0.5, -2.2], reach: 10.5 }],
  },
  {
    id: 'contratos',
    name: 'Derecho contractual',
    short: 'Contractual',
    color: folders.contratos,
    title: ['Derecho', 'contractual'],
    text: 'Redacción, revisión y negociación de contratos civiles y comerciales, y reclamación en caso de incumplimiento.',
    items: ['Contratos civiles y comerciales', 'Acuerdos entre socios', 'Incumplimiento e indemnizaciones'],
    result: 'Obligaciones de cada parte, plazos, penalidades y cláusulas por modificar.',
    papers: ['Contrato completo', 'Anexos y presupuestos', 'Correspondencia entre las partes', 'Comprobantes de pago'],
    notes: [{ text: 'Plazo de vigencia', at: [0.72, 1.12, 0.12], tall: [1.2, 2.4] }, { text: 'Cláusula de rescisión', at: [-1.1, -1.28, 0.12], tall: [-1.2, -2.4], left: true }],
  },
  {
    id: 'trabajo',
    name: 'Derecho laboral',
    short: 'Laboral',
    color: folders.trabajo,
    title: ['Derecho', 'laboral'],
    text: 'Defensa de trabajadores y asesoría a empresas en despidos, liquidaciones y salarios adeudados, con atención estricta a los plazos legales.',
    items: ['Despidos y liquidaciones', 'Salarios y horas extraordinarias', 'Contratación y régimen disciplinario'],
    result: 'Cálculo de los importes adeudados y fecha límite para reclamarlos.',
    papers: ['Contrato de trabajo', 'Últimos recibos de sueldo', 'Carta de despido o sanción', 'Registro de horarios'],
    notes: [{ text: 'Horas extraordinarias', at: [1.3, 0.2, 0.6], tall: [1.1, 1.9] }, { text: 'Carta de despido', at: [-1.42, -0.35, 0.6], tall: [-1.1, -1.9], left: true }],
  },
  {
    id: 'herencias',
    name: 'Derecho de familia y sucesiones',
    short: 'Familia',
    color: folders.herencias,
    title: ['Derecho de familia', 'y sucesiones'],
    text: 'Testamentos, particiones de herencia y divorcios, con prioridad en el acuerdo entre las partes y la protección del patrimonio familiar.',
    items: ['Testamentos y planificación sucesoria', 'Partición de herencias', 'Divorcios y convenios'],
    result: 'Inventario de bienes y deudas, con las alternativas de partición.',
    papers: ['Documentos de identidad', 'Testamento, si existe', 'Relación de bienes', 'Relación de deudas'],
    notes: [{ text: 'Inventario de bienes', at: [1.5, 0.75, 0.15], tall: [1.8, 2.3] }, { text: 'Deudas de la herencia', at: [-1.2, -1.3, 0.15], tall: [-1.1, -2.3], left: true }],
  },
]

/** Una por área, en el mismo orden que los servicios. */
export const situations: { text: string; matter: Matter }[] = [
  { text: 'Devolución del depósito de arrendamiento', matter: 'vivienda' },
  { text: 'Incumplimiento de un contrato de obra', matter: 'contratos' },
  { text: 'Revisión de una liquidación laboral', matter: 'trabajo' },
  { text: 'Sucesión sin testamento', matter: 'herencias' },
]

/** `light` son el fondo, el acento y la luz del caso. `figure`, la cifra que avanza con su maqueta (`src/scene/cases.ts`). */
export const projects = [
  {
    id: 'herencia',
    light: { bg: '#191004', accent: '#f3bd5c', glow: '#a8701c' },
    name: 'Partición de herencia',
    short: 'Herencia',
    kind: 'Derecho de familia y sucesiones',
    line: 'Dos herederos reclamaban la adjudicación de la misma vivienda.',
    end: 'Acuerdo de partición: adjudicación a uno de ellos y compensación al otro en ocho pagos.',
    focus: 'Se practicó la valoración del inmueble y el inventario de bienes. Se presentaron tres alternativas de partición, con el efecto económico de cada una, y las partes suscribieron la segunda.',
    made: ['Valoración del inmueble', 'Negociación con cada heredero', 'Acuerdo de partición'],
    figure: { from: 0, to: 8, label: 'pagos' },
    alt: 'Maqueta de una casa blanca partida en dos mitades sobre fondo mostaza',
  },
  {
    id: 'clausula',
    light: { bg: '#1b0806', accent: '#ff9f7a', glow: '#a13a26' },
    name: 'Revisión de cláusulas contractuales',
    short: 'Contrato',
    kind: 'Derecho contractual',
    line: 'Una cláusula renovaba el contrato por dos años sin notificación previa.',
    end: 'Cláusula sustituida por un aviso escrito con sesenta días de anticipación.',
    focus: 'Se analizaron las obligaciones, los plazos y los costos de salida. La renovación automática se sustituyó por una notificación escrita y la firma de un nuevo acuerdo.',
    made: ['Análisis del contrato', 'Informe de riesgos', 'Propuesta de modificación'],
    figure: { from: 0, to: 60, label: 'días de aviso' },
    alt: 'Contrato con una línea roja bajo una lupa de cobre',
  },
  {
    id: 'local',
    light: { bg: '#04181a', accent: '#8ee6df', glow: '#1f7f86' },
    name: 'Separación de socias en un comercio',
    short: 'Sociedad',
    kind: 'Derecho contractual',
    line: 'Dos socias requerían separarse sin interrumpir la actividad del negocio.',
    end: 'Salida de una de las socias con pagos mensuales y continuidad del comercio.',
    focus: 'Se revisaron las cuentas y los acuerdos verbales previos. Se definieron la continuidad de la actividad, el valor de la participación y el calendario de pagos.',
    made: ['Revisión de cuentas', 'Calendario de pagos', 'Acuerdo de separación'],
    figure: { from: 30, to: 0, label: 'días de cierre' },
    alt: 'Maqueta de una tienda pequeña con toldo de rayas y vitrina iluminada',
  },
  {
    id: 'acuerdo',
    light: { bg: '#0b0f22', accent: '#ffb07a', glow: '#8a4a5c' },
    name: 'Divorcio de mutuo acuerdo',
    short: 'Divorcio',
    kind: 'Derecho de familia y sucesiones',
    line: 'Divorcio con dos hijos y bienes en común.',
    end: 'Convenio suscrito tras cuatro reuniones, sin juicio contencioso.',
    focus: 'Se atendieron primero las cuestiones relativas a los hijos y después las patrimoniales. Cada reunión concluyó con un acuerdo parcial, revisado por ambas partes.',
    made: ['Definición de prioridades', 'Cuatro reuniones de negociación', 'Convenio de divorcio'],
    figure: { from: 0, to: 4, label: 'reuniones' },
    alt: 'Dos sillas frente a una mesa redonda con un documento, ante un sol rosado',
  },
] as const

/** Etapas de la trayectoria, de la base de la columna al capitel. `at` es el punto de la columna que señala cada una. */
export const career: { name: string; text: string; at: [number, number, number] }[] = [
  { name: 'Formación', text: 'Licenciatura en Derecho y posgrado en Derecho Civil.', at: [0.78, -1.49, 0.95] },
  { name: 'Primeros casos', text: 'Litigio en materia de arrendamiento y contratos.', at: [0.46, -0.42, 0.2] },
  { name: 'Especialización', text: 'Práctica ampliada a derecho laboral y sucesorio.', at: [0.42, 0.78, 0.2] },
  { name: 'Actualidad', text: 'Despacho propio al servicio de personas, familias y empresas.', at: [0.7, 1.85, 0.83] },
]

export const steps = [
  { name: 'Consulta', text: 'Reunión de cuarenta minutos para conocer el asunto y su documentación.' },
  { name: 'Análisis', text: 'Informe escrito con las alternativas legales, los riesgos y el costo de cada una.' },
  { name: 'Propuesta', text: 'Definición de la estrategia y firma del contrato de servicios.' },
  { name: 'Representación', text: 'Gestión del asunto, con aviso al cliente de cada novedad.' },
]

export const fees = [
  { work: 'Consulta inicial', how: 'Tarifa fija', when: 'El día de la consulta', extra: 'Se descuenta de los honorarios si se contrata el servicio.' },
  { work: 'Revisión de contratos', how: 'Tarifa fija según extensión', when: 'Contra entrega del informe', extra: 'Incluye una llamada de aclaración.' },
  { work: 'Negociación y reclamación', how: 'Por etapas', when: 'Al inicio de cada etapa', extra: 'El cliente puede concluir el servicio al cierre de cada etapa.' },
  { work: 'Representación judicial', how: 'Presupuesto individual', when: 'Según calendario acordado', extra: 'Incluye una evaluación previa de riesgos y costas.' },
]

export type Channel = 'whatsapp' | 'linkedin' | 'instagram' | 'correo' | 'ubicacion'
/** Canales del cierre. Con `href` vacío, el icono avisa de que el enlace llegará próximamente. */
export const channels: { id: Channel; name: string; href: string }[] = [
  { id: 'whatsapp', name: 'WhatsApp', href: '' },
  { id: 'linkedin', name: 'LinkedIn', href: '' },
  { id: 'instagram', name: 'Instagram', href: '' },
  { id: 'correo', name: 'Correo', href: '' },
  { id: 'ubicacion', name: 'Ubicación', href: '' },
]
