import React, { useState } from 'react';
import { AlbaranRiuData, PDFTemplate, FilledValues, TemplateField } from '../types';
import { 
  Building2, 
  Calendar, 
  Package, 
  Layers, 
  CheckSquare, 
  FileSpreadsheet, 
  Plus, 
  Trash2, 
  Hash, 
  DollarSign, 
  MessageSquare,
  Clock,
  CheckCircle2,
  FileText
} from 'lucide-react';

interface FormFillerProps {
  isRiuTemplate: boolean;
  riuData: AlbaranRiuData;
  setRiuData: React.Dispatch<React.SetStateAction<AlbaranRiuData>>;
  customTemplate: PDFTemplate | null;
  filledValues: FilledValues;
  setFilledValues: React.Dispatch<React.SetStateAction<FilledValues>>;
  selectedFieldId?: string | null;
  setSelectedFieldId?: (id: string | null) => void;
}

export default function FormFiller({
  isRiuTemplate,
  riuData,
  setRiuData,
  customTemplate,
  filledValues,
  setFilledValues,
  selectedFieldId,
  setSelectedFieldId
}: FormFillerProps) {
  const [activeTab, setActiveTab] = useState<'cabecera' | 'articulos' | 'envases' | 'control'>('cabecera');

  // Updating Albarán RIU data helpers
  const updateRiuHeader = (field: string, value: string) => {
    setRiuData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const updateRiuPedidoA = (field: string, value: string) => {
    setRiuData(prev => ({
      ...prev,
      pedidoA: {
        ...prev.pedidoA,
        [field]: value
      }
    }));
  };

  const updateRiuDe = (field: string, value: string) => {
    setRiuData(prev => ({
      ...prev,
      de: {
        ...prev.de,
        [field]: value
      }
    }));
  };

  const updateRiuArticulo = (index: number, field: string, value: string | number) => {
    setRiuData(prev => {
      const copy = [...prev.articulos];
      copy[index] = {
        ...copy[index],
        [field]: value
      };
      
      // Auto-compute total servido if servido and precio is present
      if (field === 'servido' || field === 'precioEur') {
        const servidoVal = parseFloat(field === 'servido' ? (value as string) : copy[index].servido);
        const precioVal = field === 'precioEur' ? (value as number) : copy[index].precioEur;
        if (!isNaN(servidoVal)) {
          copy[index].totalServido = (servidoVal * precioVal).toFixed(2);
        } else {
          copy[index].totalServido = '';
        }
      }
      
      return {
        ...prev,
        articulos: copy
      };
    });
  };

  const updateRiuEnvase = (index: number, field: string, value: string | number) => {
    setRiuData(prev => {
      const copy = [...prev.envases];
      copy[index] = {
        ...copy[index],
        [field]: value
      };
      
      const servidoVal = parseFloat(field === 'servido' ? (value as string) : copy[index].servido) || 0;
      const devueltoVal = parseFloat(field === 'devuelto' ? (value as string) : copy[index].devuelto) || 0;
      copy[index].diferencia = String(servidoVal - devueltoVal);

      return {
        ...prev,
        envases: copy
      };
    });
  };

  const updateControlEntrega = (field: string, value: string) => {
    setRiuData(prev => ({
      ...prev,
      controlEntrega: {
        ...prev.controlEntrega,
        [field]: value
      }
    }));
  };

  // Add custom row in fruits table
  const addArticuloRow = () => {
    setRiuData(prev => ({
      ...prev,
      articulos: [
        ...prev.articulos,
        {
          codigoLinea: String(prev.articulos.length * 5 + 100),
          codigoArticulo: 'NUEVO_ART',
          descripcion: 'FRESAS KG',
          marca: '-',
          udm: 'KILO',
          pedido: 100,
          servido: '',
          precioEur: 2.50
        }
      ]
    }));
  };

  const removeArticuloRow = (index: number) => {
    setRiuData(prev => {
      if (prev.articulos.length <= 1) return prev;
      return {
        ...prev,
        articulos: prev.articulos.filter((_, i) => i !== index)
      };
    });
  };

  // Custom visual template fields rendering
  const handleCustomFieldChange = (fieldId: string, val: string | number | boolean) => {
    setFilledValues(prev => ({
      ...prev,
      [fieldId]: val
    }));
  };

  if (!isRiuTemplate && customTemplate) {
    // Custom Fields Config form with drag coordinate highlight
    return (
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm p-6 max-h-[720px] overflow-y-auto">
        <div className="flex items-center gap-2 border-b pb-4 mb-5">
          <div className="p-2 bg-indigo-50 rounded-lg">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Campos Cargados</h3>
            <p className="text-xs text-sidebar-muted">Rellena el formulario para colocarlos en el PDF</p>
          </div>
        </div>

        {customTemplate.fields.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 border border-dashed rounded-xl p-4">
            <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-gray-600">Aún no hay campos mapeados</p>
            <p className="text-xs text-gray-400 mt-1">
              Entra en el 'Diseñador de Plantilla' para añadir marcadores sobre tu PDF con un solo click.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {customTemplate.fields.map((field) => {
              const isSelected = selectedFieldId === field.id;
              const value = filledValues[field.id];

              return (
                <div
                  key={field.id}
                  onClick={() => {
                    if (setSelectedFieldId) setSelectedFieldId(field.id);
                  }}
                  className={`p-4 border rounded-xl transition-all ${
                    isSelected
                      ? 'bg-indigo-50/50 border-indigo-300 ring-2 ring-indigo-100'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                      {field.name}
                    </label>
                    <span className="text-[10px] bg-slate-100 text-slate-600 font-mono px-2 py-0.5 rounded">
                      Pos: {field.x}%, {field.y}%
                    </span>
                  </div>

                  {field.type === 'checkbox' ? (
                    <div className="flex items-center gap-3 py-1.5 h-10">
                      <input
                        type="checkbox"
                        checked={value === true || value === 'true'}
                        onChange={(e) => handleCustomFieldChange(field.id, e.target.checked)}
                        className="w-5 h-5 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                      />
                      <span className="text-xs text-gray-500">Activar o marcar en el documento (dibujará una 'X')</span>
                    </div>
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={(value as number) || ''}
                      placeholder={field.placeholder || `Introduce un número para ${field.name}`}
                      onChange={(e) => handleCustomFieldChange(field.id, Number(e.target.value))}
                      className="w-full text-xs p-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50 hover:bg-white"
                    />
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={(value as string) || ''}
                      onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
                      className="w-full text-[13px] font-sans p-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50 hover:bg-white"
                    />
                  ) : (
                    <input
                      type="text"
                      value={(value as string) || ''}
                      placeholder={field.placeholder || `Introduce texto para ${field.name}`}
                      onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
                      className="w-full text-xs p-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50 hover:bg-white"
                    />
                  )}

                  {field.description && (
                    <span className="text-[10px] text-gray-400 block mt-1">{field.description}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // default: Riu Albaran specific fill tabs
  return (
    <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm p-6 max-h-[720px] overflow-y-auto">
      
      {/* Title block */}
      <div className="flex items-center gap-3 border-b border-gray-100 pb-4 mb-4">
        <div className="p-2 bg-rose-50 rounded-lg">
          <FileText className="w-5 h-5 text-rose-500" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900 text-sm">Formulario Albarán RIU</h3>
          <p className="text-xs text-gray-500">Rellena el pedido y calcula su total en tiempo real</p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex bg-slate-100 p-1 rounded-xl mb-5 space-x-1">
        <button
          onClick={() => setActiveTab('cabecera')}
          className={`flex-1 py-2 text-[11px] font-semibold rounded-lg transition-transform duration-100 flex items-center justify-center gap-1.5 ${
            activeTab === 'cabecera' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Cabecera
        </button>
        <button
          onClick={() => setActiveTab('articulos')}
          className={`flex-1 py-2 text-[11px] font-semibold rounded-lg transition-transform duration-100 flex items-center justify-center gap-1.5 ${
            activeTab === 'articulos' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Artículos
        </button>
        <button
          onClick={() => setActiveTab('envases')}
          className={`flex-1 py-2 text-[11px] font-semibold rounded-lg transition-transform duration-100 flex items-center justify-center gap-1.5 ${
            activeTab === 'envases' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Envases
        </button>
        <button
          onClick={() => setActiveTab('control')}
          className={`flex-1 py-2 text-[11px] font-semibold rounded-lg transition-transform duration-100 flex items-center justify-center gap-1.5 ${
            activeTab === 'control' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Control
        </button>
      </div>

      {/* --- CABECERA TAB --- */}
      {activeTab === 'cabecera' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="bg-slate-50/50 border rounded-xl p-4 space-y-3">
            <span className="text-[10px] font-bold text-gray-400 block uppercase">Información de Pedido</span>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Nº Pedido</label>
                <div className="relative">
                  <Hash className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    value={riuData.noPedido}
                    onChange={(e) => updateRiuHeader('noPedido', e.target.value)}
                    className="w-full text-xs py-2.5 pl-9 pr-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-200"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Página</label>
                <input
                  type="text"
                  value={riuData.pagina}
                  onChange={(e) => updateRiuHeader('pagina', e.target.value)}
                  className="w-full text-xs py-2.5 px-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-gray-600 block mb-1">Fecha Pedido</label>
                <input
                  type="text"
                  value={riuData.fechaPedido}
                  onChange={(e) => updateRiuHeader('fechaPedido', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-600 block mb-1">Fecha Prevista</label>
                <input
                  type="text"
                  value={riuData.fechaPrevista}
                  onChange={(e) => updateRiuHeader('fechaPrevista', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-rose-600 block mb-1">Fecha Entrega</label>
                <input
                  type="text"
                  value={riuData.fechaEntrega}
                  placeholder="DD-MM-AA"
                  onChange={(e) => updateRiuHeader('fechaEntrega', e.target.value)}
                  className="w-full text-[11px] p-2 border border-rose-200 bg-rose-50/20 font-bold rounded-lg text-rose-700 placeholder-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-200"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50/50 border rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-bold text-gray-400 block uppercase">PEDIDO A (CLIENTE)</span>
              <div>
                <label className="text-[10px] font-medium text-gray-500">Nombre</label>
                <input
                  type="text"
                  value={riuData.pedidoA.nombre}
                  onChange={(e) => updateRiuPedidoA('nombre', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-medium text-gray-500">Dirección</label>
                <input
                  type="text"
                  value={riuData.pedidoA.direccion}
                  onChange={(e) => updateRiuPedidoA('direccion', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-medium text-gray-500">Teléfono</label>
                  <input
                    type="text"
                    value={riuData.pedidoA.tlf}
                    onChange={(e) => updateRiuPedidoA('tlf', e.target.value)}
                    className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-gray-500">Fax</label>
                  <input
                    type="text"
                    value={riuData.pedidoA.fax}
                    onChange={(e) => updateRiuPedidoA('fax', e.target.value)}
                    className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50/50 border rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-bold text-gray-400 block uppercase">DE (PROVEEDOR)</span>
              <div>
                <label className="text-[10px] font-medium text-gray-500">Empresa/Establecimiento</label>
                <input
                  type="text"
                  value={riuData.de.empresa}
                  onChange={(e) => updateRiuDe('empresa', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-medium text-gray-500">Departamento/Cocina</label>
                <input
                  type="text"
                  value={riuData.de.departamento}
                  onChange={(e) => updateRiuDe('departamento', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-medium text-gray-500">Teléfono</label>
                <input
                  type="text"
                  value={riuData.de.tlf}
                  onChange={(e) => updateRiuDe('tlf', e.target.value)}
                  className="w-full text-[11px] p-2 border border-gray-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- ARTICULOS TAB --- */}
      {activeTab === 'articulos' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase">Lista de Frutas y Verduras</span>
            <button
              onClick={addArticuloRow}
              className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-xs font-semibold flex items-center gap-1 border border-rose-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir Producto
            </button>
          </div>

          <div className="space-y-3">
            {riuData.articulos.map((art, index) => (
              <div 
                key={index} 
                className="bg-slate-50 border border-gray-200 rounded-xl p-3.5 relative hover:border-rose-200 transition-colors"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full font-bold font-mono">
                    Línea #{art.codigoLinea}
                  </span>
                  <button
                    onClick={() => removeArticuloRow(index)}
                    aria-label="Eliminar producto"
                    className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-md cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-gray-400 font-semibold block mb-0.5">Artículo / Proveedor</label>
                    <input
                      type="text"
                      value={art.codigoArticulo}
                      onChange={(e) => updateRiuArticulo(index, 'codigoArticulo', e.target.value)}
                      className="w-full text-xs p-2 border border-gray-100 rounded-md bg-white font-mono"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[10px] text-gray-400 font-semibold block mb-0.5">Descripción</label>
                    <input
                      type="text"
                      className="w-full text-xs p-2 border border-gray-100 rounded-md bg-white font-bold"
                      value={art.descripcion}
                      onChange={(e) => updateRiuArticulo(index, 'descripcion', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 mt-2">
                  <div>
                    <label className="text-[9px] text-gray-400 block">UDM</label>
                    <input
                      type="text"
                      className="w-full text-xs p-1.5 border border-gray-100 rounded bg-white text-center font-semibold"
                      value={art.udm}
                      onChange={(e) => updateRiuArticulo(index, 'udm', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-gray-400 block text-right">Pedido</label>
                    <input
                      type="number"
                      className="w-full text-xs p-1.5 border border-gray-100 rounded bg-white text-right"
                      value={art.pedido}
                      onChange={(e) => updateRiuArticulo(index, 'pedido', Number(e.target.value))}
                    />
                  </div>
                  <div className="col-span-2 bg-rose-50/70 border border-rose-100 rounded px-1.5 py-0.5 flex flex-col justify-center">
                    <label className="text-[9px] text-rose-800 font-bold block text-center">SERVIDO</label>
                    <input
                      type="text"
                      placeholder="Introduce"
                      className="w-full text-xs p-1 text-center font-bold text-rose-700 bg-white border border-rose-200 rounded-md focus:ring-1 focus:ring-rose-400 outline-none"
                      value={art.servido}
                      onChange={(e) => updateRiuArticulo(index, 'servido', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-gray-400 block text-right">Precio €</label>
                    <input
                      type="number"
                      step="0.01"
                      className="w-full text-xs p-1.5 border border-gray-100 rounded bg-white text-right font-mono"
                      value={art.precioEur}
                      onChange={(e) => updateRiuArticulo(index, 'precioEur', Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- ENVASES TAB --- */}
      {activeTab === 'envases' && (
        <div className="space-y-4 animate-fadeIn">
          <span className="text-[11px] font-bold text-gray-400 uppercase block">Envases y Recipientes Retornables</span>
          
          <div className="space-y-3.5">
            {riuData.envases.map((env, index) => (
              <div key={index} className="bg-slate-50/50 border rounded-xl p-3.5 flex flex-col gap-2 hover:border-amber-100 transition-colors">
                <div className="flex justify-between items-center bg-gray-100 p-1.5 rounded-lg">
                  <span className="text-xs font-bold text-gray-700 font-mono">Línea {env.codigoLinea} • {env.codigoArticulo}</span>
                  <span className="text-[10px] bg-white font-medium px-2 py-0.5 rounded text-gray-500">{env.descripcion}</span>
                </div>

                <div className="grid grid-cols-4 gap-2.5 items-center mt-1">
                  <div className="bg-rose-50 border border-rose-100 p-1.5 rounded-lg">
                    <label className="text-[9px] font-semibold text-rose-900 block text-center">SERVIDO</label>
                    <input
                      type="text"
                      placeholder="Cantidad"
                      className="w-full text-xs text-center border-0 bg-transparent py-0.5 font-bold text-rose-600 focus:outline-none"
                      value={env.servido}
                      onChange={(e) => updateRiuEnvase(index, 'servido', e.target.value)}
                    />
                  </div>
                  <div className="bg-rose-50 border border-rose-100 p-1.5 rounded-lg">
                    <label className="text-[9px] font-semibold text-rose-900 block text-center">DEVUELTO</label>
                    <input
                      type="text"
                      placeholder="Devuelto"
                      className="w-full text-xs text-center border-0 bg-transparent py-0.5 font-bold text-rose-600 focus:outline-none"
                      value={env.devuelto}
                      onChange={(e) => updateRiuEnvase(index, 'devuelto', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-gray-400 block text-center">Fianza €</label>
                    <div className="text-center font-mono text-xs font-semibold py-1 border border-gray-100 rounded bg-white mt-1">
                      {env.precioEur.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="text-[9px] text-gray-400 block text-center">Diferencia</label>
                    <div className="text-center font-mono font-bold text-xs py-1 border border-gray-100 rounded bg-slate-100 mt-1">
                      {env.diferencia !== undefined ? env.diferencia : '0'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- CONTROL ENTREGA TAB --- */}
      {activeTab === 'control' && (
        <div className="space-y-4 animate-fadeIn">
          <span className="text-[11px] font-bold text-gray-400 uppercase block">Control, Comentarios y Recepción</span>
          
          <div className="bg-slate-50/50 border rounded-xl p-4 space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Hora de entrega</label>
              <div className="relative">
                <Clock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Ej: 09:30 AM"
                  value={riuData.controlEntrega.hora}
                  onChange={(e) => updateControlEntrega('hora', e.target.value)}
                  className="w-full text-xs py-2 pl-9 pr-3 border border-gray-200 rounded-lg focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Recibe (Sr./Sra.)</label>
                <input
                  type="text"
                  placeholder="Nombre de quien firma"
                  value={riuData.controlEntrega.quienRecibe}
                  onChange={(e) => updateControlEntrega('quienRecibe', e.target.value)}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Entrega (Transportista)</label>
                <input
                  type="text"
                  placeholder="Quien entrega"
                  value={riuData.controlEntrega.quienEntrega}
                  onChange={(e) => updateControlEntrega('quienEntrega', e.target.value)}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Verificación layout */}
          <div className="bg-slate-50/50 border rounded-xl p-4 space-y-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase block">Mercancía Verificada</span>
            
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => updateControlEntrega('mercanciaVerificada', 'total')}
                className={`py-2 px-3 text-xs font-bold rounded-lg border text-center transition-colors cursor-pointer ${
                  riuData.controlEntrega.mercanciaVerificada === 'total'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-slate-50'
                }`}
              >
                TOTAL
              </button>
              
              <button
                onClick={() => updateControlEntrega('mercanciaVerificada', 'parcial')}
                className={`py-2 px-3 text-xs font-bold rounded-lg border text-center transition-colors cursor-pointer ${
                  riuData.controlEntrega.mercanciaVerificada === 'parcial'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-slate-50'
                }`}
              >
                PARCIAL
              </button>

              <button
                onClick={() => updateControlEntrega('mercanciaVerificada', 'nada')}
                className={`py-2 px-3 text-xs font-bold rounded-lg border text-center transition-colors cursor-pointer ${
                  riuData.controlEntrega.mercanciaVerificada === 'nada'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-slate-50'
                }`}
              >
                NADA
              </button>
            </div>

            {riuData.controlEntrega.mercanciaVerificada === 'parcial' && (
              <div className="pt-2 animate-fadeIn flex items-center gap-2">
                <span className="text-xs text-gray-500 font-semibold">% Aceptado:</span>
                <input
                  type="text"
                  placeholder="Porcentaje (ej: 80)"
                  value={riuData.controlEntrega.parcialPorcentaje}
                  onChange={(e) => updateControlEntrega('parcialPorcentaje', e.target.value)}
                  className="w-24 text-xs p-1.5 border border-rose-300 rounded font-bold text-center text-rose-700 focus:outline-none"
                />
              </div>
            )}

            <div className="pt-2">
              <label className="text-xs font-medium text-gray-600 block mb-1">Ausencia Receptor (Sustituto/Entrega en:)</label>
              <textarea
                rows={2}
                value={riuData.controlEntrega.ausenciaReceptor}
                onChange={(e) => updateControlEntrega('ausenciaReceptor', e.target.value)}
                placeholder="Si aplica, indica detalles..."
                className="w-full text-xs p-2 border border-gray-200 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-slate-50/50 border rounded-xl p-4">
            <label className="text-xs font-medium text-gray-700 block mb-1">Comentario General</label>
            <div className="relative">
              <MessageSquare className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                value={riuData.comentario}
                placeholder="URGENTE, GRACIAS"
                onChange={(e) => setRiuData(prev => ({ ...prev, comentario: e.target.value }))}
                className="w-full text-xs py-2 pl-9 pr-3 border border-gray-200 rounded-lg focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
