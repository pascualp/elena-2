export type FieldType = 'text' | 'number' | 'date' | 'checkbox' | 'table';

export interface TemplateField {
  id: string;
  name: string;
  type: FieldType;
  x: number; // percentage coordinate (0 to 100) from left
  y: number; // percentage coordinate (0 to 100) from top
  width?: number; // width in percent
  height?: number; // height in percent
  fontSize?: number; // font size in PT
  color?: string; // hex color
  fontStyle?: 'normal' | 'bold' | 'monospace';
  placeholder?: string;
  description?: string;
}

export type TableColumn = {
  key: string;
  header: string;
  type: 'text' | 'number';
  widthPct: number;
};

export interface TableTemplateField extends TemplateField {
  type: 'table';
  columns: TableColumn[];
  rowHeight: number; // in percentages or points
  maxRows: number;
}

export interface PDFTemplate {
  id: string;
  name: string;
  description: string;
  backgroundUrl?: string; // Base64 or local path representation for visual mapping
  canvasWidth: number;
  canvasHeight: number;
  fields: TemplateField[];
  isPreconfigured?: boolean;
}

export interface FilledValues {
  [fieldId: string]: string | number | boolean | Record<string, string | number | boolean>[];
}

// Interface representing the pre-configured Albarán RIU data model for easier editing
export interface AlbaranRiuData {
  // Encabezado
  pagina: string;
  noPedido: string;
  fechaPedido: string;
  fechaPrevista: string;
  fechaEntrega: string;
  
  // Proveedor y Envío
  pedidoA: {
    nombre: string;
    direccion: string;
    tlf: string;
    fax: string;
  };
  de: {
    empresa: string;
    departamento: string;
    tlf: string;
  };

  // Artículos
  articulos: Array<{
    codigoLinea: string;
    codigoArticulo: string;
    descripcion: string;
    marca: string;
    udm: string;
    pedido: number;
    servido: string; // user filled
    precioEur: number;
    totalServido?: string; // computed
  }>;

  // Envases
  envases: Array<{
    codigoLinea: string;
    codigoArticulo: string;
    descripcion: string;
    marca: string;
    udm: string;
    servido: string; // user filled
    devuelto: string; // user filled
    precioEur: number;
    diferencia?: string; // computed
  }>;

  // Comentarios
  comentario: string;

  // Control de Entrega
  controlEntrega: {
    hora: string;
    quienRecibe: string;
    quienEntrega: string;
    ausenciaReceptor: string;
    mercanciaVerificada: 'total' | 'parcial' | 'nada' | '';
    parcialPorcentaje: string;
  };
}
