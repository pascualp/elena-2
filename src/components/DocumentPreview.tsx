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

  // Compute geometric layout for multi-page RIU template overlay
  const calculateGeometry = () => {
    const pages = Array(numPages || 1).fill(0).map(() => ({
      articulos: [] as { index: number; topPct: number }[],
      envases: [] as { index: number; topPct: number }[],
      totalImporte: null as { topPct: number } | null,
      comentario: null as { topPct: number } | null,
      controlEntrega: null as { topPct: number } | null,
      addArtBtn: null as { topPct: number } | null,
      addEnvBtn: null as { topPct: number } | null,
    }));

    const ensurePage = (i: number) => {
      while (pages.length <= i) {
        pages.push({ articulos: [], envases: [], totalImporte: null, comentario: null, controlEntrega: null, addArtBtn: null, addEnvBtn: null });
      }
    };

    let pIdx = 0;
    let currentYTop = 193;

    riuData.articulos.forEach((art, i) => {
      if (841.89 - currentYTop < 60) {
        pIdx++;
        currentYTop = 100;
        ensurePage(pIdx);
      }
      currentYTop += 18.2;
      pages[pIdx].articulos.push({ index: i, topPct: (currentYTop / 841.89) * 100 });
    });
    
    pages[pIdx].addArtBtn = { topPct: ((currentYTop + 18.2) / 841.89) * 100 };

    if (841.89 - currentYTop < 40) {
      pIdx++;
      currentYTop = 100;
      ensurePage(pIdx);
    }
    currentYTop += 18.2;
    pages[pIdx].totalImporte = { topPct: (currentYTop / 841.89) * 100 };

    let envYTop = currentYTop + 55;
    riuData.envases.forEach((env, i) => {
      if (841.89 - envYTop < 40) {
        pIdx++;
        envYTop = 100;
        ensurePage(pIdx);
      }
      envYTop += 16.2;
      pages[pIdx].envases.push({ index: i, topPct: (envYTop / 841.89) * 100 });
    });
    
    pages[pIdx].addEnvBtn = { topPct: ((envYTop + 16.2) / 841.89) * 100 };

    let commentYTop = envYTop + 22;
    if (841.89 - commentYTop < 120) {
      pIdx++;
      commentYTop = 120;
      ensurePage(pIdx);
    }

    pages[pIdx].comentario = { topPct: (commentYTop / 841.89) * 100 };
    pages[pIdx].controlEntrega = { topPct: (commentYTop / 841.89) * 100 };

    return pages;
  };

  const layoutPages = isRiuTemplate ? calculateGeometry() : [];
  const renderPageCount = Math.max(numPages || 1, layoutPages.length);

  // -------------------------------------------------------------
  // VIEW MODE 1: ORIGINAL PDF UPLOADED BACKGROUND & OVERLAY FIELDWRITING EDIT COMPONENT
  // -------------------------------------------------------------
  if (basePdfBuffer) {
    return (
      <div className="relative w-full max-w-2xl mx-auto flex flex-col items-center gap-6">
        {renderError && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 text-xs font-semibold rounded-lg flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            {renderError}
          </div>
        )}

        <Document
          file={pdfFile}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={
            <div className="flex items-center justify-center p-12 text-rose-700 text-xs font-bold gap-2 bg-white rounded-xl shadow-lg border border-stone-200 w-[672px] aspect-[1/1.41]">
              <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
              Cargando PDF...
            </div>
          }
        >
          {Array.from(new Array(renderPageCount), (_, pageIndex) => (
            <div 
              key={`page_overlay_${pageIndex}`}
              className="relative bg-white border border-gray-300 shadow-xl overflow-hidden aspect-[1/1.41] w-full mb-8 max-w-2xl"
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
                <Page 
                  pageNumber={Math.min(pageIndex + 1, numPages || 1)} 
                  renderTextLayer={false} 
                  renderAnnotationLayer={false}
                  width={672}
                />
              </div>

              {/* OVERLAYS */}
              <div className="absolute inset-0 z-10 p-0 text-slate-900 pointer-events-auto select-text font-sans">
                
                {/* ------------------------------------------------------- */}
                {/* ALBARÁN RIU TEMPLATE OVERLAYS (SPREAD ACROSS PAGES) */}
                {/* ------------------------------------------------------- */}
                {isRiuTemplate && layoutPages[pageIndex] && (
                  <>
                    {/* Headers (Always on Page 1) */}
                    {pageIndex === 0 && (
                      <>
                        <input type="text" value={riuData.fechaEntrega} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, fechaEntrega: e.target.value })); }} className="absolute z-50 bg-rose-50/70 hover:bg-white focus:bg-white text-rose-700 font-bold text-center border-b-2 border-rose-400 focus:border-rose-600 rounded-none outline-none text-[12px] p-0 leading-none shadow-sm focus:shadow" style={{ left: '81.5%', top: '14.5%', width: '12.8%', height: '2.4%' }} placeholder="DD/MM/AAAA" />
                        <input type="text" value={riuData.noPedido} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, noPedido: e.target.value })); }} className="absolute z-50 bg-rose-50/70 hover:bg-white focus:bg-white text-slate-900 font-mono font-bold text-right border-b border-rose-300 focus:border-rose-550 rounded-none outline-none text-[10px] p-0 shadow-sm focus:shadow" style={{ left: '73.0%', top: '9.3%', width: '21.0%', height: '1.7%' }} />
                        <input type="text" value={riuData.fechaPedido} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, fechaPedido: e.target.value })); }} className="absolute z-50 bg-rose-50/70 hover:bg-white focus:bg-white text-slate-800 font-mono text-right border-b border-rose-300 focus:border-rose-550 rounded-none outline-none text-[10px] p-0 shadow-sm focus:shadow" style={{ left: '73.0%', top: '10.8%', width: '21.0%', height: '1.7%' }} />
                        <input type="text" value={riuData.fechaPrevista} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, fechaPrevista: e.target.value })); }} className="absolute z-50 bg-rose-50/70 hover:bg-white focus:bg-white text-slate-800 font-mono text-right border-b border-rose-300 focus:border-rose-550 rounded-none outline-none text-[10px] p-0 shadow-sm focus:shadow" style={{ left: '73.0%', top: '12.2%', width: '21.0%', height: '1.7%' }} />
                      </>
                    )}

                    {/* Articulos Servido Fields */}
                    {layoutPages[pageIndex].articulos.map((art) => (
                      <input
                        key={`art-servido-${art.index}`}
                        type="text"
                        value={riuData.articulos[art.index].servido}
                        onChange={(e) => {
                          if (setRiuData) {
                            setRiuData(prev => {
                              const list = [...prev.articulos];
                              list[art.index] = { ...list[art.index], servido: e.target.value };
                              return { ...prev, articulos: list };
                            });
                          }
                        }}
                        className="absolute z-50 bg-amber-100/60 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold text-center border-b-2 border-amber-400 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all pointer-events-auto"
                        style={{ left: '78.2%', top: `${art.topPct}%`, width: '5.2%', height: '2.0%' }}
                        placeholder="..."
                      />
                    ))}

                    {/* Articulos '+' and '-' Buttons */}
                    {layoutPages[pageIndex].addArtBtn && (
                      <div className="absolute flex flex-col gap-1 z-50 pointer-events-auto" style={{ left: '85%', top: `${layoutPages[pageIndex].addArtBtn.topPct}%` }}>
                        <button onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, articulos: [...prev.articulos, { codigoLinea: '', codigoArticulo: '', descripcion: '', marca: '', udm: '', pedido: 0, servido: '', precioEur: 0 }] })); }} className="bg-white border-2 border-rose-400 text-rose-600 hover:bg-rose-50 rounded shadow-md w-5 h-5 flex items-center justify-center text-xs font-black leading-none cursor-pointer hover:scale-110 active:scale-95 transition-transform">+</button>
                        {riuData.articulos.length > 1 && (
                          <button onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, articulos: prev.articulos.slice(0, -1) })); }} className="bg-stone-50 border border-stone-300 text-stone-500 hover:bg-white rounded shadow-sm w-4 h-4 flex items-center justify-center text-[10px] font-bold leading-none cursor-pointer hover:scale-110 active:scale-95 transition-transform">-</button>
                        )}
                      </div>
                    )}

                    {/* Grand Total */}
                    {layoutPages[pageIndex].totalImporte && (
                      <div className="absolute z-50 border-2 flex items-center justify-end pr-2 text-[10px] bg-white border-rose-500 font-mono font-bold text-rose-700 shadow-sm" style={{ left: '60.5%', top: `${layoutPages[pageIndex].totalImporte.topPct}%`, width: '33.8%', height: '2.0%' }}>
                        {totalImporte.toFixed(2)} EUR
                      </div>
                    )}

                    {/* Envases Servido & Devuelto */}
                    {layoutPages[pageIndex].envases.map((env) => (
                      <React.Fragment key={`env-${env.index}`}>
                        <input
                          type="text"
                          value={riuData.envases[env.index].servido}
                          onChange={(e) => {
                            if (setRiuData) {
                              setRiuData(prev => {
                                const list = [...prev.envases];
                                list[env.index] = { ...list[env.index], servido: e.target.value };
                                return { ...prev, envases: list };
                              });
                            }
                          }}
                          className="absolute z-50 bg-amber-100/60 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold text-center border-b-2 border-amber-400 focus:border-rose-500 rounded-none outline-none text-[11px] p-0 transition-all pointer-events-auto"
                          style={{ left: '71.4%', top: `${env.topPct}%`, width: '5.0%', height: '1.8%' }}
                          placeholder="..."
                        />
                        <input
                          type="text"
                          value={riuData.envases[env.index].devuelto}
                          onChange={(e) => {
                            if (setRiuData) {
                              setRiuData(prev => {
                                const list = [...prev.envases];
                                list[env.index] = { ...list[env.index], devuelto: e.target.value };
                                return { ...prev, envases: list };
                              });
                            }
                          }}
                          className="absolute z-50 bg-cyan-100/60 focus:bg-white hover:bg-white text-cyan-800 font-mono font-bold text-center border-b-2 border-cyan-400 focus:border-cyan-600 rounded-none outline-none text-[11px] p-0 transition-all pointer-events-auto"
                          style={{ left: '79.3%', top: `${env.topPct}%`, width: '5.0%', height: '1.8%' }}
                          placeholder="..."
                        />
                      </React.Fragment>
                    ))}

                    {/* Envases '+' and '-' Buttons */}
                    {layoutPages[pageIndex].addEnvBtn && (
                      <div className="absolute flex flex-col gap-1 z-50 pointer-events-auto" style={{ left: '85.5%', top: `${layoutPages[pageIndex].addEnvBtn.topPct}%` }}>
                        <button onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, envases: [...prev.envases, { codigoLinea: '', codigoArticulo: '', descripcion: '', marca: '', udm: '', servido: '', devuelto: '', precioEur: 0 }] })); }} className="bg-white border-2 border-rose-400 text-rose-600 hover:bg-rose-50 rounded shadow-md w-5 h-5 flex items-center justify-center text-xs font-black leading-none cursor-pointer hover:scale-110 active:scale-95 transition-transform">+</button>
                        {riuData.envases.length > 1 && (
                          <button onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, envases: prev.envases.slice(0, -1) })); }} className="bg-stone-50 border border-stone-300 text-stone-500 hover:bg-white rounded shadow-sm w-4 h-4 flex items-center justify-center text-[10px] font-bold leading-none cursor-pointer hover:scale-110 active:scale-95 transition-transform">-</button>
                        )}
                      </div>
                    )}

                    {/* Comentario & Control Entrega Block */}
                    {layoutPages[pageIndex].comentario && (
                      <>
                        <input
                          type="text"
                          value={riuData.comentario}
                          onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, comentario: e.target.value })); }}
                          className="absolute z-50 bg-rose-50/70 focus:bg-white hover:bg-white text-rose-700 font-bold text-left px-1 border border-rose-300 focus:border-rose-500 rounded outline-none text-xs p-1 transition-all"
                          style={{ left: '17.6%', top: `${layoutPages[pageIndex].comentario.topPct}%`, width: '76.8%', height: '2.1%' }}
                          placeholder="Introducir comentarios..."
                        />
                        <input
                          type="text"
                          value={riuData.controlEntrega.hora}
                          onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, hora: e.target.value } })); }}
                          className="absolute z-50 bg-rose-50/70 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold px-1 border border-rose-300 rounded outline-none text-[11px] p-0 transition-all"
                          style={{ left: '11.4%', top: `${layoutPages[pageIndex].comentario.topPct + 50/841.89 * 100}%`, width: '24.0%', height: '1.9%' }}
                          placeholder="09:00"
                        />
                        <input
                          type="text"
                          value={riuData.controlEntrega.quienRecibe}
                          onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, quienRecibe: e.target.value } })); }}
                          className="absolute z-50 bg-rose-50/70 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold px-1 border border-rose-300 rounded outline-none text-[11px] p-0 transition-all"
                          style={{ left: '10.9%', top: `${layoutPages[pageIndex].comentario.topPct + 74/841.89 * 100}%`, width: '32.0%', height: '1.9%' }}
                          placeholder="..."
                        />
                        <input
                          type="text"
                          value={riuData.controlEntrega.quienEntrega}
                          onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, quienEntrega: e.target.value } })); }}
                          className="absolute z-50 bg-rose-50/70 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold px-1 border border-rose-300 rounded outline-none text-[11px] p-0 transition-all"
                          style={{ left: '10.9%', top: `${layoutPages[pageIndex].comentario.topPct + 98/841.89 * 100}%`, width: '32.0%', height: '1.9%' }}
                          placeholder="..."
                        />
                        <div onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'total' } })); }} className="absolute z-50 border-2 border-rose-400 bg-white hover:bg-rose-50 cursor-pointer flex items-center justify-center font-extrabold text-rose-600 text-[12px] shadow-sm active:scale-95 transition-all" style={{ left: '64.3%', top: `${layoutPages[pageIndex].comentario.topPct + 49/841.89 * 100}%`, width: '2.5%', height: '1.8%' }}>{riuData.controlEntrega.mercanciaVerificada === 'total' ? 'X' : ''}</div>
                        <div onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'parcial' } })); }} className="absolute z-50 border-2 border-rose-400 bg-white hover:bg-rose-50 cursor-pointer flex items-center justify-center font-extrabold text-rose-600 text-[12px] shadow-sm active:scale-95 transition-all" style={{ left: '64.3%', top: `${layoutPages[pageIndex].comentario.topPct + 62/841.89 * 100}%`, width: '2.5%', height: '1.8%' }}>{riuData.controlEntrega.mercanciaVerificada === 'parcial' ? 'X' : ''}</div>
                        {riuData.controlEntrega.mercanciaVerificada === 'parcial' && (
                          <input type="text" value={riuData.controlEntrega.parcialPorcentaje} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, parcialPorcentaje: e.target.value } })); }} className="absolute z-50 bg-rose-50 focus:bg-white text-rose-700 font-bold text-center border-2 border-rose-400 outline-none text-[10px] p-0 shadow-sm rounded" style={{ left: '70.5%', top: `${layoutPages[pageIndex].comentario.topPct + 62/841.89 * 100}%`, width: '6.0%', height: '1.7%' }} placeholder="%" />
                        )}
                        <div onClick={() => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, mercanciaVerificada: 'nada' } })); }} className="absolute z-50 border-2 border-rose-400 bg-white hover:bg-rose-50 cursor-pointer flex items-center justify-center font-extrabold text-rose-600 text-[12px] shadow-sm active:scale-95 transition-all" style={{ left: '64.3%', top: `${layoutPages[pageIndex].comentario.topPct + 74/841.89 * 100}%`, width: '2.5%', height: '1.8%' }}>{riuData.controlEntrega.mercanciaVerificada === 'nada' ? 'X' : ''}</div>
                        <input type="text" value={riuData.controlEntrega.ausenciaReceptor} onChange={(e) => { if (setRiuData) setRiuData(prev => ({ ...prev, controlEntrega: { ...prev.controlEntrega, ausenciaReceptor: e.target.value } })); }} className="absolute z-50 bg-rose-50/70 focus:bg-white hover:bg-white text-rose-700 font-mono font-bold px-1 border border-rose-300 rounded outline-none text-[11px] p-0 transition-all" style={{ left: '50.0%', top: `${layoutPages[pageIndex].comentario.topPct + 98/841.89 * 100}%`, width: '45.0%', height: '1.9%' }} placeholder="..." />
                      </>
                    )}
                  </>
                )}

                {/* ------------------------------------------------------- */}
                {/* CUSTOM USER TEMPLATE OVERLAYS (Only on Page 1 for now) */}
                {/* ------------------------------------------------------- */}
                {!isRiuTemplate && pageIndex === 0 && customTemplate?.fields.map((field) => {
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
            </div>
          ))}
        </Document>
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

  return null;
}
