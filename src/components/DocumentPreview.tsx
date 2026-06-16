import React, { useEffect, useState } from 'react';
import { AlbaranRiuData, PDFTemplate, FilledValues } from '../types';
import { FileText, Loader2, AlertCircle } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@5.4.296/build/pdf.worker.min.mjs`;

interface DocumentPreviewProps {
  isRiuTemplate: boolean;
  riuData: AlbaranRiuData;
  setRiuData?: React.Dispatch<React.SetStateAction<AlbaranRiuData>>;
  customTemplate: PDFTemplate | null;
  filledValues: FilledValues;
  setFilledValues?: React.Dispatch<React.SetStateAction<FilledValues>>;
  templateImage: string | null;
  basePdfBuffer?: ArrayBuffer | null;
  draggedFields?: { id: string; name: string; x: number; y: number }[];
  onMoveField?: (id: string, x: number, y: number) => void;
  selectedFieldId?: string | null;
  setSelectedFieldId?: (id: string | null) => void;
  designMode?: boolean;
}

export default function DocumentPreview({
  isRiuTemplate,
  riuData,
  setRiuData,
  customTemplate,
  filledValues,
  setFilledValues,
  templateImage,
  basePdfBuffer,
  onMoveField,
  selectedFieldId,
  setSelectedFieldId,
  designMode = false,
}: DocumentPreviewProps) {
  const [numPages, setNumPages] = useState<number>();
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<string | null>(null);

  // Safely construct the file object for react-pdf using a Blob URL to avoid memoization warnings
  useEffect(() => {
    if (!basePdfBuffer) {
      setPdfFile(null);
      return;
    }
    const blob = new Blob([basePdfBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setPdfFile(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [basePdfBuffer]);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }): void {
    setNumPages(numPages);
    setRenderError(null);
  }

  function onDocumentLoadError(error: Error): void {
    setRenderError(`Error al cargar el PDF original: ${error.message}`);
  }

  // Calculate Grand Total for Albarán RIU
  const calculateTotal = () => {
    return riuData.articulos.reduce((sum, art) => {
      if (art.servido) {
        const val = parseFloat(art.servido);
        if (!isNaN(val)) {
          return sum + (val * art.precioEur);
        }
      }
      return sum;
    }, 0);
  };

  const totalImporte = calculateTotal();

  // Handle Dragging coordinates in custom mode
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, rect: DOMRect) => {
    e.preventDefault();
    if (!onMoveField) return;
    
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      const { id } = JSON.parse(dataStr);
      
      const containerWidth = rect.width;
      const containerHeight = rect.height;
      
      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;
      
      const pctX = Math.max(0, Math.min(100, (clientX / containerWidth) * 100));
      const pctY = Math.max(0, Math.min(100, (clientY / containerHeight) * 100));
      
      onMoveField(id, parseFloat(pctX.toFixed(2)), parseFloat(pctY.toFixed(2)));
    } catch (err) {
      console.error('Error handling drag drop:', err);
    }
  };

  // Helper calculation offsets for vertical alignment layout positioning (mimics pdf-lib exactly)
  const N_art = riuData.articulos.length;
  const envStartY = 193 + (N_art * 18.2) + 48;
  const E_env = riuData.envases.length;
  const commentYOffset = envStartY + (E_env * 16.2) + 21;

  // -------------------------------------------------------------
  // VIEW MODE 1: ORIGINAL PDF UPLOADED BACKGROUND & OVERLAY FIELDWRITING EDIT COMPONENT
  // -------------------------------------------------------------
  if (basePdfBuffer) {
    return (
      <div className="relative w-full max-w-2xl mx-auto flex flex-col items-center">
        {renderError && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 text-xs font-semibold rounded-lg flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            {renderError}
          </div>
        )}

        {/* Absolute containment frame maintaining exactly standard scale aspect ratio of A4 page */}
        <div 
          id="document-preview-container-canvas"
          className="relative bg-white border border-gray-300 shadow-2xl rounded-xl overflow-hidden aspect-[1/1.41] w-full"
          onDragOver={handleDragOver}
          onDrop={(e) => {
            if (!isRiuTemplate) {
              const container = e.currentTarget.getBoundingClientRect();
              handleDrop(e, container);
            }
          }}
        >
          {/* React-PDF Page render */}
          <div className="absolute inset-0 z-0 pointer-events-none">
             <Document
                file={pdfFile}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={
                  <div className="flex items-center justify-center h-full text-rose-700 text-xs font-bold gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                    Cargando PDF...
                  </div>
                }
              >
                <Page 
                  pageNumber={pageNumber} 
                  renderTextLayer={false} 
                  renderAnnotationLayer={false}
                  width={672} // Tailwind max-w-2xl is 672px
                />
              </Document>
          </div>

          {/* ------------------------------------------------------- */}
          {/* INTERACTIVE EDIT OVERLAYS FOR ALBARAN RIU TEMPLATE MODE */}
          {/* ------------------------------------------------------- */}
          {isRiuTemplate ? (
            <div className="absolute inset-0 z-10 p-0 text-slate-900 overflow-hidden pointer-events-auto select-text font-sans">
              
              {/* DATE OF DELIVERY INPUT */}
              <input
                type="text"
                value={riuData.fechaEntrega}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({ ...prev, fechaEntrega: e.target.value }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-bold text-center border-b border-dashed border-rose-400 focus:border-rose-500 rounded-none outline-none text-[12px] p-0 leading-none transition-all"
                style={{
                  left: '81.5%',
                  top: '14.5%',
                  width: '12.8%',
                  height: '2.4%',
                }}
                title="Fecha de Entrega (Haz click para editar)"
                placeholder="DD/MM/AAAA"
              />

              {/* RE-COMPUTED GRAND TOTAL BOX OUTPUT DISPLAY (READ-ONLY IN PREVIEW) */}
              <div 
                className="absolute border border-black bg-white font-mono font-bold text-rose-700 flex items-center justify-end pr-2 text-[10px]"
                style={{
                  left: '60.5%',
                  top: `${((193 + (N_art * 18.2) + 16) / 841.89) * 100}%`,
                  width: '33.8%',
                  height: '2.0%',
                }}
                title="Suma total recalculada automáticamente en tiempo real"
              >
                {totalImporte.toFixed(2)} EUR
              </div>

              {/* INLINE EDIT FOR ARTICLES ROW "SERVIDO" */}
              {riuData.articulos.map((art, index) => {
                const currentYOffset = 193 + (index + 1) * 18.2;
                const topPct = (currentYOffset / 841.89) * 100;
                
                return (
                  <input
                    key={`art-servido-canvas-${index}`}
                    type="text"
                    value={art.servido}
                    onChange={(e) => {
                      if (setRiuData) {
                        setRiuData(prev => {
                          const list = [...prev.articulos];
                          list[index] = { ...list[index], servido: e.target.value };
                          return { ...prev, articulos: list };
                        });
                      }
                    }}
                    className="absolute bg-transparent hover:bg-rose-50/50 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-center border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-xs p-0 transition-all pointer-events-auto"
                    style={{
                      left: '79.2%',
                      top: `${topPct}%`,
                      width: '5.2%',
                      height: '2.0%',
                    }}
                    title={`Fila de artículo ${index + 1}`}
                    placeholder="-"
                  />
                );
              })}

              {/* DYNAMIC ROW CONTROL FOR ARTICULOS */}
              <div 
                className="absolute flex flex-col gap-1 z-50 pointer-events-auto"
                style={{
                  left: '85%',
                  top: `${((193 + 18.2) / 841.89) * 100}%`,
                }}
              >
                <button
                  onClick={() => {
                    if (setRiuData) {
                      setRiuData(prev => ({
                        ...prev,
                        articulos: [...prev.articulos, { codigoLinea: '', codigoArticulo: '', descripcion: '', marca: '', udm: '', pedido: 0, servido: '', precioEur: 0 }]
                      }));
                    }
                  }}
                  className="bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 rounded shadow-sm w-4 h-4 flex items-center justify-center text-xs font-bold leading-none cursor-pointer"
                  title="Añadir celda para artículo"
                >
                  +
                </button>
                {riuData.articulos.length > 1 && (
                  <button
                    onClick={() => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          articulos: prev.articulos.slice(0, -1)
                        }));
                      }
                    }}
                    className="bg-white border text-stone-400 hover:bg-stone-50 rounded shadow-sm w-4 h-4 flex items-center justify-center text-[10px] font-bold leading-none cursor-pointer"
                    title="Eliminar última celda"
                  >
                    -
                  </button>
                )}
              </div>

              {/* INLINE EDITS FOR ENVASES ROWS (SERVIDO & DEVUELTO) */}
              {riuData.envases.map((env, index) => {
                const envYOffset = envStartY + (index + 1) * 16.2;
                const topPct = (envYOffset / 841.89) * 100;

                return (
                  <React.Fragment key={`env-canvas-${index}`}>
                    {/* Servido Envase */}
                    <input
                      type="text"
                      value={env.servido}
                      onChange={(e) => {
                        if (setRiuData) {
                          setRiuData(prev => {
                            const list = [...prev.envases];
                            list[index] = { ...list[index], servido: e.target.value };
                            return { ...prev, envases: list };
                          });
                        }
                      }}
                      className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-center border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all pointer-events-auto"
                      style={{
                        left: '71.4%',
                        top: `${topPct}%`,
                        width: '5.0%',
                        height: '1.8%',
                      }}
                      title={`Envase fila ${index + 1}`}
                      placeholder="-"
                    />
                    
                    {/* Devuelto Envase */}
                    <input
                      type="text"
                      value={env.devuelto}
                      onChange={(e) => {
                        if (setRiuData) {
                          setRiuData(prev => {
                            const list = [...prev.envases];
                            list[index] = { ...list[index], devuelto: e.target.value };
                            return { ...prev, envases: list };
                          });
                        }
                      }}
                      className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-center border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all pointer-events-auto"
                      style={{
                        left: '79.3%',
                        top: `${topPct}%`,
                        width: '5.0%',
                        height: '1.8%',
                      }}
                      title={`Envase Devuelto fila ${index + 1}`}
                      placeholder="-"
                    />
                  </React.Fragment>
                );
              })}

              {/* DYNAMIC ROW CONTROL FOR ENVASES */}
              <div 
                className="absolute flex flex-col gap-1 z-50 pointer-events-auto"
                style={{
                  left: '85.5%',
                  top: `${((envStartY + 16.2) / 841.89) * 100}%`,
                }}
              >
                <button
                  onClick={() => {
                    if (setRiuData) {
                      setRiuData(prev => ({
                        ...prev,
                        envases: [...prev.envases, { codigoLinea: '', codigoArticulo: '', descripcion: '', marca: '', udm: '', servido: '', devuelto: '', precioEur: 0 }]
                      }));
                    }
                  }}
                  className="bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 rounded shadow-sm w-4 h-4 flex items-center justify-center text-xs font-bold leading-none cursor-pointer"
                  title="Añadir fila de envase"
                >
                  +
                </button>
                {riuData.envases.length > 1 && (
                  <button
                    onClick={() => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          envases: prev.envases.slice(0, -1)
                        }));
                      }
                    }}
                    className="bg-white border text-stone-400 hover:bg-stone-50 rounded shadow-sm w-4 h-4 flex items-center justify-center text-[10px] font-bold leading-none cursor-pointer"
                    title="Eliminar última fila de envase"
                  >
                    -
                  </button>
                )}
              </div>

              {/* COMENTARIO INPUT OVERLAY */}
              <input
                type="text"
                value={riuData.comentario}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({ ...prev, comentario: e.target.value }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-bold text-left px-1 border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-xs p-0 transition-all"
                style={{
                  left: '17.6%',
                  top: `${(commentYOffset / 841.89) * 100}%`,
                  width: '76.8%',
                  height: '2.1%',
                }}
                title="Comentario del Albarán"
                placeholder="Introducir comentarios..."
              />

              {/* CONTROL DE ENTREGA HOUR */}
              <input
                type="text"
                value={riuData.controlEntrega.hora}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, hora: e.target.value }
                    }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-left px-1 border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all"
                style={{
                  left: '11.4%',
                  top: `${((commentYOffset + 50) / 841.89) * 100}%`,
                  width: '24.0%',
                  height: '1.9%',
                }}
                title="Hora de entrega controlada"
                placeholder="09:00"
              />

              {/* NOMBRE QUIEN RECIBE */}
              <input
                type="text"
                value={riuData.controlEntrega.quienRecibe}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, quienRecibe: e.target.value }
                    }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-left px-1 border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all"
                style={{
                  left: '5.9%',
                  top: `${((commentYOffset + 74) / 841.89) * 100}%`,
                  width: '32.0%',
                  height: '1.9%',
                }}
                title="Nombre del receptor (SR.)"
                placeholder="..."
              />

              {/* NOMBRE QUIEN ENTREGA */}
              <input
                type="text"
                value={riuData.controlEntrega.quienEntrega}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, quienEntrega: e.target.value }
                    }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-left px-1 border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all"
                style={{
                  left: '5.9%',
                  top: `${((commentYOffset + 98) / 841.89) * 100}%`,
                  width: '32.0%',
                  height: '1.9%',
                }}
                title="Nombre de quién entrega (SR.)"
                placeholder="..."
              />

              {/* VERIFICATION CHECKBOX: TOTAL */}
              <div 
                onClick={() => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'total' }
                    }));
                  }
                }}
                className="absolute border border-rose-450 bg-transparent hover:bg-rose-50 cursor-pointer rounded-none flex items-center justify-center font-bold text-rose-650 text-[12px]"
                style={{
                  left: '64.3%',
                  top: `${((commentYOffset + 50) / 841.89) * 100}%`,
                  width: '2.5%',
                  height: '1.7%',
                }}
                title="Verificación de mercancía: TOTAL"
              >
                {riuData.controlEntrega.mercanciaVerificada === 'total' ? 'X' : ''}
              </div>

              {/* VERIFICATION CHECKBOX: PARCIAL */}
              <div 
                onClick={() => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'parcial' }
                    }));
                  }
                }}
                className="absolute border border-rose-450 bg-transparent hover:bg-rose-50 cursor-pointer rounded-none flex items-center justify-center font-bold text-rose-650 text-[12px]"
                style={{
                  left: '64.3%',
                  top: `${((commentYOffset + 62) / 841.89) * 100}%`,
                  width: '2.5%',
                  height: '1.7%',
                }}
                title="Verificación de mercancía: PARCIAL"
              >
                {riuData.controlEntrega.mercanciaVerificada === 'parcial' ? 'X' : ''}
              </div>

              {/* PARCIAL PERCENTAGE INPUT (CONDITIONAL DISPLAY) */}
              {riuData.controlEntrega.mercanciaVerificada === 'parcial' && (
                <input
                  type="text"
                  value={riuData.controlEntrega.parcialPorcentaje}
                  onChange={(e) => {
                    if (setRiuData) {
                      setRiuData(prev => ({
                        ...prev,
                        controlEntrega: { ...prev.controlEntrega, parcialPorcentaje: e.target.value }
                      }));
                    }
                  }}
                  className="absolute bg-rose-50/70 text-rose-700 font-bold text-center border-b border-dashed border-rose-400 rounded-none outline-none text-[10px] p-0"
                  style={{
                    left: '70.5%',
                    top: `${((commentYOffset + 62) / 841.89) * 100}%`,
                    width: '6.0%',
                    height: '1.7%',
                  }}
                  placeholder="%"
                  title="Porcentaje de mercancía verificada"
                />
              )}

              {/* VERIFICATION CHECKBOX: NADA */}
              <div 
                onClick={() => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'nada' }
                    }));
                  }
                }}
                className="absolute border border-rose-450 bg-transparent hover:bg-rose-50 cursor-pointer rounded-none flex items-center justify-center font-bold text-rose-650 text-[12px]"
                style={{
                  left: '64.3%',
                  top: `${((commentYOffset + 74) / 841.89) * 100}%`,
                  width: '2.5%',
                  height: '1.7%',
                }}
                title="Verificación de mercancía: NADA"
              >
                {riuData.controlEntrega.mercanciaVerificada === 'nada' ? 'X' : ''}
              </div>

              {/* AUSENCIA RECEPTOR */}
              <input
                type="text"
                value={riuData.controlEntrega.ausenciaReceptor}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({
                      ...prev,
                      controlEntrega: { ...prev.controlEntrega, ausenciaReceptor: e.target.value }
                    }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 text-rose-600 font-mono font-bold text-left px-1 border-b border-dashed border-rose-300 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all"
                style={{
                  left: '50.0%',
                  top: `${((commentYOffset + 98) / 841.89) * 100}%`,
                  width: '45.0%',
                  height: '1.9%',
                }}
                title="Control de entrega para ausencia de receptor"
                placeholder="..."
              />

              {/* NO PEDIDO HEADERS */}
              <input
                type="text"
                value={riuData.noPedido}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({ ...prev, noPedido: e.target.value }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/30 focus:bg-rose-50/80 text-slate-900 font-mono font-bold text-right border-b border-dashed border-gray-400 focus:border-rose-550 rounded-none outline-none text-[10px] p-0"
                style={{
                  left: '73.0%',
                  top: '9.3%',
                  width: '21.0%',
                  height: '1.7%',
                }}
              />
              {/* FECHA PEDIDO HEADER */}
              <input
                type="text"
                value={riuData.fechaPedido}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({ ...prev, fechaPedido: e.target.value }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/30 focus:bg-rose-50/80 text-slate-800 font-mono text-right border-b border-dashed border-gray-400 focus:border-rose-550 rounded-none outline-none text-[10px] p-0"
                style={{
                  left: '73.0%',
                  top: '10.8%',
                  width: '21.0%',
                  height: '1.7%',
                }}
              />
              {/* FECHA PREVISTA HEADER */}
              <input
                type="text"
                value={riuData.fechaPrevista}
                onChange={(e) => {
                  if (setRiuData) {
                    setRiuData(prev => ({ ...prev, fechaPrevista: e.target.value }));
                  }
                }}
                className="absolute bg-transparent hover:bg-rose-50/30 focus:bg-rose-50/80 text-slate-800 font-mono text-right border-b border-dashed border-gray-400 focus:border-rose-550 rounded-none outline-none text-[10px] p-0"
                style={{
                  left: '73.0%',
                  top: '12.2%',
                  width: '21.0%',
                  height: '1.7%',
                }}
              />

            </div>
          ) : (
            // Custom designed template overlay mapping over actual rendered PDF!
            <div className="absolute inset-0 z-10 p-0 text-slate-900">
              {customTemplate.fields.map((field) => {
                const isSelected = selectedFieldId === field.id;
                const value = filledValues[field.id];
                
                return (
                  <div
                    key={field.id}
                    draggable={designMode}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', JSON.stringify({ id: field.id }));
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (setSelectedFieldId) setSelectedFieldId(field.id);
                    }}
                    className={`absolute p-0.5 text-xs select-none rounded group transition-all duration-150 ${
                      designMode 
                        ? isSelected
                          ? 'bg-amber-500/30 ring-2 ring-amber-500 z-30 text-amber-900 border border-amber-600'
                          : 'bg-indigo-500/20 hover:bg-indigo-500/40 border border-dashed border-indigo-400 z-20 text-indigo-900'
                        : 'bg-transparent z-10'
                    }`}
                    style={{
                      left: `${field.x}%`,
                      top: `${field.y}%`,
                      fontSize: `${field.fontSize || 10}px`,
                      color: field.color || '#1e293b',
                      fontWeight: field.fontStyle === 'bold' ? 'bold' : 'normal',
                      fontFamily: field.fontStyle === 'monospace' ? 'monospace' : 'sans-serif',
                    }}
                  >
                    {designMode && (
                      <span className="absolute -top-4 left-0 bg-slate-800 text-white text-[9px] px-1 rounded shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-40">
                        {field.name}
                      </span>
                    )}

                    {field.type === 'checkbox' ? (
                      <input
                        type="checkbox"
                        checked={value === true || value === 'true'}
                        onChange={(e) => {
                          if (setFilledValues) {
                            setFilledValues(prev => ({ ...prev, [field.id]: e.target.checked }));
                          }
                        }}
                        className="w-4 h-4 cursor-pointer inline-block border border-gray-400"
                      />
                    ) : (
                      <input
                        type="text"
                        value={value !== undefined ? String(value) : ''}
                        placeholder={field.name}
                        onChange={(e) => {
                          if (setFilledValues) {
                            setFilledValues(prev => ({ ...prev, [field.id]: e.target.value }));
                          }
                        }}
                        className="bg-rose-50/20 hover:bg-rose-50/50 focus:bg-white border border-dashed border-rose-350 focus:border-rose-450 focus:ring-1 focus:ring-rose-450 outline-none p-0.5 rounded leading-none text-center inline-block"
                        style={{
                          fontSize: `${field.fontSize || 10}px`,
                          color: field.color || '#1e293b',
                          fontWeight: field.fontStyle === 'bold' ? 'bold' : 'normal',
                          fontFamily: field.fontStyle === 'monospace' ? 'monospace' : 'sans-serif',
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW MODE 2: CUSTOM DESIGNED WITHOUT HIGH-FIDELITY ORIGINAL PDF WORKFLOW
  // -------------------------------------------------------------
  if (!isRiuTemplate && customTemplate) {
    return (
      <div 
        id="document-preview-container"
        className="relative bg-white border border-gray-200 shadow-lg rounded-xl overflow-hidden aspect-[1/1.41] w-full max-w-2xl mx-auto"
      >
        <div className="absolute top-2 left-2 z-10 flex gap-2">
          <span className="bg-amber-100 text-amber-800 text-xs px-2 py-1 rounded font-medium flex items-center gap-1 shadow-sm">
            <FileText className="w-3 h-3" />
            {customTemplate.name || 'Plantilla Personalizada'}
          </span>
          {designMode && (
            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded font-medium animate-pulse shadow-sm">
              Modo Diseño: Arrastra campos
            </span>
          )}
        </div>

        <div 
          className="relative w-full h-full bg-slate-50 transition-colors"
          onDragOver={handleDragOver}
          onDrop={(e) => {
            const container = e.currentTarget.getBoundingClientRect();
            handleDrop(e, container);
          }}
          style={{
            backgroundImage: templateImage ? `url(${templateImage})` : 'none',
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
          }}
        >
          {!templateImage && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center text-gray-400">
              <div className="p-4 bg-gray-100 rounded-full border border-dashed border-gray-300 mb-2">
                <FileText className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-600">No hay PDF/Imagen de fondo</p>
              <p className="text-xs text-gray-400 mt-1 max-w-[240px]">
                Sube tu albarán original arriba con el botón "Subir Albarán Original" o introduce una plantilla.
              </p>
            </div>
          )}

          {customTemplate.fields.map((field) => {
            const isSelected = selectedFieldId === field.id;
            const value = filledValues[field.id];
            
            return (
              <div
                key={field.id}
                draggable={designMode}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', JSON.stringify({ id: field.id }));
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (setSelectedFieldId) setSelectedFieldId(field.id);
                }}
                className={`absolute p-1 text-xs cursor-pointer select-none rounded group transition-all duration-150 ${
                  designMode 
                    ? isSelected
                      ? 'bg-amber-500/30 ring-2 ring-amber-500 z-30 text-amber-900 border border-amber-600'
                      : 'bg-indigo-500/20 hover:bg-indigo-500/40 border border-dashed border-indigo-400 z-20 text-indigo-900'
                    : 'bg-transparent z-10'
                }`}
                style={{
                  left: `${field.x}%`,
                  top: `${field.y}%`,
                  fontSize: `${field.fontSize || 10}px`,
                  color: field.color || '#1e293b',
                  fontWeight: field.fontStyle === 'bold' ? 'bold' : 'normal',
                  fontFamily: field.fontStyle === 'monospace' ? 'monospace' : 'sans-serif',
                }}
              >
                {designMode && (
                  <span className="absolute -top-4 left-0 bg-slate-800 text-white text-[9px] px-1 rounded shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-40">
                    {field.name} ({field.x}%, {field.y}%)
                  </span>
                )}

                {field.type === 'checkbox' ? (
                  <input
                    type="checkbox"
                    checked={value === true || value === 'true'}
                    onChange={(e) => {
                      if (setFilledValues) {
                        setFilledValues(prev => ({ ...prev, [field.id]: e.target.checked }));
                      }
                    }}
                    className="w-4 h-4 cursor-pointer"
                  />
                ) : (
                  <input
                    type="text"
                    value={value !== undefined ? String(value) : ''}
                    placeholder={`[${field.name}]`}
                    onChange={(e) => {
                      if (setFilledValues) {
                        setFilledValues(prev => ({ ...prev, [field.id]: e.target.value }));
                      }
                    }}
                    className="bg-amber-50/70 focus:bg-white text-center border border-dashed border-indigo-300 focus:border-indigo-500 p-0.5 rounded leading-none text-amber-950 font-medium outline-none"
                    style={{
                      fontSize: `${field.fontSize || 10}px`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW MODE 3: HIGH FIDELITY HTML SIMULATOR PREVIEW INLINE EDITABLE
  // -------------------------------------------------------------
  return (
    <div 
      id="document-preview-container"
      className="bg-white border border-stone-400 shadow-2xl rounded-none p-10 max-w-3xl mx-auto font-sans text-gray-900 aspect-[1/1.41] w-full"
    >
      <div className="flex flex-col justify-between h-full">
        
        {/* Title Section */}
        <div className="text-center relative mb-6">
          <div className="border-b border-stone-800 absolute top-1/2 left-10 right-10 -z-10"></div>
          <span className="bg-white px-4 text-xs font-semibold text-stone-900">
            PEDIDO / ALBARAN RIU
          </span>
        </div>

        {/* Address Fields & Document Metadata Row */}
        <div className="grid grid-cols-12 gap-3 mb-6">
          
          {/* Senders Left Column (PEDIDO A / DE) */}
          <div className="col-span-7 space-y-4 text-[10.5px] text-stone-800">
            <div>
              <span className="font-normal text-stone-900">PEDIDO A:</span>{' '}
              <span className="font-mono text-stone-900">{riuData.pedidoA.nombre}</span>
              <div className="pl-14 text-stone-900 space-y-0 font-sans mt-0.5">
                <p className="flex items-center gap-1">
                  <span className="font-normal">Dir.:</span>{' '}
                  <span className="font-mono">{riuData.pedidoA.direccion}</span>
                </p>
                <p className="flex items-center gap-1">
                  <span className="font-normal">Tlf.:</span>{' '}
                  <span className="font-mono">{riuData.pedidoA.tlf}</span>
                </p>
                <p className="flex items-center gap-1">
                  <span className="font-normal">Fax:</span>{' '}
                  <span className="font-mono"></span>
                </p>
              </div>
            </div>

            <div className="pt-2">
              <span className="font-normal text-stone-900">DE:</span>
              <span className="font-mono text-stone-900">{riuData.de.empresa}</span>
              <div className="text-stone-900 space-y-0 mt-0.5 font-mono">
                <p>{riuData.de.departamento}</p>
                <p className="font-sans">Tlf.: 971266300</p>
              </div>
            </div>
          </div>

          {/* Metadata Column */}
          <div className="col-span-5 text-[10px] flex flex-col items-end space-y-0.5 font-sans justify-start pt-1 pl-4">
            <div className="flex justify-between w-full max-w-[210px] items-center">
              <span className="font-normal text-stone-900">Página:</span>
              <span className="font-mono text-stone-900">{riuData.pagina}</span>
            </div>
            
            <div className="flex justify-between w-full max-w-[210px] items-center">
              <span className="font-normal text-stone-900">Nº Pedido:</span>
              <span className="font-mono text-stone-900">{riuData.noPedido}</span>
            </div>

            <div className="flex justify-between w-full max-w-[210px] items-center">
              <span className="font-normal text-stone-900">Fecha Pedido:</span>
              <span className="font-mono text-stone-900">{riuData.fechaPedido}</span>
            </div>

            <div className="flex justify-between w-full max-w-[210px] items-center">
              <span className="font-normal text-stone-900">Fecha Prevista:</span>
              <span className="font-mono text-stone-900">{riuData.fechaPrevista}</span>
            </div>

            <div className="flex justify-between w-full max-w-[210px] pt-8 items-center">
              <span className="font-normal text-stone-900">Fecha entrega</span>
              <div className="flex-1 flex justify-end gap-1 items-end">
                <input
                  type="text"
                  value={riuData.fechaEntrega}
                  onChange={(e) => {
                    if (setRiuData) {
                      setRiuData(prev => ({ ...prev, fechaEntrega: e.target.value }));
                    }
                  }}
                  className="font-mono text-rose-655 bg-transparent hover:bg-rose-50/50 text-center w-[90px] outline-none text-[10px] border-b border-rose-400 focus:border-rose-550 rounded-none leading-none pt-2"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Main Items Table */}
        <div className="overflow-x-auto mb-3">
          <table className="w-full text-left border-collapse text-[10px] border border-stone-900">
            <thead>
              <tr className="bg-transparent text-stone-950 border-b border-stone-900 text-[8px] tracking-tight text-center align-bottom h-10">
                <th className="p-1 border-r border-stone-900 font-normal leading-tight">CODIGO<br/>LINEA<br/>ARTICULO</th>
                <th className="p-1 border-r border-stone-900 font-normal leading-tight">CODIGO<br/>ARTICULO<br/>PROVEEDOR</th>
                <th className="p-1 border-r border-stone-900 font-normal text-left pl-2 align-bottom">DESCRIPCION</th>
                <th className="p-1 border-r border-stone-900 font-normal align-bottom">MARCA</th>
                <th className="p-1 border-r border-stone-900 font-normal align-bottom">UDM</th>
                <th className="p-1 border-r border-stone-900 font-normal align-bottom">PEDIDO</th>
                <th className="p-1 border-r border-stone-900 font-normal text-rose-800 align-bottom">SERVIDO</th>
                <th className="p-1 border-r border-stone-900 font-normal align-bottom">PRECIO EUR</th>
                <th className="p-1 font-normal text-rose-800 align-bottom leading-tight">TOTAL<br/>SERVIDO</th>
              </tr>
            </thead>
            <tbody>
              {riuData.articulos.map((art, index) => {
                const isFilled = art.servido !== '';
                const valServido = isFilled ? parseFloat(art.servido) : 0;
                const itemTotal = isFilled ? valServido * art.precioEur : 0;
                
                return (
                  <tr key={index} className="border-b border-dashed border-stone-600 last:border-b-0">
                    <td className="p-1 border-r border-stone-900 text-center font-mono text-stone-700">{art.codigoLinea}</td>
                    <td className="p-1 border-r border-stone-900 text-center font-mono text-stone-500">{art.codigoArticulo}</td>
                    <td className="p-1 border-r border-stone-900 text-stone-900 pl-1.5">{art.descripcion}</td>
                    <td className="p-1 border-r border-stone-900 text-center">{art.marca}</td>
                    <td className="p-1 border-r border-stone-900 text-center">{art.udm}</td>
                    <td className="p-1 border-r border-stone-900 text-right pr-1 font-mono text-stone-500">{art.pedido}</td>
                    
                    {/* INLINE EDIT SERVIDO */}
                    <td className="p-0.5 border-r border-stone-900 text-center">
                      <input
                        type="text"
                        value={art.servido}
                        onChange={(e) => {
                          if (setRiuData) {
                            setRiuData(prev => {
                              const list = [...prev.articulos];
                              list[index] = { ...list[index], servido: e.target.value };
                              return { ...prev, articulos: list };
                            });
                          }
                        }}
                        className="w-full bg-transparent hover:bg-rose-50/50 text-center font-mono font-bold text-rose-600 border-0 outline-none p-0.5 text-xs rounded-none"
                        placeholder="-"
                      />
                    </td>

                    <td className="p-1 border-r border-stone-900 text-right pr-1 font-mono text-stone-600">{art.precioEur.toFixed(2)}</td>
                    <td className="p-1 text-right font-mono text-rose-700 pr-2">
                      {isFilled ? itemTotal.toFixed(2) : <span className="text-stone-300">-</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Grand Total Row */}
        <div className="flex justify-end mb-4">
          <div className="flex items-center gap-2 border border-stone-900 p-1 px-3 text-[10px] min-w-[180px]">
            <span className="font-normal text-stone-950">IMPORTE TOTAL:</span>
            <span className="flex-1 text-right text-rose-600">
              {totalImporte.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Envases Box Section */}
        <div className="text-center font-normal text-stone-905 text-[10px] tracking-wider mb-2">
          ENVASES
        </div>
        
        <div className="border border-stone-900 overflow-hidden mb-3">
          <table className="w-full text-left border-collapse text-[10px]">
            <thead>
              <tr className="border-b border-stone-900 text-center font-normal text-stone-950 align-bottom h-10 tracking-tight text-[8px]">
                <th className="p-1 border-r border-stone-900 leading-tight">CODIGO<br/>LINEA<br/>ARTICULO</th>
                <th className="p-1 border-r border-stone-900 leading-tight">CODIGO<br/>ARTICULO<br/>PROVEEDOR</th>
                <th className="p-1 border-r border-stone-900 text-left pl-2 align-bottom">DESCRIPCION</th>
                <th className="p-1 border-r border-stone-900 align-bottom">MARCA</th>
                <th className="p-1 border-r border-stone-900 align-bottom">UDM</th>
                <th className="p-1 border-r border-stone-900 text-rose-800 align-bottom">SERVIDO</th>
                <th className="p-1 border-r border-stone-900 text-rose-800 align-bottom">DEVUELTO</th>
                <th className="p-1 border-r border-stone-900 text-right pr-2 leading-tight">PRECIO<br/>EUR</th>
                <th className="p-1 text-center align-bottom">DIFERENCIA</th>
              </tr>
            </thead>
            <tbody>
              {riuData.envases.map((env, index) => {
                const checkServ = env.servido !== '';
                const checkDev = env.devuelto !== '';
                const numS = checkServ ? parseFloat(env.servido) : 0;
                const numD = checkDev ? parseFloat(env.devuelto) : 0;
                const difference = numS - numD;
                const hasEngagement = checkServ || checkDev;

                return (
                  <tr key={index} className="border-b border-dashed border-stone-600 last:border-b-0">
                    <td className="p-0.5 border-r border-stone-900 text-center font-mono text-stone-700">{env.codigoLinea}</td>
                    <td className="p-0.5 border-r border-stone-900 text-center font-mono text-stone-400">{env.codigoArticulo}</td>
                    <td className="p-0.5 border-r border-stone-900 text-stone-800 pl-1.5">{env.descripcion}</td>
                    <td className="p-0.5 border-r border-stone-900 text-center">{env.marca}</td>
                    <td className="p-0.5 border-r border-stone-900 text-center">{env.udm}</td>
                    
                    {/* Servido Envase */}
                    <td className="p-0.5 border-r border-stone-900">
                      <input
                        type="text"
                        value={env.servido}
                        onChange={(e) => {
                          if (setRiuData) {
                            setRiuData(prev => {
                              const list = [...prev.envases];
                              list[index] = { ...list[index], servido: e.target.value };
                              return { ...prev, envases: list };
                            });
                          }
                        }}
                        className="w-full bg-transparent hover:bg-rose-50/50 text-center font-mono font-bold text-rose-600 border-0 outline-none p-0.5 text-xs rounded-none"
                        placeholder="-"
                      />
                    </td>

                    {/* Devuelto Envase */}
                    <td className="p-0.5 border-r border-stone-900">
                      <input
                        type="text"
                        value={env.devuelto}
                        onChange={(e) => {
                          if (setRiuData) {
                            setRiuData(prev => {
                              const list = [...prev.envases];
                              list[index] = { ...list[index], devuelto: e.target.value };
                              return { ...prev, envases: list };
                            });
                          }
                        }}
                        className="w-full bg-transparent hover:bg-rose-50/50 text-center font-mono font-bold text-rose-600 border-0 outline-none p-0.5 text-xs rounded-none"
                        placeholder="-"
                      />
                    </td>

                    <td className="p-0.5 border-r border-stone-900 text-right font-mono text-stone-600 pr-2">{env.precioEur.toFixed(1)}</td>
                    <td className="p-0.5 text-center font-mono font-bold text-rose-800">
                      {hasEngagement ? difference : <span className="text-stone-300">-</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Comment Box */}
        <div className="border border-stone-900 p-1.5 bg-transparent text-[10px] mb-3 flex items-center gap-1.5 font-bold">
          <span className="text-stone-950 uppercase">COMENTARIO:</span>
          <input
            type="text"
            value={riuData.comentario}
            onChange={(e) => {
              if (setRiuData) {
                setRiuData(prev => ({ ...prev, comentario: e.target.value }));
              }
            }}
            className="flex-1 bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 font-mono font-bold text-rose-600 border-b border-dashed border-stone-300 p-0.5 uppercase text-xs outline-none rounded-none"
            placeholder="Introduce comentarios o instrucciones..."
          />
        </div>

        {/* Control Entrega Container */}
        <div className="border border-stone-900 p-1 flex flex-col mb-3">
          <div className="font-extrabold text-stone-950 uppercase p-1.5 text-[8.5px] tracking-wider border-b border-stone-200">
            CONTROL DE ENTREGA:
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-[10px] p-2">
            
            {/* Left side */}
            <div className="space-y-2 text-stone-800">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-stone-950">HORA:</span>
                <input
                  type="text"
                  value={riuData.controlEntrega.hora}
                  onChange={(e) => {
                    if (setRiuData) {
                      setRiuData(prev => ({
                        ...prev,
                        controlEntrega: { ...prev.controlEntrega, hora: e.target.value }
                      }));
                    }
                  }}
                  className="bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 font-mono text-rose-600 font-bold p-0.5 border-b border-dashed border-stone-300 rounded-none text-xs outline-none w-20"
                  placeholder="Hora de entrega"
                />
              </div>

              <div className="pt-1.5">
                <span className="font-bold text-stone-700 block mb-0.5">NOMBRE DE QUIEN RECIBE:</span>
                <span className="flex items-center gap-1 font-mono font-bold text-rose-650 h-5">
                  SR.{' '}
                  <input
                    type="text"
                    value={riuData.controlEntrega.quienRecibe}
                    onChange={(e) => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          controlEntrega: { ...prev.controlEntrega, quienRecibe: e.target.value }
                        }));
                      }
                    }}
                    className="flex-1 bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 p-0.5 border-b border-dashed border-stone-300 text-xs rounded-none text-rose-600 outline-none font-mono"
                    placeholder="Quien recibe"
                  />
                </span>
              </div>

              <div className="pt-1.5">
                <span className="font-bold text-stone-700 block mb-0.5">NOMBRE DE QUIEN ENTREGA:</span>
                <span className="flex items-center gap-1 font-mono font-bold text-rose-650 h-5">
                  SR.{' '}
                  <input
                    type="text"
                    value={riuData.controlEntrega.quienEntrega}
                    onChange={(e) => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          controlEntrega: { ...prev.controlEntrega, quienEntrega: e.target.value }
                        }));
                      }
                    }}
                    className="flex-1 bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 p-0.5 border-b border-dashed border-stone-300 text-xs rounded-none text-rose-600 outline-none font-mono"
                    placeholder="Quien entrega"
                  />
                </span>
              </div>
            </div>

            {/* Right side */}
            <div className="flex flex-col justify-between pl-3 border-l border-stone-300">
              <div>
                <span className="font-extrabold text-stone-950 block mb-1.5">MERCANCÍA VERIFICADA:</span>
                
                <div className="space-y-1 font-mono text-stone-700">
                  <div 
                    onClick={() => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'total' }
                        }));
                      }
                    }}
                    className="flex justify-between max-w-[200px] cursor-pointer hover:bg-rose-50/40 p-0.5"
                  >
                    <span className="font-sans text-stone-800">TOTAL:</span>
                    <span className="font-bold text-rose-600 font-mono">
                      {riuData.controlEntrega.mercanciaVerificada === 'total' ? '[ X ] VERIFICADO' : '[   ]'}
                    </span>
                  </div>

                  <div 
                    onClick={() => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'parcial' }
                        }));
                      }
                    }}
                    className="flex justify-between max-w-[200px] cursor-pointer hover:bg-rose-50/40 p-0.5 items-center"
                  >
                    <span className="font-sans text-stone-800">PARCIAL:</span>
                    <div className="flex items-center gap-1">
                      {riuData.controlEntrega.mercanciaVerificada === 'parcial' ? (
                        <>
                          <span className="font-bold text-rose-600">[ X ]</span>
                          <input
                            type="text"
                            value={riuData.controlEntrega.parcialPorcentaje}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              if (setRiuData) {
                                  setRiuData(prev => ({
                                    ...prev,
                                    controlEntrega: { ...prev.controlEntrega, parcialPorcentaje: e.target.value }
                                  }));
                              }
                            }}
                            className="w-8 bg-rose-50 text-rose-800 font-bold text-center border-b border-rose-350 text-[10px] p-0 outline-none"
                            placeholder="%"
                          />
                          <span className="text-[10px] text-rose-800 font-mono">%</span>
                        </>
                      ) : (
                        <span className="font-bold text-stone-400">[   ]</span>
                      )}
                    </div>
                  </div>

                  <div 
                    onClick={() => {
                      if (setRiuData) {
                        setRiuData(prev => ({
                          ...prev,
                          controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'nada' }
                        }));
                      }
                    }}
                    className="flex justify-between max-w-[200px] cursor-pointer hover:bg-rose-50/40 p-0.5"
                  >
                    <span className="font-sans text-stone-800">NADA:</span>
                    <span className="font-bold text-rose-600 font-mono">
                      {riuData.controlEntrega.mercanciaVerificada === 'nada' ? '[ X ] VERIFICADO' : '[   ]'}
                    </span>
                  </div>
                </div>

              </div>

              <div className="pt-1.5 border-t border-dashed border-stone-200 flex items-center gap-1">
                <span className="font-bold text-stone-700">AUSENCIA RECEPTOR:</span>
                <input
                  type="text"
                  value={riuData.controlEntrega.ausenciaReceptor}
                  onChange={(e) => {
                    if (setRiuData) {
                      setRiuData(prev => ({
                        ...prev,
                        controlEntrega: { ...prev.controlEntrega, ausenciaReceptor: e.target.value }
                      }));
                    }
                  }}
                  className="flex-1 bg-transparent hover:bg-rose-50/40 focus:bg-rose-50/80 p-0.5 border-b border-dashed border-stone-300 rounded-none text-rose-650 font-mono text-xs font-bold outline-none"
                  placeholder="Detalles..."
                />
              </div>
            </div>

          </div>
        </div>

        {/* Outer Signatures Grid Row */}
        <div className="grid grid-cols-3 border border-stone-900 text-stone-950 font-extrabold text-[8.5px] h-14 bg-white overflow-hidden uppercase font-sans">
          <div className="border-r border-stone-900 p-1.5 flex flex-col justify-between">
            <span>Sello de la Sección:</span>
            <div className="border-t border-dashed border-stone-300 w-full mb-0.5"></div>
          </div>
          <div className="border-r border-stone-900 p-1.5 flex flex-col justify-between">
            <span>Firma Grabación:</span>
            <div className="border-t border-dashed border-stone-300 w-full mb-0.5"></div>
          </div>
          <div className="p-1.5 flex flex-col justify-between">
            <span>Firma Recepción (Sr.):</span>
            <div className="border-t border-dashed border-stone-300 w-full mb-0.5"></div>
          </div>
        </div>

      </div>
    </div>
  );
}
