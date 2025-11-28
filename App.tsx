
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Zap, History, Image as ImageIcon, Trash2, RefreshCcw, MousePointer2, Focus, Layers, Eye, Wand2, Eraser, Palette, Upload, User, Mountain, Brush, Save, Bookmark, Check } from 'lucide-react';
import ImageUploader from './components/ImageUploader';
import ResultDisplay from './components/ResultDisplay';
import { AppState, GeneratedImage, AspectRatio, ShotSize, FocusMode, ClarityLevel, StylePreset, ReferenceType, SavedConfiguration } from './types';
import { generateEditedImage } from './services/geminiService';

// --- Helper Components ---

// 3D View Cube Controller
const ViewCube = ({ 
  pan, 
  tilt, 
  onChange 
}: { 
  pan: number; 
  tilt: number; 
  onChange: (p: number, t: number) => void 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const lastPos = useRef({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Stop event from bubbling to uploader
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    lastPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    
    const deltaX = e.clientX - lastPos.current.x;
    const deltaY = e.clientY - lastPos.current.y;
    
    // Sensitivity factor
    const sensitivity = 1;
    
    // Update Pan (Left/Right drag rotates around Y axis)
    let newPan = pan + deltaX * sensitivity;
    // Allow range -180 to 180 for back view
    newPan = Math.max(-180, Math.min(180, newPan));

    // Update Tilt (Up/Down drag rotates around X axis)
    let newTilt = tilt - deltaY * sensitivity; 
    newTilt = Math.max(-90, Math.min(90, newTilt));

    onChange(newPan, newTilt);
    lastPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  // Cube Rotation Logic
  const rotateX = -tilt; // Invert logic for visual match
  const rotateY = pan;

  const Face = ({ label, transform, bg }: { label: string, transform: string, bg?: string }) => (
    <div 
      className={`absolute w-full h-full border-2 border-white/20 flex items-center justify-center text-lg font-bold text-white select-none backdrop-blur-sm
        ${bg || 'bg-slate-800/90'} shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] transition-colors duration-300`}
      style={{ transform, backfaceVisibility: 'hidden' as const }} 
    >
      {label}
    </div>
  );

  return (
    <div className="relative w-24 h-24 group perspective-500" style={{ perspective: '800px' }}>
      <div 
        ref={containerRef}
        className="relative w-16 h-16 top-4 left-4 transform-style-3d cursor-move transition-transform duration-75 ease-out"
        style={{ 
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* Front */}
        <Face label="前" transform="translateZ(32px)" bg="bg-indigo-600/90" />
        {/* Back */}
        <Face label="后" transform="rotateY(180deg) translateZ(32px)" bg="bg-rose-600/90" />
        {/* Right */}
        <Face label="右" transform="rotateY(90deg) translateZ(32px)" bg="bg-indigo-500/90" />
        {/* Left */}
        <Face label="左" transform="rotateY(-90deg) translateZ(32px)" />
        {/* Top */}
        <Face label="上" transform="rotateX(90deg) translateZ(32px)" bg="bg-slate-700/90" />
        {/* Bottom */}
        <Face label="下" transform="rotateX(-90deg) translateZ(32px)" />
      </div>
      
      {/* Tooltip */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 text-white text-[10px] px-2 py-1 rounded whitespace-nowrap pointer-events-none z-50">
        拖动旋转 (支持360°)
      </div>
    </div>
  );
};

const ControlSlider = ({ 
  label, 
  value, 
  min, 
  max, 
  onChange,
  onReset
}: { 
  label: string; 
  value: number; 
  min: number; 
  max: number; 
  onChange: (val: number) => void;
  onReset?: () => void;
}) => (
  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 dark:bg-slate-800/50 dark:border-slate-700">
    <div className="flex justify-between items-center mb-1.5">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <div className="flex items-center gap-2">
         <span className="text-[10px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600 min-w-[32px] text-center">
            {value}°
         </span>
        {onReset && (
          <button onClick={onReset} className="text-slate-400 hover:text-yellow-500 transition-colors" title="重置">
            <RefreshCcw size={10} />
          </button>
        )}
      </div>
    </div>
    <div className="flex items-center gap-2">
        <input 
          type="range" 
          min={min} 
          max={max} 
          value={value} 
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-yellow-500 dark:bg-slate-700 hover:accent-yellow-400 transition-all"
        />
    </div>
  </div>
);

// --- Main App ---

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    originalImage: null,
    originalImagePreview: null,
    styleImage: null,
    styleImagePreview: null,
    stylePreset: StylePreset.NONE,
    referenceType: ReferenceType.STYLE,
    prompt: "",
    isGenerating: false,
    error: null,
    resultImage: null,
    history: [],
    autoUpdate: false,
    nextVersion: 1,
    savedConfigs: []
  });

  // UI State
  const [styleTab, setStyleTab] = useState<'image' | 'preset' | 'saved'>('preset');
  const [newPresetName, setNewPresetName] = useState("");
  const [isSavingPreset, setIsSavingPreset] = useState(false);

  // Camera Control State
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(AspectRatio.SQUARE);
  const [shotSize, setShotSize] = useState<ShotSize>(ShotSize.MEDIUM);
  const [focusMode, setFocusMode] = useState<number>(50); // 0-100
  const [clarity, setClarity] = useState<ClarityLevel>(ClarityLevel.STANDARD);
  const [pan, setPan] = useState<number>(0); 
  const [tilt, setTilt] = useState<number>(0);
  const [wideAngle, setWideAngle] = useState<boolean>(false);
  const [removeWatermark, setRemoveWatermark] = useState<boolean>(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved configs from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('gemini-scene-presets');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState(prev => ({ ...prev, savedConfigs: parsed }));
      } catch (e) {
        console.error("Failed to load presets", e);
      }
    }
  }, []);

  // Save to localStorage whenever savedConfigs changes
  useEffect(() => {
    localStorage.setItem('gemini-scene-presets', JSON.stringify(state.savedConfigs));
  }, [state.savedConfigs]);

  // --- Handlers ---

  const handleImageSelected = (file: File) => {
    const previewUrl = URL.createObjectURL(file);
    setState(prev => ({
      ...prev,
      originalImage: file,
      originalImagePreview: previewUrl,
      error: null
    }));
  };

  const handleStyleImageSelected = (file: File) => {
     const previewUrl = URL.createObjectURL(file);
     setState(prev => ({ 
       ...prev, 
       styleImage: file, 
       styleImagePreview: previewUrl,
       stylePreset: StylePreset.NONE, // Clear preset if image selected
       referenceType: ReferenceType.STYLE // Default to style
     }));
  };

  const handlePresetSelected = (preset: StylePreset) => {
    setState(prev => ({
      ...prev,
      stylePreset: preset,
      styleImage: null, // Clear image if preset selected
      styleImagePreview: null
    }));
  };

  const handleClearImage = () => {
    if (state.originalImagePreview) URL.revokeObjectURL(state.originalImagePreview);
    setState(prev => ({ ...prev, originalImage: null, originalImagePreview: null, resultImage: null, error: null }));
  };

  const resetCameraControls = () => {
    setShotSize(ShotSize.MEDIUM);
    setPan(0);
    setTilt(0);
    setWideAngle(false);
    setFocusMode(50);
    setClarity(ClarityLevel.STANDARD);
  };

  const deleteHistoryItem = (id: string) => {
    setState(prev => {
        const newHistory = prev.history.filter(item => item.id !== id);
        let newResult = prev.resultImage;
        if (prev.resultImage?.id === id) {
            newResult = newHistory.length > 0 ? newHistory[0] : null;
        }
        return { ...prev, history: newHistory, resultImage: newResult };
    });
  };

  const saveCurrentConfig = () => {
    if (!newPresetName.trim()) return;

    const newConfig: SavedConfiguration = {
      id: crypto.randomUUID(),
      name: newPresetName.trim(),
      timestamp: Date.now(),
      pan,
      tilt,
      shotSize,
      focusMode,
      clarity,
      wideAngle,
      aspectRatio,
      stylePreset: state.stylePreset,
      prompt: state.prompt
    };

    setState(prev => ({
      ...prev,
      savedConfigs: [newConfig, ...prev.savedConfigs]
    }));
    setNewPresetName("");
    setIsSavingPreset(false);
  };

  const loadConfig = (config: SavedConfiguration) => {
    setPan(config.pan);
    setTilt(config.tilt);
    setShotSize(config.shotSize);
    setFocusMode(config.focusMode);
    setClarity(config.clarity);
    setWideAngle(config.wideAngle);
    setAspectRatio(config.aspectRatio);
    setState(prev => ({
      ...prev,
      stylePreset: config.stylePreset,
      prompt: config.prompt,
      // If loading a preset, we usually clear custom style image to respect the preset
      styleImage: null,
      styleImagePreview: null
    }));
  };

  const deleteConfig = (id: string) => {
    setState(prev => ({
      ...prev,
      savedConfigs: prev.savedConfigs.filter(c => c.id !== id)
    }));
  };

  const getCameraPrompt = () => {
    const parts = [];

    // Shot Size
    const shotMap: Record<ShotSize, string> = {
      [ShotSize.EXTREME_LONG]: "Extreme Long Shot (远景), wide view",
      [ShotSize.LONG]: "Long Shot (全景), showing full subject and environment",
      [ShotSize.MEDIUM]: "Medium Shot (中景), waist up",
      [ShotSize.CLOSE_UP]: "Close Up (特写), face or detail focus",
      [ShotSize.EXTREME_CLOSE_UP]: "Extreme Close Up (极特写), macro details"
    };
    parts.push(shotMap[shotSize]);

    // Pan/Tilt Logic extended for Rear View
    if (Math.abs(pan) > 135) {
      parts.push("Back view (背面视角), Rear view, Looking at subject from behind");
    } else if (pan !== 0) {
      const direction = pan > 0 ? "pan right (showing left side)" : "pan left (showing right side)";
      parts.push(`Camera rotated ${Math.abs(pan)} degrees ${direction}`);
    }

    if (tilt !== 0) {
      const direction = tilt > 0 ? "tilt up (looking from below, low angle)" : "tilt down (looking from above, high angle)";
      parts.push(`Camera angled ${Math.abs(tilt)} degrees ${direction}`);
    }

    // Lens
    if (wideAngle) parts.push("Wide-Angle Lens (广角), distortion at edges");
    
    // Focus
    if (focusMode < 30) parts.push("Shallow depth of field, blurred background, bokeh, focus on subject");
    else if (focusMode > 70) parts.push("Deep depth of field, everything in focus, sharp background");
    
    // Clarity
    if (clarity === ClarityLevel.HIGH) parts.push("High resolution, sharp details, 4k");
    if (clarity === ClarityLevel.ULTRA) parts.push("Ultra-high definition, 8k, masterpiece, extremely detailed texture");

    return parts.join(", ");
  };

  const generate = async () => {
    if (!state.originalImage) return;

    setState(prev => ({ ...prev, isGenerating: true, error: null }));

    const cameraInstructions = getCameraPrompt();
    let fullPrompt = `STRICT INSTRUCTION: Keep the content consistency of the original image but change the PERSPECTIVE. \n\nCamera Settings: ${cameraInstructions}.`;
    
    if (removeWatermark) {
      fullPrompt += " \nIMPORTANT: Remove all watermarks, text, logos, subtitles, and timestamps. Clean image.";
    }

    if (state.prompt.trim()) {
      fullPrompt += `\nAdditional User Details: ${state.prompt}`;
    }

    try {
      const generatedBase64 = await generateEditedImage(
        state.originalImage, 
        fullPrompt,
        aspectRatio,
        state.styleImage,
        state.referenceType,
        state.stylePreset
      );

      const newVersion = state.nextVersion;
      const newResult: GeneratedImage = {
          id: crypto.randomUUID(),
          version: newVersion,
          url: generatedBase64,
          timestamp: Date.now(),
          prompt: fullPrompt
      };

      setState(prev => ({
        ...prev,
        isGenerating: false,
        resultImage: newResult,
        history: [newResult, ...prev.history],
        nextVersion: prev.nextVersion + 1
      }));
    } catch (err: any) {
      setState(prev => ({
        ...prev,
        isGenerating: false,
        error: err.message || "生成失败"
      }));
    }
  };

  // Auto-update effect
  useEffect(() => {
    if (!state.autoUpdate || !state.originalImage) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => generate(), 1000);
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, [shotSize, pan, tilt, wideAngle, focusMode, clarity, aspectRatio, removeWatermark, state.stylePreset, state.referenceType, state.autoUpdate]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans dark:bg-[#0f172a] dark:text-slate-200 selection:bg-yellow-500/30">
      
      {/* Header */}
      <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] sticky top-0 z-50 px-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="bg-gradient-to-br from-yellow-400 to-yellow-600 p-1.5 rounded-lg shadow-lg shadow-yellow-500/20">
            <Eye className="text-white" size={20} />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
            AI 场景导演 <span className="text-xs font-normal text-slate-400 ml-1">v2.4</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
           <button 
             onClick={() => setState(s => ({...s, autoUpdate: !s.autoUpdate}))}
             className={`text-xs font-medium px-4 py-1.5 rounded-full transition-all border flex items-center gap-2 shadow-sm
               ${state.autoUpdate 
                 ? 'bg-yellow-50 border-yellow-500 text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.2)]' 
                 : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
               }`}
           >
             <Zap size={14} className={state.autoUpdate ? "fill-current" : ""} /> 
             {state.autoUpdate ? "实时预览开启" : "实时预览关闭"}
           </button>
        </div>
      </header>

      <div className="max-w-[1800px] mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-3.5rem)]">
        
        {/* LEFT COLUMN: Input & Controls */}
        <div className="lg:col-span-4 flex flex-col gap-4 h-full overflow-y-auto custom-scrollbar pb-10">
          
          {/* Card 1: Input Image with 3D CUBE Controller */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-visible relative group">
             <div className="p-3 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800 rounded-t-2xl">
                <h3 className="text-sm font-bold flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <ImageIcon size={16} className="text-yellow-500"/> 原始素材
                </h3>
             </div>
             
             <div className="p-4 relative">
                <ImageUploader 
                  imagePreview={state.originalImagePreview} 
                  onImageSelected={handleImageSelected} 
                  onClear={handleClearImage}
                  variant="primary"
                  label="点击或拖拽上传图片"
                />
                
                {/* 3D VIEW CUBE OVERLAY */}
                {state.originalImage && (
                  <div className="absolute top-4 left-4 z-20 animate-in fade-in zoom-in duration-300">
                    <ViewCube 
                      pan={pan} 
                      tilt={tilt} 
                      onChange={(p, t) => { setPan(p); setTilt(t); }} 
                    />
                  </div>
                )}
             </div>
          </div>

          {/* Card 2: Camera Controls */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col">
             <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                <h3 className="text-sm font-bold flex items-center gap-2 text-yellow-600 dark:text-yellow-500">
                  <Layers size={16}/> 导演控制台
                </h3>
                <button onClick={resetCameraControls} className="text-xs px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-yellow-600 transition-colors">
                  重置参数
                </button>
             </div>
             
             <div className="p-5 space-y-6">
                
                {/* Sliders for precise control */}
                <div className="space-y-3">
                   <ControlSlider 
                     label="水平旋转 (Pan) - 支持背面" 
                     value={pan} min={-180} max={180} 
                     onChange={setPan} onReset={() => setPan(0)}
                   />
                   <ControlSlider 
                     label="垂直俯仰 (Tilt)" 
                     value={tilt} min={-90} max={90} 
                     onChange={setTilt} onReset={() => setTilt(0)}
                   />
                </div>

                <div className="h-px bg-slate-100 dark:bg-slate-700/50" />

                {/* Shot Size Buttons */}
                <div>
                   <label className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2 block">景别选择</label>
                   <div className="grid grid-cols-3 gap-2">
                      {[ShotSize.EXTREME_LONG, ShotSize.LONG, ShotSize.MEDIUM, ShotSize.CLOSE_UP, ShotSize.EXTREME_CLOSE_UP].map((size) => (
                        <button
                          key={size}
                          onClick={() => setShotSize(size)}
                          className={`text-xs py-2 px-1 rounded-lg border transition-all truncate
                            ${shotSize === size 
                              ? 'bg-yellow-500 border-yellow-500 text-white font-medium shadow-md' 
                              : 'bg-white border-slate-200 text-slate-600 hover:border-yellow-400 hover:text-yellow-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400'
                            }
                          `}
                        >
                          {size}
                        </button>
                      ))}
                   </div>
                </div>

                {/* Focus & Clarity */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                       <div className="flex justify-between mb-2">
                          <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1">
                            <Focus size={12}/> 焦点/虚化
                          </label>
                          <span className="text-[10px] text-slate-400">{focusMode < 40 ? "虚化" : focusMode > 60 ? "全焦" : "标准"}</span>
                       </div>
                       <input 
                          type="range" min={0} max={100} value={focusMode} 
                          onChange={(e) => setFocusMode(parseInt(e.target.value))}
                          className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500 dark:bg-slate-700"
                       />
                    </div>
                    
                    <div>
                       <div className="flex justify-between mb-2">
                          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">清晰度</label>
                       </div>
                       <select 
                          value={clarity}
                          onChange={(e) => setClarity(e.target.value as ClarityLevel)}
                          className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 bg-white dark:bg-slate-900 focus:border-yellow-500 focus:outline-none"
                       >
                          {Object.values(ClarityLevel).map(l => (
                             <option key={l} value={l}>{l}</option>
                          ))}
                       </select>
                    </div>
                </div>

                {/* Additional Prompt */}
                <div>
                   <label className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1 block">额外指令 (可选)</label>
                   <textarea
                     value={state.prompt}
                     onChange={(e) => setState(prev => ({ ...prev, prompt: e.target.value }))}
                     className="w-full h-16 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:border-yellow-500 resize-none transition-all"
                     placeholder="例如：调暗光线，增加雾气..."
                   />
                </div>

             </div>

             {/* Action Buttons */}
             <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex gap-3 bg-slate-50 dark:bg-slate-800/50 rounded-b-2xl">
                <button 
                  onClick={generate}
                  disabled={!state.originalImage || state.isGenerating}
                  className={`w-full py-3 rounded-xl font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 transform active:scale-[0.98]
                    ${!state.originalImage 
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed dark:bg-slate-700 shadow-none' 
                      : 'bg-gradient-to-r from-yellow-500 to-amber-500 text-white hover:from-yellow-400 hover:to-amber-400 shadow-yellow-500/25'
                    }
                  `}
                >
                  {state.isGenerating ? <span className="animate-pulse">生成中...</span> : <><Wand2 size={16}/> 立即生成</>}
                </button>
             </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Output & History */}
        <div className="lg:col-span-8 flex flex-col gap-6 h-full pb-10">
           
           {/* Main Display */}
           <div className="flex-1 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative flex flex-col min-h-[500px]">
              {/* Toolbar */}
              <div className="p-3 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800 shrink-0">
                  <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                    <Zap size={16} className="text-yellow-500"/> 生成结果
                  </h3>
                  
                  <div className="flex items-center gap-3">
                     {/* Watermark Toggle */}
                     <button
                       onClick={() => setRemoveWatermark(!removeWatermark)}
                       className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border
                         ${removeWatermark 
                           ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-700 dark:text-indigo-300' 
                           : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700'
                         }
                       `}
                       title="在生成时尝试去除水印和文字"
                     >
                       <Eraser size={12} />
                       {removeWatermark ? "已启用去水印" : "去除水印"}
                     </button>

                     <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1"></div>

                     {/* Aspect Ratio */}
                     <select 
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                        className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1.5 text-slate-600 focus:ring-0 cursor-pointer hover:border-yellow-500"
                     >
                        <option value={AspectRatio.SQUARE}>1:1 方形</option>
                        <option value={AspectRatio.PORTRAIT}>3:4 竖构图</option>
                        <option value={AspectRatio.LANDSCAPE}>4:3 横构图</option>
                        <option value={AspectRatio.WIDE}>16:9 宽屏</option>
                     </select>

                     {/* Wide Angle Toggle */}
                     <button 
                       onClick={() => setWideAngle(!wideAngle)}
                       className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors
                         ${wideAngle 
                            ? 'bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-400' 
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700'
                         }
                       `}
                     >
                       广角
                     </button>
                  </div>
              </div>
              
              <div className="flex-1 bg-slate-100 dark:bg-[#0b1221] p-4 flex items-center justify-center overflow-hidden relative">
                 {/* Background pattern */}
                 <div className="absolute inset-0 opacity-5 pointer-events-none" 
                    style={{ backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)', backgroundSize: '24px 24px' }} 
                 />
                 <div className="relative w-full h-full flex items-center justify-center z-10">
                    <ResultDisplay result={state.resultImage} isLoading={state.isGenerating} />
                 </div>
              </div>
           </div>

           {/* History Gallery & Style Ref Row */}
           <div className="h-56 shrink-0 grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* History */}
              <div className="md:col-span-8 lg:col-span-8 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800">
                     <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                       <History size={12}/> 历史版本
                     </h3>
                     <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full text-slate-500">{state.history.length}</span>
                  </div>
                  <div className="flex-1 overflow-x-auto p-3 flex gap-3 custom-scrollbar items-center">
                     {state.history.length === 0 && (
                        <div className="w-full text-center text-xs text-slate-400 py-4">
                           暂无历史记录，开始生成吧！
                        </div>
                     )}
                     {state.history.map((item) => (
                       <div 
                          key={item.id} 
                          className={`group relative h-full aspect-square shrink-0 rounded-xl overflow-hidden border-2 cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg
                            ${state.resultImage?.id === item.id 
                              ? 'border-yellow-500 ring-2 ring-yellow-500/10' 
                              : 'border-slate-200 dark:border-slate-700 hover:border-yellow-300'
                            }
                          `}
                          onClick={() => setState(s => ({...s, resultImage: item}))}
                       >
                          <img src={item.url} alt={`v${item.version}`} className="w-full h-full object-cover" />
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/60 backdrop-blur-md rounded text-[9px] text-white font-mono shadow-sm">
                            v{item.version}
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); deleteHistoryItem(item.id); }}
                            className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded opacity-0 group-hover:opacity-100 transition-all hover:bg-red-600 shadow-sm"
                          >
                            <Trash2 size={10} />
                          </button>
                       </div>
                     ))}
                  </div>
              </div>

              {/* Style/Reference Ref (Tabs: Reference Image or Style Preset or Saved) */}
              <div className="md:col-span-4 lg:col-span-4 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
                 
                 {/* Tabs */}
                 <div className="flex border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800">
                    <button 
                      onClick={() => setStyleTab('preset')}
                      className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-colors
                        ${styleTab === 'preset' ? 'text-yellow-600 bg-white dark:bg-slate-700/50 border-b-2 border-yellow-500' : 'text-slate-500 hover:text-slate-700'}
                      `}
                    >
                      风格预设
                    </button>
                    <button 
                      onClick={() => setStyleTab('image')}
                      className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-colors
                        ${styleTab === 'image' ? 'text-yellow-600 bg-white dark:bg-slate-700/50 border-b-2 border-yellow-500' : 'text-slate-500 hover:text-slate-700'}
                      `}
                    >
                      参考图
                    </button>
                    <button 
                      onClick={() => setStyleTab('saved')}
                      className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-colors
                        ${styleTab === 'saved' ? 'text-yellow-600 bg-white dark:bg-slate-700/50 border-b-2 border-yellow-500' : 'text-slate-500 hover:text-slate-700'}
                      `}
                    >
                      我的预设
                    </button>
                 </div>

                 <div className="flex-1 p-3 overflow-y-auto custom-scrollbar">
                    {/* Content based on Tab */}
                    {styleTab === 'image' && (
                       <div className="h-full flex flex-col">
                          {!state.styleImage ? (
                            <div 
                              onClick={() => document.getElementById('style-upload')?.click()}
                              className="flex-1 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center text-slate-400 cursor-pointer hover:border-yellow-400 hover:bg-yellow-50 dark:hover:bg-slate-700/50 transition-all gap-1"
                            >
                              <Upload size={16} />
                              <span className="text-xs">上传参考图片</span>
                              <input id="style-upload" type="file" className="hidden" onChange={(e) => e.target.files?.[0] && handleStyleImageSelected(e.target.files[0])} />
                            </div>
                          ) : (
                            <div className="flex flex-col h-full gap-2">
                               <div className="relative flex-1 group min-h-0">
                                   <img src={state.styleImagePreview!} className="w-full h-full rounded-lg object-cover" alt="style" />
                                   <button 
                                     onClick={() => setState(s => ({...s, styleImage: null, styleImagePreview: null}))}
                                     className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-red-600 shadow-sm"
                                   >
                                     <Trash2 size={12} />
                                   </button>
                               </div>
                               
                               {/* Reference Type Selector */}
                               <div className="flex bg-slate-100 dark:bg-slate-900 rounded-lg p-1 gap-1 shrink-0">
                                  {[
                                     { type: ReferenceType.STYLE, icon: Palette, label: '风格' },
                                     { type: ReferenceType.SUBJECT, icon: User, label: '主体' },
                                     { type: ReferenceType.SCENE, icon: Mountain, label: '场景' }
                                  ].map(({ type, icon: Icon, label }) => (
                                     <button
                                       key={type}
                                       onClick={() => setState(s => ({ ...s, referenceType: type }))}
                                       className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[10px] font-medium rounded-md transition-all
                                         ${state.referenceType === type
                                           ? 'bg-white dark:bg-slate-700 text-yellow-600 shadow-sm'
                                           : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                                         }
                                       `}
                                       title={label + "参考"}
                                     >
                                        <Icon size={12} />
                                        {label}
                                     </button>
                                  ))}
                               </div>
                            </div>
                          )}
                       </div>
                    )}

                    {styleTab === 'preset' && (
                       <div className="grid grid-cols-2 gap-2 h-full content-start">
                          {Object.values(StylePreset).map((preset) => (
                             <button
                               key={preset}
                               onClick={() => handlePresetSelected(preset)}
                               className={`text-[10px] px-2 py-1.5 rounded-lg border text-left truncate transition-all flex items-center gap-1.5
                                 ${state.stylePreset === preset 
                                   ? 'bg-yellow-50 border-yellow-500 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400' 
                                   : 'bg-slate-50 border-slate-100 text-slate-600 hover:border-yellow-300 dark:bg-slate-700/50 dark:border-slate-700 dark:text-slate-300'
                                 }
                               `}
                             >
                               <Brush size={10} className={state.stylePreset === preset ? "opacity-100" : "opacity-50"} />
                               {preset.split(' ')[0]}
                             </button>
                          ))}
                       </div>
                    )}

                    {styleTab === 'saved' && (
                      <div className="h-full flex flex-col gap-2">
                        {/* Create New Preset */}
                        {isSavingPreset ? (
                          <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg flex flex-col gap-2 shrink-0 animate-in fade-in slide-in-from-top-2">
                            <input 
                              type="text" 
                              value={newPresetName} 
                              onChange={(e) => setNewPresetName(e.target.value)}
                              placeholder="输入预设名称..."
                              className="text-xs p-1.5 rounded border border-slate-300 dark:border-slate-600 w-full focus:border-yellow-500 outline-none"
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button onClick={saveCurrentConfig} className="flex-1 bg-yellow-500 text-white text-[10px] py-1 rounded hover:bg-yellow-600">确定保存</button>
                              <button onClick={() => setIsSavingPreset(false)} className="flex-1 bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-300 text-[10px] py-1 rounded">取消</button>
                            </div>
                          </div>
                        ) : (
                          <button 
                            onClick={() => setIsSavingPreset(true)}
                            className="w-full py-2 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 text-xs hover:border-yellow-400 hover:text-yellow-600 hover:bg-yellow-50 dark:hover:bg-slate-700/50 transition-all flex items-center justify-center gap-2 shrink-0"
                          >
                             <Save size={14}/> 保存当前参数为预设
                          </button>
                        )}

                        {/* Saved List */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2">
                           {state.savedConfigs.length === 0 && !isSavingPreset && (
                             <div className="text-center py-6 text-slate-400 text-xs">
                               暂无保存的预设
                             </div>
                           )}
                           {state.savedConfigs.map(config => (
                             <div key={config.id} className="group bg-white dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg p-2 hover:border-yellow-400 transition-colors flex items-center justify-between">
                                <div onClick={() => loadConfig(config)} className="cursor-pointer flex-1">
                                   <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-0.5 flex items-center gap-1">
                                      <Bookmark size={10} className="text-yellow-500" /> {config.name}
                                   </div>
                                   <div className="text-[9px] text-slate-400 truncate">
                                     Pan:{config.pan}° | {config.stylePreset !== StylePreset.NONE ? config.stylePreset.split(' ')[0] : '无风格'}
                                   </div>
                                </div>
                                <button onClick={() => deleteConfig(config.id)} className="text-slate-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Trash2 size={12} />
                                </button>
                             </div>
                           ))}
                        </div>
                      </div>
                    )}
                 </div>
              </div>

           </div>
        </div>
      </div>
    </div>
  );
};

export default App;
