import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Play, Pause, Volume2, VolumeX, Maximize, Settings, 
  SkipBack, SkipForward, Download, ArrowLeft, Loader2,
  Check, ChevronRight
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface VideoPlayerProps {
  url: string;
  title?: string;
  poster?: string;
  onBack?: () => void;
  onNext?: () => void;
}

export default function VideoPlayer({ url, title, poster, onBack, onNext }: VideoPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [played, setPlayed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isWaiting, setIsWaiting] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  
  const playerRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-hide controls logic
  const hideControls = useCallback(() => {
    if (playing && !showSettings && !seeking) {
      setShowControls(false);
    }
  }, [playing, showSettings, seeking]);

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(hideControls, 3000);
  }, [hideControls]);

  useEffect(() => {
    resetControlsTimer();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [resetControlsTimer]);

  const handlePlayPause = () => {
    if (playerRef.current) {
      if (playing) {
        playerRef.current.pause();
      } else {
        playerRef.current.play();
      }
    }
    resetControlsTimer();
  };

  const handleSkip = (amount: number) => {
    if (playerRef.current) {
      playerRef.current.currentTime += amount;
    }
    resetControlsTimer();
  };

  const handleToggleMute = () => {
    if (playerRef.current) {
      const newMuted = !muted;
      setMuted(newMuted);
      playerRef.current.muted = newMuted;
    }
    resetControlsTimer();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (playerRef.current) {
      playerRef.current.volume = val;
      playerRef.current.muted = val === 0;
      setMuted(val === 0);
    }
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setPlayed(val);
  };

  const handleSeekMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    setSeeking(false);
    if (playerRef.current) {
      const val = parseFloat((e.target as HTMLInputElement).value);
      playerRef.current.currentTime = val * duration;
    }
    resetControlsTimer();
  };

  const handleSeekTouchEnd = (e: React.TouchEvent<HTMLInputElement>) => {
    setSeeking(false);
    if (playerRef.current) {
      const val = parseFloat((e.target as HTMLInputElement).value);
      playerRef.current.currentTime = val * duration;
    }
    resetControlsTimer();
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    // If controls are hidden, show them
    if (!showControls) {
      resetControlsTimer();
      return;
    }
    
    // If clicking the video itself (not controls), toggle play/pause
    if (!(e.target as HTMLElement).closest('.video-controls')) {
      handlePlayPause();
    }
  };

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      } else {
        document.exitFullscreen();
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    // Only toggle fullscreen if not clicking controls
    if (!(e.target as HTMLElement).closest('.video-controls')) {
      handleFullscreen();
    }
  };

  const handlePlaybackRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (playerRef.current) {
      playerRef.current.playbackRate = rate;
    }
    setShowSettings(false);
  };

  const formatTime = (seconds: number) => {
    const date = new Date(seconds * 1000);
    const hh = date.getUTCHours();
    const mm = date.getUTCMinutes();
    const ss = date.getUTCSeconds().toString().padStart(2, '0');
    if (hh) {
      return `${hh}:${mm.toString().padStart(2, '0')}:${ss}`;
    }
    return `${mm}:${ss}`;
  };

  const handleProgressBarHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    setHoverTime(percentage * duration);
  };

  return (
    <div 
      ref={containerRef}
      onMouseMove={resetControlsTimer}
      onTouchStart={resetControlsTimer}
      onDoubleClick={handleDoubleClick}
      onClick={handleContainerClick}
      className={cn(
        "relative group aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-white/10 select-none",
        !showControls && playing && "cursor-none"
      )}
    >
      <div className="relative w-full h-full">
        <video
          key={url}
          ref={playerRef}
          src={url}
          poster={poster}
          className="w-full h-full object-contain"
          playsInline
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onWaiting={() => setIsWaiting(true)}
          onPlaying={() => setIsWaiting(false)}
          onLoadStart={() => setIsLoading(true)}
          onLoadedData={() => setIsLoading(false)}
          onTimeUpdate={(e) => {
            const video = e.currentTarget;
            if (!seeking) {
              setPlayed(video.currentTime / video.duration);
            }
          }}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration);
            setIsLoading(false);
          }}
          onError={(e) => {
            const err = e.currentTarget.error;
            console.error('Video error:', err?.code, err?.message);
            setIsLoading(false);
            // Show a more helpful error in console
            if (err?.code === 4) {
              console.error('Video source not supported or could not be loaded. Check if the file is still in Google Drive.');
            }
          }}
        />

        {/* Loading Spinner */}
        <AnimatePresence>
          {(isLoading || isWaiting) && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-[2px] z-20 pointer-events-none"
            >
              <Loader2 className="w-16 h-16 text-orange-500 animate-spin" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Big Play Button (Initial) */}
        {!playing && !played && !isLoading && (
          <div 
            onClick={(e) => {
              e.stopPropagation();
              handlePlayPause();
            }}
            className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black/20 z-10"
          >
            <motion.div 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="w-24 h-24 bg-orange-500 rounded-full flex items-center justify-center shadow-2xl shadow-orange-500/40"
            >
              <Play className="w-12 h-12 text-black fill-current ml-1" />
            </motion.div>
          </div>
        )}
      </div>

      {/* Top Navigation */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-0 left-0 right-0 p-3 sm:p-6 bg-gradient-to-b from-black/80 to-transparent z-30 flex items-center gap-2 sm:gap-4"
          >
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onBack?.();
              }}
              className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="flex-1 min-w-0">
              <h2 className="text-base sm:text-xl font-bold truncate">{title || 'Untitled Video'}</h2>
              <p className="text-[10px] sm:text-xs text-white/60">Streaming from Google Drive</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Controls Overlay */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="video-controls absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex flex-col justify-end p-6 z-30"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Progress Bar */}
            <div 
              className="group/progress relative h-2 sm:h-1 sm:hover:h-2 mb-6 bg-white/20 rounded-full cursor-pointer transition-all duration-200"
              onMouseMove={handleProgressBarHover}
              onMouseLeave={() => setHoverTime(null)}
            >
              <div className="absolute -inset-y-4 inset-x-0 z-0" /> {/* Larger hit area */}
              <input
                type="range"
                min={0}
                max={0.999999}
                step="any"
                value={played}
                onMouseDown={() => setSeeking(true)}
                onTouchStart={() => setSeeking(true)}
                onChange={handleSeekChange}
                onMouseUp={handleSeekMouseUp}
                onTouchEnd={handleSeekTouchEnd}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              
              {/* Timestamp Preview */}
              {hoverTime !== null && (
                <div 
                  className="absolute bottom-full mb-2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 rounded text-[10px] font-mono whitespace-nowrap"
                  style={{ left: `${(hoverTime / duration) * 100}%` }}
                >
                  {formatTime(hoverTime)}
                </div>
              )}

              {/* Red Seek Bar */}
              <div
                className="absolute left-0 top-0 h-full bg-red-600 rounded-full transition-all duration-100"
                style={{ width: `${played * 100}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-red-600 rounded-full shadow-lg scale-0 group-hover/progress:scale-100 transition-transform" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-1 sm:gap-6">
                {/* Skip Back */}
                <button
                  onClick={() => handleSkip(-10)}
                  className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors text-white/80 hover:text-white"
                  title="Skip back 10s"
                >
                  <SkipBack className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* Play/Pause */}
                <button
                  onClick={handlePlayPause}
                  className="p-2.5 sm:p-3 bg-white text-black rounded-full hover:scale-110 transition-transform shadow-xl"
                >
                  {playing ? (
                    <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
                  )}
                </button>

                {/* Skip Forward */}
                <button
                  onClick={() => handleSkip(10)}
                  className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors text-white/80 hover:text-white"
                  title="Skip forward 10s"
                >
                  <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* Volume (Hidden on very small screens) */}
                <div className="hidden min-[400px]:flex items-center gap-2 group/volume ml-1 sm:ml-2">
                  <button
                    onClick={handleToggleMute}
                    className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-5 h-5 sm:w-6 sm:h-6" />
                    ) : (
                      <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step="any"
                    value={muted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-0 group-hover/volume:w-20 sm:group-hover/volume:w-24 transition-all duration-300 accent-white cursor-pointer"
                  />
                </div>

                {/* Time */}
                <div className="hidden md:block text-xs sm:text-sm font-medium tabular-nums text-white/60">
                  <span className="text-white">{formatTime(played * duration)}</span>
                  <span className="mx-1">/</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-2">
                {/* Next Episode */}
                {onNext && (
                  <button 
                    onClick={onNext}
                    className="hidden lg:flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs sm:text-sm font-bold transition-all"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}

                {/* Settings */}
                <div className="relative">
                  <button 
                    onClick={() => setShowSettings(!showSettings)}
                    className={cn(
                      "p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-all",
                      showSettings && "bg-white/20 rotate-45"
                    )}
                  >
                    <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>

                  <AnimatePresence>
                    {showSettings && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                        className="absolute bottom-full right-0 mb-4 w-48 bg-black/95 border border-white/10 rounded-2xl p-2 shadow-2xl backdrop-blur-xl"
                      >
                        <div className="p-2 text-[10px] font-bold text-white/40 uppercase tracking-wider">Playback Speed</div>
                        {[0.5, 1, 1.5, 2].map(rate => (
                          <button
                            key={rate}
                            onClick={() => handlePlaybackRateChange(rate)}
                            className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/10 rounded-lg text-sm transition-colors"
                          >
                            <span>{rate === 1 ? 'Normal' : `${rate}x`}</span>
                            {playbackRate === rate && <Check className="w-4 h-4 text-orange-500" />}
                          </button>
                        ))}
                        <div className="mt-2 pt-2 border-t border-white/10">
                          <div className="p-2 text-[10px] font-bold text-white/40 uppercase tracking-wider">Subtitles</div>
                          <button className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/10 rounded-lg text-sm text-white/40 cursor-not-allowed">
                            <span>Off</span>
                            <Check className="w-4 h-4 text-orange-500" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Download */}
                <a 
                  href={url} 
                  download 
                  className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors text-white/60 hover:text-white"
                  title="Download video"
                >
                  <Download className="w-5 h-5 sm:w-6 sm:h-6" />
                </a>

                {/* Fullscreen */}
                <button
                  onClick={handleFullscreen}
                  className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <Maximize className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
