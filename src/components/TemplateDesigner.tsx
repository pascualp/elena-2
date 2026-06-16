import React, { useState } from 'react';
import { PDFTemplate, TemplateField, FieldType } from '../types';
import { 
  Plus, 
  Trash2, 
  Settings, 
  Sliders, 
  Type, 
  Move, 
  Image as ImageIcon, 
  FileCode,
  CheckCircle,
  HelpCircle,
  FolderSync
} from 'lucide-react';

interface TemplateDesignerProps {
  customTemplate: PDFTemplate;
  setCustomTemplate: React.Dispatch<React.SetStateAction<PDFTemplate | null>>;
  templateImage: string | null;
  setTemplateImage: (base64: string | null) => void;
  selectedFieldId: string | null;
  setSelectedFieldId: (id: string | null) => void;
  onSaveTemplate: () => void;
}

export default function TemplateDesigner({
  customTemplate,
  setCustomTemplate,
  templateImage,
  setTemplateImage,
  selectedFieldId,
  setSelectedFieldId,
  onSaveTemplate,
}: TemplateDesignerProps) {
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<FieldType>('text');

  // Find currently selected field to configure
  const selectedField = customTemplate.fields.find(f => f.id === selectedFieldId);

  // Background template image upload handler
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setTemplateImage(base64);
    };
    reader.readAsDataURL(file);
  };

  // Add field helper
  const handleAddField = () => {
    if (!newFieldName.trim()) return;

    const newField: TemplateField = {
      id: `field_${Date.now()}`,
      name: newFieldName.trim(),
      type: newFieldType,
      x: 40, // default center-ish
      y: 45, // default center-ish
      fontSize: 10,
      color: '#000000',
      fontStyle: 'bold',
      placeholder: `Introduce ${newFieldName}`,
    };

    setCustomTemplate(prev => {
      if (!prev) return null;
      return {
        ...prev,
        fields: [...prev.fields, newField],
      };
    });

    setSelectedFieldId(newField.id);
    setNewFieldName('');
  };

  // Update selected field properties
  const updateSelectedField = (key: keyof TemplateField, value: any) => {
    if (!selectedFieldId) return;

    setCustomTemplate(prev => {
      if (!prev) return null;
      return {
        ...prev,
        fields: prev.fields.map((f) => {
          if (f.id === selectedFieldId) {
            return { ...f, [key]: value };
          }
          return f;
        }),
      };
    });
  };

  // Remove field helper
  const handleRemoveField = (id: string) => {
    setCustomTemplate(prev => {
      if (!prev) return null;
      return {
        ...prev,
        fields: prev.fields.filter(f => f.id !== id),
      };
    });
    if (selectedFieldId === id) {
      setSelectedFieldId(null);
    }
  };

  return (
    <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm p-5 space-y-6 max-h-[720px] overflow-y-auto">
      
      {/* 1. Base template background loader */}
      <div className="border border-slate-100 bg-slate-50/50 rounded-xl p-4 space-y-3">
        <label className="text-xs font-bold text-gray-500 block uppercase tracking-wider flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4 text-gray-500" />
          Fondo del Formulario
        </label>
        <p className="text-[11px] text-gray-400">
          Sube una captura de pantalla (JPG/PNG) o escaneo para usarlo de fondo y arrastrar los campos encima.
        </p>

        <div className="flex gap-2 items-center">
          <label className="flex-1 text-[11px] bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 font-semibold py-2 px-3 rounded-lg text-center cursor-pointer transition-colors">
            {templateImage ? 'Cambiar Imagen de Fondo' : 'Subir Imagen de Formulario'}
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleImageUpload} 
              className="hidden" 
            />
          </label>
          
          {templateImage && (
            <button
              onClick={() => setTemplateImage(null)}
              className="text-xs bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 p-2 rounded-lg cursor-pointer"
              title="Borrar fondo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Add New Field */}
      <div className="border border-slate-100 bg-slate-50/50 rounded-xl p-4 space-y-3">
        <label className="text-xs font-bold text-gray-500 block uppercase tracking-wider flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-emerald-500" />
          Añadir Nuevo Campo Mapeado
        </label>
        
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ej: Nombre Proveedor"
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddField();
            }}
            className="flex-1 text-xs p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-indigo-400 focus:outline-none"
          />
          <select
            value={newFieldType}
            onChange={(e) => setNewFieldType(e.target.value as FieldType)}
            className="text-xs p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-indigo-400 focus:outline-none"
          >
            <option value="text">Texto</option>
            <option value="number">Número</option>
            <option value="date">Fecha</option>
            <option value="checkbox">Checkbox (X)</option>
          </select>
          <button
            onClick={handleAddField}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-3.5 py-2 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            Añadir
          </button>
        </div>
      </div>

      {/* 3. Fields list navigator */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-gray-500 block uppercase tracking-wider">
          Campos Ploterarados en Plantilla ({customTemplate.fields.length})
        </label>
        
        {customTemplate.fields.length === 0 ? (
          <p className="text-[11px] text-gray-400 italic text-center py-4 bg-slate-50 rounded-lg">
            No hay campos guardados. Introduce un nombre arriba para añadir uno.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto">
            {customTemplate.fields.map((f) => (
              <div
                key={f.id}
                onClick={() => setSelectedFieldId(f.id)}
                className={`p-2 rounded-lg text-[11px] font-medium border flex items-center justify-between cursor-pointer transition-colors ${
                  selectedFieldId === f.id
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-gray-200 hover:bg-gray-50 text-slate-700'
                }`}
              >
                <span className="truncate flex-1 font-semibold pr-1">
                  {f.name}
                </span>
                <span className="text-[9px] opacity-75 mr-1 font-mono uppercase">
                  ({f.type})
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveField(f.id);
                  }}
                  className={`p-1 rounded cursor-pointer ${
                    selectedFieldId === f.id ? 'hover:bg-indigo-700 text-indigo-200' : 'hover:bg-red-50 text-gray-400 hover:text-red-500'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Configure Selected Field */}
      {selectedField ? (
        <div className="border border-indigo-100 bg-indigo-50/25 rounded-2xl p-4.5 space-y-4 animate-fadeIn">
          <div className="flex items-center gap-2 border-b border-indigo-100/40 pb-2.5">
            <Settings className="w-4 h-4 text-indigo-600" />
            <h4 className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
              Configurar Campo: <span className="text-indigo-600 normal-case">{selectedField.name}</span>
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="text-[10px] font-bold text-gray-400 block uppercase mb-1">Nombre</label>
              <input
                type="text"
                value={selectedField.name}
                onChange={(e) => updateSelectedField('name', e.target.value)}
                className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-400 block uppercase mb-1">Tipo de Campo</label>
              <select
                value={selectedField.type}
                onChange={(e) => updateSelectedField('type', e.target.value as FieldType)}
                className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-indigo-400 outline-none"
              >
                <option value="text">Texto</option>
                <option value="number">Número</option>
                <option value="date">Fecha</option>
                <option value="checkbox">Checkbox (X)</option>
              </select>
            </div>
          </div>

          {/* Coordinate Precision Sliders */}
          <div className="space-y-2.5 bg-white p-3 border border-slate-100 rounded-xl">
            <span className="text-[10px] font-bold text-gray-400 block uppercase flex items-center gap-1">
              <Move className="w-3.5 h-3.5 text-indigo-500" />
              Posición (X, Y) en % del PDF
            </span>
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-semibold text-gray-500 font-mono">
                <span>Izquierda a Derecha (X)</span>
                <span className="text-indigo-700">{selectedField.x}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.05"
                value={selectedField.x}
                onChange={(e) => updateSelectedField('x', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-semibold text-gray-500 font-mono">
                <span>Arriba a Abajo (Y)</span>
                <span className="text-indigo-700">{selectedField.y}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.05"
                value={selectedField.y}
                onChange={(e) => updateSelectedField('y', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
            </div>
            
            <p className="text-[10px] text-indigo-400 italic text-center">
              💡 Tip: ¡También puedes arrastrar el campo directamente sobre el PDF en la vista previa!
            </p>
          </div>

          {/* Font Styles & Sizes */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-gray-400 block uppercase mb-1">Letra</label>
              <select
                value={selectedField.fontSize || 10}
                onChange={(e) => updateSelectedField('fontSize', Number(e.target.value))}
                className="w-full text-xs p-1.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-indigo-400 outline-none"
              >
                {[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24].map((sz) => (
                  <option key={sz} value={sz}>{sz} pt</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-gray-400 block uppercase mb-1">Color</label>
              <select
                value={selectedField.color || '#000000'}
                onChange={(e) => updateSelectedField('color', e.target.value)}
                className="w-full text-xs p-1.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-indigo-400 outline-none"
              >
                <option value="#000000">Negro</option>
                <option value="#dc2626">Rojo Alerta</option>
                <option value="#1d4ed8">Azul Marino</option>
                <option value="#15803d">Verde Bosque</option>
                <option value="#4338ca">Índigo</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-gray-400 block uppercase mb-1">Estilo</label>
              <select
                value={selectedField.fontStyle || 'bold'}
                onChange={(e) => updateSelectedField('fontStyle', e.target.value)}
                className="w-full text-xs p-1.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-indigo-400 outline-none"
              >
                <option value="normal">Normal</option>
                <option value="bold">Negrita</option>
                <option value="monospace">Mono</option>
              </select>
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-dashed border-gray-200 rounded-2xl p-6 text-center text-slate-400 flex flex-col items-center gap-2">
          <HelpCircle className="w-7 h-7 text-indigo-300" />
          <p className="text-xs font-semibold text-gray-600">Configuración de marcador</p>
          <p className="text-[11px] text-gray-400">
            Haz click sobre cualquier campo creado o selecciónalo arriba para configurar su estilo, color, tamaño y formato.
          </p>
        </div>
      )}

      {/* Save action button */}
      <button
        onClick={onSaveTemplate}
        className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow transition-all hover:shadow-md cursor-pointer"
      >
        <FolderSync className="w-4 h-4 text-emerald-400" />
        Guardar Configuración de Plantilla
      </button>

    </div>
  );
}
