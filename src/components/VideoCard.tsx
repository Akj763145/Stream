import React from 'react';
import { Play, Share2, MoreVertical, Clock, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/src/lib/utils';

interface VideoCardProps {
  video: {
    id: string;
    title: string;
    thumbnailUrl?: string;
    duration?: number;
    views: number;
    createdAt: any;
    authorName: string;
  };
  onClick: () => void;
  onShare: (e: React.MouseEvent) => void;
}

export default function VideoCard({ video, onClick, onShare }: VideoCardProps) {
  const formattedDate = React.useMemo(() => {
    try {
      if (!video.createdAt?.toDate) return 'Recently';
      const date = video.createdAt.toDate();
      if (isNaN(date.getTime())) return 'Recently';
      return formatDistanceToNow(date, { addSuffix: true });
    } catch (err) {
      return 'Recently';
    }
  }, [video.createdAt]);

  return (
    <div 
      onClick={onClick}
      className="group cursor-pointer space-y-3"
    >
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-white/5 border border-white/10 transition-transform duration-300 group-hover:-translate-y-1">
        {video.thumbnailUrl ? (
          <img 
            src={video.thumbnailUrl} 
            alt={video.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white/5 to-white/10">
            <Play className="w-12 h-12 text-white/20" />
          </div>
        )}
        
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
          <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center shadow-xl transform scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-6 h-6 text-black fill-current ml-1" />
          </div>
        </div>

        {video.duration && (
          <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/80 backdrop-blur-md rounded-md text-[10px] font-bold tracking-wider uppercase">
            {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white group-hover:text-orange-500 transition-colors truncate">
            {video.title}
          </h3>
          <div className="flex items-center gap-2 text-xs text-white/40 mt-1">
            <span>{video.authorName}</span>
            <span>•</span>
            <span>{video.views} views</span>
            <span>•</span>
            <span>{formattedDate}</span>
          </div>
        </div>
        
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onShare(e);
          }}
          className="p-2 h-fit hover:bg-white/10 rounded-full transition-colors text-white/40 hover:text-white"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
