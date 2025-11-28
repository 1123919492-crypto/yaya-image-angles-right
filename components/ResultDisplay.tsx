import React from 'react';
import { Download, Maximize2, Sparkles, Loader2 } from 'lucide-react';
import { GeneratedImage } from '../types';

interface ResultDisplayProps {
  result: GeneratedImage | null;
  isLoading: boolean;
}

const ResultDisplay: React.FC<ResultDisplayProps> = ({ result, isLoading }) => {
  if (isLoading) {
    return (
      <div className="w-full h-full min-h-[300px] bg-slate-800/50 rounded-xl border border-slate-700 flex flex-col items-center justify-center text-slate-400 gap-4 animate-pulse">
        <Loader2 size={48} className="animate-spin text-indigo-500" />
        <p className="font-medium">正在导演场景...</p>
        <p className="text-xs text-slate-500 max-w-xs text-center">Gemini 正在分析您的图片并应用您的指令。这可能需要一点时间。</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="w-full h-full min-h-[300px] bg-slate-800/30 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center text-slate-600 gap-3">
        <Sparkles size={48} className="opacity-20" />
        <p className="font-medium opacity-50">AI 生成的结果将显示在这里</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[300px] bg-slate-900 rounded-xl overflow-hidden border border-indigo-500/50 shadow-xl shadow-indigo-900/20 group">
      <img 
        src={result.url} 
        alt="Generated" 
        className="w-full h-full object-contain bg-black/40"
      />
      
      <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <a 
          href={result.url} 
          download={`gemini-scene-${result.timestamp}.png`}
          className="p-2 bg-slate-900/80 hover:bg-indigo-600 text-white rounded-lg backdrop-blur-sm transition-colors border border-slate-700"
          title="下载"
        >
          <Download size={18} />
        </a>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-indigo-950/90 to-transparent text-indigo-100 text-sm font-medium border-t border-indigo-500/20">
        <div className="flex items-center gap-2">
           <Sparkles size={14} className="text-indigo-400" />
           生成的场景
        </div>
      </div>
    </div>
  );
};

export default ResultDisplay;