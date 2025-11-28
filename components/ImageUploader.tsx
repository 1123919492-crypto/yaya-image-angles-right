import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';

interface ImageUploaderProps {
  imagePreview: string | null;
  onImageSelected: (file: File) => void;
  onClear: () => void;
  variant?: 'primary' | 'compact';
  label?: string;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ 
  imagePreview, 
  onImageSelected, 
  onClear, 
  variant = 'primary',
  label = "点击上传"
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageSelected(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onImageSelected(file);
    }
  };

  const isCompact = variant === 'compact';
  const containerHeight = isCompact ? 'h-32 min-h-[128px]' : 'h-full min-h-[300px]';

  if (imagePreview) {
    return (
      <div className={`relative w-full ${containerHeight} bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-lg group`}>
        <img 
          src={imagePreview} 
          alt="Preview" 
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={onClear}
            className="p-1.5 bg-red-500/80 hover:bg-red-600 text-white rounded-full backdrop-blur-sm transition-colors"
          >
            <X size={14} />
          </button>
        </div>
        {variant === 'primary' && (
           <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-white text-sm font-medium">
            原始图片
          </div>
        )}
      </div>
    );
  }

  return (
    <div 
      className={`relative w-full ${containerHeight} flex flex-col items-center justify-center border-2 border-dashed rounded-xl transition-all duration-200 cursor-pointer
        ${isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-600 hover:border-slate-500 hover:bg-slate-800/50'}
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
    >
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept="image/*"
      />
      <div className="flex flex-col items-center gap-2 text-slate-400">
        <div className={`p-2 rounded-full ${isDragging ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700/50'}`}>
          <Upload size={isCompact ? 20 : 32} />
        </div>
        <div className="text-center">
          <p className={`${isCompact ? 'text-xs' : 'text-lg'} font-medium text-slate-200`}>{label}</p>
          {!isCompact && <p className="text-sm mt-1">支持 JPG, PNG</p>}
        </div>
      </div>
    </div>
  );
};

export default ImageUploader;
