import React, { useState } from 'react';
import { X, Copy, Check, Share2, Twitter, Facebook, Link as LinkIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl: string;
  videoTitle: string;
}

export default function ShareModal({ isOpen, onClose, videoUrl, videoTitle }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(videoUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
        className="relative w-full max-w-md bg-[#121212] border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="p-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">Share Video</h2>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <p className="text-sm text-white/60 mb-6">
            Anyone with this link can view <span className="text-white font-medium">"{videoTitle}"</span>
          </p>

          <div className="flex items-center gap-2 p-2 bg-white/5 border border-white/10 rounded-2xl mb-8">
            <div className="flex-1 px-3 py-2 text-sm text-white/40 truncate font-mono">
              {videoUrl}
            </div>
            <button
              onClick={handleCopy}
              className={cn(
                "px-4 py-2 rounded-xl font-bold text-sm transition-all flex items-center gap-2",
                copied ? "bg-green-500 text-white" : "bg-orange-500 text-black hover:bg-orange-600"
              )}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copy
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <ShareButton icon={<Twitter className="w-5 h-5" />} label="Twitter" color="hover:bg-[#1DA1F2]/10 hover:text-[#1DA1F2]" />
            <ShareButton icon={<Facebook className="w-5 h-5" />} label="Facebook" color="hover:bg-[#1877F2]/10 hover:text-[#1877F2]" />
            <ShareButton icon={<LinkIcon className="w-5 h-5" />} label="Other" color="hover:bg-white/10 hover:text-white" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function ShareButton({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <button className={cn(
      "flex flex-col items-center gap-2 p-4 rounded-2xl bg-white/5 border border-white/5 transition-all duration-300 group",
      color
    )}>
      <div className="p-3 rounded-full bg-white/5 group-hover:bg-transparent transition-colors">
        {icon}
      </div>
      <span className="text-xs font-medium opacity-60 group-hover:opacity-100 transition-opacity">{label}</span>
    </button>
  );
}
