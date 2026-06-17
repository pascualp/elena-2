import React, { useState, useEffect } from 'react';
import { AlbaranRiuData, PDFTemplate, FilledValues } from './types';
import { 
  generateRiuPdfFromScratch, 
  generateOverlayPdf,
  generateRiuPdfOverlay
} from './lib/pdfUtils';
import FormFiller from './components/FormFiller';
import DocumentPreview from './components/DocumentPreview';
import TemplateDesigner from './components/TemplateDesigner';
import { 
  Download, 
  Settings, 
  PenTool, 
  Upload, 
  Sparkles, 
  RefreshCw, 
  Info, 
  FileCheck, 
  Heart,
  Plus,
  ArrowRight,
  ChevronRight,
  FileText,
  AlertCircle
} from 'lucide-react';

const LOCAL_STORAGE_KEY_TEMPLATES = 'pdf_app_templates';
const LOCAL_STORAGE_KEY_VALUES = 'pdf_app_values';
const LOCAL_STORAGE_KEY_RIU = 'pdf_app_riu_data';
const LOCAL_STORAGE_KEY_BG = 'pdf_app_bg_image';

// IndexedDB Helper Functions to store PDF buffers safely on client browser
const DB_NAME = 'pdf_editor_db';
const DB_VERSION = 1;
const STORE_NAME = 'pdf_store';

function savePdfToIndexedDB(buffer: ArrayBuffer, fileName: string) {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = (e) => {
    const db = (e.target as any).result;
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME);
    }
  };
  request.onsuccess = (e) => {
    const db = (e.target as any).result;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({ buffer, fileName }, 'base_pdf');
  };
}

function deletePdfFromIndexedDB(onDone: () => void) {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onsuccess = (e) => {
    const db = (e.target as any).result;
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      onDone();
      return;
    }
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const delReq = store.delete('base_pdf');
    delReq.onsuccess = () => {
      onDone();
    };
    delReq.onerror = () => {
      onDone();
    };
  };
}

function loadPdfFromIndexedDB(onLoad: (buffer: ArrayBuffer, fileName: string) => void) {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = (e) => {
    const db = (e.target as any).result;
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME);
    }
  };
  request.onsuccess = (e) => {
    const db = (e.target as any).result;
    if (!db.objectStoreNames.contains(STORE_NAME)) return;
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get('base_pdf');
    getReq.onsuccess = () => {
      if (getReq.result) {
        onLoad(getReq.result.buffer, getReq.result.fileName);
      }
    };
  };
}

// Pre-configured default template coordinates for custom overlay reference
const DEFAULT_CUSTOM_TEMPLATE: PDFTemplate = {
  id: 'custom_1',
  name: 'Mi Factura Personalizada',
  description: 'Mapeo personalizado para facturas repetitivas',
  canvasWidth: 600,
  canvasHeight: 840,
  fields: [
    { id: 'f1', name: 'Nº Factura', type: 'text', x: 75, y: 11, fontSize: 11, color: '#dc2626', fontStyle: 'bold' },
    { id: 'f2', name: 'Fecha Pedido', type: 'date', x: 75, y: 13, fontSize: 10, color: '#000000', fontStyle: 'normal' },
    { id: 'f3', name: 'Nombre Cliente', type: 'text', x: 16, y: 15, fontSize: 10, color: '#1d4ed8', fontStyle: 'bold' },
    { id: 'f4', name: 'Observaciones', type: 'text', x: 6, y: 80, fontSize: 9, color: '#000000', fontStyle: 'normal' }
  ]
};

export default function App() {
  const [activeMode, setActiveMode] = useState<'rellenar' | 'diseñar'>('rellenar');
  const [useRiuTemplate, setUseRiuTemplate] = useState<boolean>(true);
  
  // Custom Templates database & active state
  const [customTemplates, setCustomTemplates] = useState<PDFTemplate[]>([]);
  const [activeTemplate, setActiveTemplate] = useState<PDFTemplate>(DEFAULT_CUSTOM_TEMPLATE);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  
  // Uploaded buffers for overlays
  const [basePdfBuffer, setBasePdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pdfUploadedName, setPdfUploadedName] = useState<string>('');
  const [templateImage, setTemplateImage] = useState<string | null>(null);

  // Status & Notification overlays
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Initialize the RIU specific data fields state
  const [riuData, setRiuData] = useState<AlbaranRiuData>(() => {
    // Attempt local storage recall first
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY_RIU);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback to defaults
      }
    }

    return {
      pagina: '1  /  2',
      noPedido: '26.50396.01.1-3277',
      fechaPedido: '15-JUN-26',
      fechaPrevista: '18-JUN-26',
      fechaEntrega: '18/06/2026', // Editable consegna row
      pedidoA: {
        nombre: 'Bon Any alimentació SL',
        direccion: 'PMI ATF CTO',
        tlf: '971-26-02-62',
        fax: ''
      },
      de: {
        empresa: 'RIUSA II SA ESP',
        departamento: 'RIU BRAVO - BAR',
        tlf: '971266300'
      },
      articulos: [
        { codigoLinea: '61', codigoArticulo: '60', descripcion: 'HIERBA BUENA', marca: '-', udm: 'MANOJO 200 GR', pedido: 6, servido: '', precioEur: 1.20 },
        { codigoLinea: '75', codigoArticulo: '20', descripcion: 'LIMA KG', marca: '-', udm: 'KILO', pedido: 20, servido: '', precioEur: 2.65 },
        { codigoLinea: '76', codigoArticulo: '3542', descripcion: 'LIMONES KG', marca: '-', udm: 'KILO', pedido: 40, servido: '', precioEur: 1.29 },
        { codigoLinea: '85', codigoArticulo: '3604', descripcion: 'NARANJAS KG', marca: '-', udm: 'KILO', pedido: 10, servido: '', precioEur: 1.22 }
      ],
      envases: [
        { codigoLinea: '110', codigoArticulo: 'TIPO 10', descripcion: 'ENVASE TIPO 10', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 },
        { codigoLinea: '111', codigoArticulo: 'TIPO 30', descripcion: 'ENVASE TIPO 30', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 },
        { codigoLinea: '112', codigoArticulo: 'TIPO 34', descripcion: 'ENVASE TIPO 34', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 },
        { codigoLinea: '113', codigoArticulo: 'TIPO 35', descripcion: 'ENVASE TIPO 35', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 },
        { codigoLinea: '114', codigoArticulo: 'TIPO 44', descripcion: 'ENVASE TIPO 44', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 },
        { codigoLinea: '115', codigoArticulo: 'TIPO 65', descripcion: 'ENVASE TIPO 65', marca: '-', udm: 'UNIDAD', servido: '', devuelto: '', precioEur: 4.0 }
      ],
      comentario: 'COMENTARIO: ',
      controlEntrega: {
        hora: '11:45 AM',
        quienRecibe: '',
        quienEntrega: '',
        mercanciaVerificada: 'total',
        parcialPorcentaje: '100',
        ausenciaReceptor: ''
      }
    };
  });

  // User input text mappings for custom templates state
  const [filledValues, setFilledValues] = useState<FilledValues>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY_VALUES);
    return saved ? JSON.parse(saved) : {};
  });

  // Load physical state assets and custom templates on startup, plus IndexedDB base PDF
  useEffect(() => {
    const savedTemplates = localStorage.getItem(LOCAL_STORAGE_KEY_TEMPLATES);
    if (savedTemplates) {
      try {
        const list = JSON.parse(savedTemplates);
        setCustomTemplates(list);
        if (list.length > 0) {
          setActiveTemplate(list[0]);
        }
      } catch (e) {
        // ignore
      }
    }

    const savedBg = localStorage.getItem(LOCAL_STORAGE_KEY_BG);
    if (savedBg) {
      setTemplateImage(savedBg);
    }

    // Load PDF template dynamically from background persistence store (persistence on refreshes / Vercel container)
    loadPdfFromIndexedDB((buffer, name) => {
      setBasePdfBuffer(buffer);
      setPdfUploadedName(name);
      displayMessageNow('success', `Se ha restaurado el PDF original "${name}" guardado anteriormente.`);
    });
  }, []);

  // Save RIU data changes isomorphically
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_RIU, JSON.stringify(riuData));
  }, [riuData]);

  // Save custom values
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_VALUES, JSON.stringify(filledValues));
  }, [filledValues]);

  // Clear or dismiss alert status
  const dismissMessage = () => setStatusMessage(null);

  const displayMessageNow = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage(null);
    }, 4500);
  };

  // Base PDF Buffer file upload handler
  const handleBasePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
       displayMessageNow('error', 'Por favor selecciona únicamente archivos con terminación PDF (.pdf)');
       return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result instanceof ArrayBuffer) {
        const buffer = event.target.result;
        setBasePdfBuffer(buffer);
        setPdfUploadedName(file.name);
        savePdfToIndexedDB(buffer, file.name);
        displayMessageNow('success', `PDF Base "${file.name}" cargado con éxito. Guardado en el navegador para futuras visitas.`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Drag and Drop event helper for visually arranging markers
  const handleMoveField = (id: string, x: number, y: number) => {
    setActiveTemplate(prev => {
      const updated = {
        ...prev,
        fields: prev.fields.map(f => f.id === id ? { ...f, x, y } : f)
      };
      
      // Sync into current lists
      setCustomTemplates(current => current.map(t => t.id === prev.id ? updated : t));
      return updated;
    });
  };

  // Save changes of custom templates
  const handleSaveActiveTemplate = () => {
    setCustomTemplates(prev => {
      const list = prev.map(t => t.id === activeTemplate.id ? activeTemplate : t);
      // checkIfNew
      const exists = prev.some(t => t.id === activeTemplate.id);
      const updatedList = exists ? list : [...prev, activeTemplate];
      localStorage.setItem(LOCAL_STORAGE_KEY_TEMPLATES, JSON.stringify(updatedList));
      return updatedList;
    });

    if (templateImage) {
      localStorage.setItem(LOCAL_STORAGE_KEY_BG, templateImage);
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY_BG);
    }

    displayMessageNow('success', `La plantilla "${activeTemplate.name}" y sus coordenadas han sido guardadas.`);
  };

  // Select different template dropdown
  const handleSelectTemplate = (id: string) => {
    if (id === 'riu_default') {
      setUseRiuTemplate(true);
    } else {
      setUseRiuTemplate(false);
      const found = customTemplates.find(t => t.id === id);
      if (found) {
        setActiveTemplate(found);
      } else if (id === DEFAULT_CUSTOM_TEMPLATE.id) {
        setActiveTemplate(DEFAULT_CUSTOM_TEMPLATE);
      }
    }
  };

  // Switch template to new blank slot
  const createNewTemplate = () => {
    const name = prompt('Introduce el nombre de la nueva plantilla:', 'Mi Albarán Personalizado');
    if (!name) return;

    const newT: PDFTemplate = {
      id: `template_${Date.now()}`,
      name,
      description: 'Plantilla mapeada en tiempo real',
      canvasWidth: 600,
      canvasHeight: 840,
      fields: []
    };

    setCustomTemplates(prev => {
      const updated = [...prev, newT];
      localStorage.setItem(LOCAL_STORAGE_KEY_TEMPLATES, JSON.stringify(updated));
      return updated;
    });
    setActiveTemplate(newT);
    setUseRiuTemplate(false);
    setActiveMode('diseñar');
    displayMessageNow('success', `Plantilla "${name}" creada. ¡Sube un fondo y añade campos!`);
  };

  // Run generation logic triggers
  const handleDownloadPDF = async () => {
    setIsGenerating(true);
    dismissMessage();

    try {
      let pdfBytes: Uint8Array;
      let filename = 'documento-editado.pdf';

      if (useRiuTemplate) {
        // Mode 1: Vector generation or Overlay base
        if (basePdfBuffer) {
          pdfBytes = await generateRiuPdfOverlay(basePdfBuffer, riuData);
          filename = `Albaran_RIU_Editado_${riuData.noPedido || 'NUEVO'}.pdf`;
        } else {
          pdfBytes = await generateRiuPdfFromScratch(riuData);
          filename = `Pedido_Albaran_RIU_${riuData.noPedido || 'NUEVO'}.pdf`;
        }
      } else {
        // Mode 2: Custom Mapping Overlays
        if (!basePdfBuffer) {
          displayMessageNow('error', '⚠️ No has subido ningún PDF Base para la plantilla personalizada. Por favor, carga el archivo PDF original arriba a la izquierda para poder escribir encima.');
          setIsGenerating(false);
          return;
        }
        pdfBytes = await generateOverlayPdf(basePdfBuffer, activeTemplate, filledValues);
        filename = `Overlay_${activeTemplate.name.replace(/\s+/g, '_')}.pdf`;
      }

      // Download file to client browser
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      displayMessageNow('success', `¡Éxito! Tu PDF "${filename}" ha sido generado y descargado correctamente.`);
    } catch (err: any) {
      console.error(err);
      displayMessageNow('error', `Error generando el PDF: ${err.message || err}`);
    } finally {
      setIsGenerating(false);
    }
  };

  // Reset Albarán RIU data
  const handleResetRiu = () => {
    if (confirm('¿Estás seguro de que deseas empezar de cero? Esto eliminará el PDF cargado y vaciará el formulario de datos guardados.')) {
      localStorage.removeItem(LOCAL_STORAGE_KEY_RIU);
      deletePdfFromIndexedDB(() => {
        window.location.reload();
      });
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-sans flex flex-col">
      
      {/* ⚠️ NOTIFICATION ALERTS */}
      {statusMessage && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 p-4 rounded-xl shadow-xl border animate-slideIn max-w-md ${
          statusMessage.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          {statusMessage.type === 'success' ? (
            <FileCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <div className="text-xs font-semibold">{statusMessage.text}</div>
          <button 
            onClick={dismissMessage}
            className="text-[10px] uppercase font-bold text-gray-400 hover:text-gray-700 ml-1 shrink-0 p-1 rounded-md"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* TOP COMPACT BAR: Minimalist Branding & Actions */}
      <header className="bg-white border-b border-stone-250 shrink-0 py-3.5 px-6 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          
          {/* Logo & Headline */}
          <div className="flex items-center gap-2">
            <span className="text-stone-950 font-extrabold text-xs uppercase tracking-[0.2em] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse"></span>
              Albarán Riu Interactivo
            </span>
          </div>

          {/* Minimalist Controls */}
          <div className="flex items-center gap-3">
            
            {/* Cargar PDF Base */}
            <label 
              className="text-[11px] px-3 py-1.5 bg-stone-50 hover:bg-stone-200/50 border border-stone-300 text-stone-700 font-bold rounded cursor-pointer transition-colors max-w-[170px] truncate flex items-center gap-1.5" 
              title={pdfUploadedName ? `Fichero base cargado: ${pdfUploadedName}` : "Cargar archivo PDF original de Riu para rellenar de forma exacta encima"}
            >
              <Upload className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <span className="truncate">
                {pdfUploadedName ? pdfUploadedName : "Cargar PDF Base"}
              </span>
              <input 
                type="file" 
                accept=".pdf" 
                onChange={handleBasePdfUpload} 
                className="hidden" 
              />
            </label>

            {/* Template Toggle */}
            <button
              onClick={() => {
                if (useRiuTemplate) {
                  setUseRiuTemplate(false);
                  setActiveMode('diseñar');
                } else {
                  setUseRiuTemplate(true);
                  setActiveMode('rellenar');
                }
              }}
              className="text-[11px] px-2.5 py-1.5 hover:bg-indigo-50 text-indigo-600 border border-indigo-200 font-bold flex items-center gap-1 rounded cursor-pointer transition-colors"
              title="Alternar entre Albarán RIU automático y crear tu propia plantilla libre"
            >
              <PenTool className="w-3.5 h-3.5" />
              {useRiuTemplate ? 'Plantilla Libre' : 'Modo RIU'}
            </button>

            {/* Reset Form */}
            <button
              onClick={handleResetRiu}
              className="text-[11px] px-2.5 py-1.5 hover:text-rose-600 text-stone-500 font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Limpiar y restablecer el formulario del albarán"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Limpiar
            </button>

            {/* Emission Download Button */}
            <button
              onClick={handleDownloadPDF}
              disabled={isGenerating}
              className={`font-extrabold text-xs py-2 px-5 rounded flex items-center justify-center gap-1.5 active:translate-y-0.5 transition-all text-white cursor-pointer ${
                isGenerating 
                  ? 'bg-stone-400 text-stone-200 cursor-not-allowed' 
                  : 'bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-950/10'
              }`}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Generando...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Descargar PDF
                </>
              )}
            </button>
          </div>

        </div>
      </header>

      {/* CORE WRAPPER LAYOUT */}
      <main className="flex-1 bg-stone-50 shadow-inner py-8 px-4 flex justify-center items-start overflow-y-auto">
        <div className={`w-full flex gap-8 ${activeMode === 'diseñar' ? 'max-w-6xl flex-row items-start' : 'max-w-3xl flex-col'}`}>
          
          <div className="flex-1 flex flex-col gap-5 w-full min-w-0">
            {!basePdfBuffer ? (
              <div className="bg-white border-2 border-dashed border-stone-300 rounded-xl p-12 flex flex-col items-center justify-center text-center mt-10">
                <div className="bg-rose-50 text-rose-600 p-4 rounded-full mb-4">
                  <FileText className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-stone-800 mb-2">Sube un PDF Original</h2>
                <p className="text-stone-500 text-sm mb-6 max-w-md">
                  Para empezar a rellenar, por favor carga el documento PDF original (Albarán o Pedido).
                </p>
                <label className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-6 rounded-lg cursor-pointer shadow-md transition-colors flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Seleccionar PDF
                  <input 
                    type="file" 
                    accept=".pdf" 
                    onChange={handleBasePdfUpload} 
                    className="hidden" 
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="bg-white border border-stone-350 shadow-2xl rounded-none overflow-hidden select-none">
                  <DocumentPreview
                    isRiuTemplate={useRiuTemplate}
                    riuData={riuData}
                    setRiuData={setRiuData}
                    customTemplate={useRiuTemplate ? null : activeTemplate}
                    filledValues={filledValues}
                    setFilledValues={setFilledValues}
                    templateImage={templateImage}
                    basePdfBuffer={basePdfBuffer}
                    draggedFields={activeTemplate ? activeTemplate.fields : []}
                    onMoveField={handleMoveField}
                    selectedFieldId={selectedFieldId}
                    setSelectedFieldId={setSelectedFieldId}
                    designMode={activeMode === 'diseñar'}
                  />
                </div>

                <p className="text-center text-[11px] text-stone-400 font-medium mt-4">
                  💡 Rellena directamente sobre las hojas originales detectadas en tiempo real. Todos los cálculos se ajustarán automáticamente en las múltiples páginas.
                </p>
              </>
            )}
          </div>

          {activeMode === 'diseñar' && (
            <div className="w-[360px] shrink-0 sticky top-8">
              <TemplateDesigner
                customTemplate={activeTemplate}
                setCustomTemplate={(t) => {
                  if (typeof t === 'function') {
                    setActiveTemplate(t(activeTemplate) as PDFTemplate);
                  } else if (t) {
                    setActiveTemplate(t);
                  }
                }}
                templateImage={templateImage}
                setTemplateImage={setTemplateImage}
                selectedFieldId={selectedFieldId}
                setSelectedFieldId={setSelectedFieldId}
                onSaveTemplate={handleSaveActiveTemplate}
              />
            </div>
          )}

        </div>
      </main>

      {/* FOOTER COOPERATIVE PANEL */}
      <footer className="bg-stone-100 border-t border-stone-250 py-3.5 px-5 text-center text-xs text-stone-400 font-semibold tracking-wide uppercase">
        <p className="flex items-center justify-center gap-1">
          Fruites Bonany • Vista Previa Interactiva e Impresión de Albaranes © 2026
        </p>
      </footer>

    </div>
  );
}
