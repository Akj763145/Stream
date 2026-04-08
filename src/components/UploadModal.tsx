import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, FileVideo, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File, title: string) => Promise<void>;
  uploadProgress: number;
  isUploading: boolean;
  isPaused: boolean;
  onTogglePause: () => void;
}

export default function UploadModal({ 
  isOpen, 
  onClose, 
  onUpload, 
  uploadProgress, 
  isUploading,
  isPaused,
  onTogglePause
}: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0];
    if (selectedFile) {
      if (selectedFile.size > 2000 * 1024 * 1024) { // 2GB limit
        setError('File size exceeds 2GB limit.');
        return;
      }
      setFile(selectedFile);
      setTitle(selectedFile.name.replace(/\.[^/.]+$/, ""));
      setError(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'video/*': [] },
    multiple: false,
    disabled: isUploading
  });

  const handleUpload = async () => {
    if (!file || !title.trim()) return;
    try {
      await onUpload(file, title);
      setFile(null);
      setTitle('');
      onClose();
    } catch (err) {
      setError('Upload failed. Please try again.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="relative w-full max-w-xl bg-[#121212] border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="p-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">Upload Video</h2>
            <button 
              onClick={onClose}
              disabled={isUploading}
              className="p-2 hover:bg-white/10 rounded-full transition-colors disabled:opacity-50"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {!file ? (
            <div
              {...getRootProps()}
              className={cn(
                "border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center gap-4 transition-all duration-300 cursor-pointer",
                isDragActive ? "border-orange-500 bg-orange-500/5" : "border-white/10 hover:border-white/20 hover:bg-white/5"
              )}
            >
              <input {...getInputProps()} />
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center">
                <Upload className={cn("w-8 h-8 transition-colors", isDragActive ? "text-orange-500" : "text-white/40")} />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium">Drag & drop video here</p>
                <p className="text-sm text-white/40 mt-1">MP4, WebM, MKV up to 2GB</p>
              </div>
              <button className="mt-4 px-6 py-2 bg-white text-black font-semibold rounded-full hover:bg-orange-500 hover:text-black transition-colors">
                Select File
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-4 bg-white/5 rounded-2xl flex items-center gap-4 border border-white/10">
                <div className="w-12 h-12 bg-orange-500/10 rounded-xl flex items-center justify-center">
                  <FileVideo className="w-6 h-6 text-orange-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{file.name}</p>
                  <p className="text-xs text-white/40">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                </div>
                {!isUploading && (
                  <button 
                    onClick={() => setFile(null)}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4 text-white/40" />
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/60 ml-1">Video Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isUploading}
                  placeholder="Enter a title for your video"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all disabled:opacity-50"
                />
              </div>

              {isUploading ? (
                <div className="space-y-4">
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-orange-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <span className="text-white/60 flex items-center gap-2">
                        {!isPaused && <Loader2 className="w-4 h-4 animate-spin" />}
                        {isPaused ? 'Paused' : 'Uploading...'}
                      </span>
                      <button 
                        onClick={onTogglePause}
                        className="text-orange-500 hover:text-orange-400 font-bold transition-colors"
                      >
                        {isPaused ? 'Resume' : 'Pause'}
                      </button>
                    </div>
                    <span className="font-bold">{Math.round(uploadProgress)}%</span>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleUpload}
                  disabled={!title.trim()}
                  className="w-full py-4 bg-orange-500 text-black font-bold rounded-xl hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:hover:bg-orange-500"
                >
                  Start Upload
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-500 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
