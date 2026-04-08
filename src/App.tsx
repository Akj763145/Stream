import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/src/components/Layout';
import VideoCard from '@/src/components/VideoCard';
import VideoPlayer from '@/src/components/VideoPlayer';
import UploadModal from '@/src/components/UploadModal';
import ShareModal from '@/src/components/ShareModal';
import { VideoMetadata } from '@/src/types';
import { Play, Search, Filter, Plus, Share2, ArrowLeft, Loader2, LogOut, User, RefreshCw, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Error Boundary Component
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('App Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
            <AlertTriangle className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Something went wrong</h1>
          <p className="text-white/60 mb-8 max-w-md">
            The application encountered an unexpected error. Please try refreshing the page.
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="px-8 py-3 bg-orange-500 text-black font-bold rounded-xl hover:bg-orange-600 transition-all"
          >
            Refresh Page
          </button>
          {process.env.NODE_ENV !== 'production' && (
            <pre className="mt-8 p-4 bg-white/5 rounded-xl text-left text-xs text-red-400 overflow-auto max-w-full">
              {this.state.error?.toString()}
            </pre>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'library' | 'upload' | 'profile'>('library');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<VideoMetadata | null>(null);
  const [sharingVideo, setSharingVideo] = useState<VideoMetadata | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploadStateRef = useRef<{ 
    isPaused: boolean, 
    sessionId?: string, 
    file?: File, 
    title?: string,
    uploadedBytes: number
  }>({ isPaused: false, uploadedBytes: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [publicVideo, setPublicVideo] = useState<VideoMetadata | null>(null);

  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/v/')) {
      const videoId = path.split('/v/')[1];
      fetchPublicVideo(videoId);
    }
  }, []);

  const fetchPublicVideo = async (id: string) => {
    try {
      const response = await fetch(`/api/videos/${id}`);
      if (response.ok) {
        const data = await response.json();
        setPublicVideo({
          ...data,
          createdAt: { toDate: () => new Date(data.createdAt) }
        });
      }
    } catch (error) {
      console.error('Failed to fetch public video:', error);
    }
  };

  const [videos, setVideos] = useState<VideoMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const [debugInfo, setDebugInfo] = useState<any>(null);

  const [showDebug, setShowDebug] = useState(false);

  const checkAuthStatus = async () => {
    try {
      const response = await fetch(`/api/auth/status?t=${Date.now()}`);
      const data = await response.json();
      console.log('Auth status check result:', data.authenticated);
      setIsAuthenticated(data.authenticated);
      setDebugInfo(data);
      if (data.authenticated) {
        fetchVideos();
      }
    } catch (error) {
      console.error('Failed to check auth status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      const response = await fetch('/api/auth/url');
      const { url } = await response.json();
      const authWindow = window.open(url, 'google_auth', 'width=600,height=700');
      
      if (!authWindow) {
        alert('Please allow popups to connect your Google Drive.');
        return;
      }

      const handleMessage = (event: MessageEvent) => {
        // Check origin for security
        if (!event.origin.endsWith('.run.app') && !event.origin.includes('localhost')) {
          return;
        }

        if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
          console.log('OAuth Success received');
          setIsAuthenticated(true);
          fetchVideos();
          window.removeEventListener('message', handleMessage);
        }
      };
      window.addEventListener('message', handleMessage);

      // Fallback: Check if window is closed
      const checkWindow = setInterval(() => {
        if (authWindow.closed) {
          clearInterval(checkWindow);
          checkAuthStatus(); // Re-verify status when window closes
        }
      }, 1000);
    } catch (error) {
      console.error('Failed to get auth URL:', error);
    }
  };

  const fetchVideos = async () => {
    try {
      const response = await fetch('/api/videos');
      if (response.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      const data = await response.json();
      setVideos(data.map((v: any) => ({
        ...v,
        createdAt: { toDate: () => new Date(v.createdAt) }
      })));
    } catch (error) {
      console.error('Failed to fetch videos:', error);
    }
  };

  const handleUpload = async (file: File, title: string) => {
    setIsUploading(true);
    setIsPaused(false);
    setUploadProgress(0);
    
    uploadStateRef.current = { 
      isPaused: false, 
      file, 
      title, 
      uploadedBytes: 0 
    };

    try {
      const initRes = await fetch('/api/upload/resumable/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: title,
          mimeType: file.type || 'video/mp4',
          size: file.size
        })
      });
      
      if (!initRes.ok) throw new Error('Failed to initialize upload');
      const { sessionId } = await initRes.json();
      uploadStateRef.current.sessionId = sessionId;

      await uploadNextChunk();
    } catch (err: any) {
      console.error('Upload failed:', err);
      alert('Upload failed: ' + err.message);
      setIsUploading(false);
    }
  };

  const uploadNextChunk = async () => {
    const { file, sessionId, uploadedBytes, isPaused: paused } = uploadStateRef.current;
    if (!file || !sessionId || paused) return;

    const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks
    const end = Math.min(uploadedBytes + CHUNK_SIZE, file.size);
    const chunk = file.slice(uploadedBytes, end);
    
    try {
      const res = await fetch(`/api/upload/resumable/chunk/${sessionId}`, {
        method: 'PUT',
        headers: {
          'Content-Range': `bytes ${uploadedBytes}-${end - 1}/${file.size}`,
          'Content-Type': file.type || 'application/octet-stream'
        },
        body: chunk
      });

      if (res.status === 308) {
        uploadStateRef.current.uploadedBytes = end;
        setUploadProgress((end / file.size) * 100);
        await uploadNextChunk();
      } else if (res.ok) {
        const newVideo = await res.json();
        setVideos(prev => [{
          ...newVideo,
          createdAt: { toDate: () => new Date(newVideo.createdAt) }
        }, ...prev]);
        setIsUploading(false);
        setIsUploadModalOpen(false);
        fetchVideos();
      } else {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Chunk upload failed');
      }
    } catch (err: any) {
      console.error('Chunk upload error:', err);
      setIsPaused(true);
      uploadStateRef.current.isPaused = true;
    }
  };

  const togglePauseResume = () => {
    const newPaused = !isPaused;
    setIsPaused(newPaused);
    uploadStateRef.current.isPaused = newPaused;
    if (!newPaused) {
      uploadNextChunk();
    }
  };

  const handleShare = (video: VideoMetadata) => {
    setSharingVideo(video);
    setIsShareModalOpen(true);
  };

  const handleLogout = async () => {
    try {
      console.log('Attempting logout...');
      await fetch('/api/auth/logout', { method: 'POST' });
      setIsAuthenticated(false);
      setVideos([]);
      setDebugInfo(prev => prev ? { ...prev, authenticated: false } : null);
      // Hard reload to clear any stuck state
      window.location.reload();
    } catch (error) {
      console.error('Logout failed:', error);
      // Even if API fails, try to clear local state and reload
      setIsAuthenticated(false);
      window.location.reload();
    }
  };

  const filteredVideos = videos.filter(v => 
    v && v.title && v.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center gap-4 text-white">
        <Loader2 className="w-12 h-12 animate-spin text-orange-500" />
        <p className="text-white/60 font-medium animate-pulse">Initializing StreamShare...</p>
      </div>
    );
  }

  if (publicVideo) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white p-8">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center">
                <Play className="w-6 h-6 text-black fill-current" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">StreamShare</h1>
            </div>
            <button 
              onClick={() => window.location.href = '/'}
              className="px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all text-sm font-medium"
            >
              Go to App
            </button>
          </div>

          <VideoPlayer 
            url={publicVideo.url} 
            title={publicVideo.title} 
            poster={publicVideo.thumbnailUrl}
            onBack={() => window.location.href = '/'}
          />

          <div className="space-y-4">
            <h1 className="text-4xl font-bold">{publicVideo.title}</h1>
            <div className="flex items-center gap-4 text-white/40">
              <span>{publicVideo.authorName}</span>
              <span>•</span>
              <span>{publicVideo.views.toLocaleString()} views</span>
              <span>•</span>
              <span>{publicVideo.createdAt.toDate().toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Layout 
        activeTab={activeTab} 
        onTabChange={setActiveTab}
        isAuthenticated={isAuthenticated}
        onConnect={handleConnect}
        onLogout={handleLogout}
      >
      <AnimatePresence mode="wait">
        {selectedVideo ? (
          <motion.div
            key="player"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <button 
              onClick={() => setSelectedVideo(null)}
              className="flex items-center gap-2 text-white/60 hover:text-white transition-colors group"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              Back to Library
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                <VideoPlayer 
                  url={selectedVideo.url} 
                  title={selectedVideo.title} 
                  poster={selectedVideo.thumbnailUrl}
                  onBack={() => setSelectedVideo(null)}
                  onNext={() => {
                    const currentIndex = videos.findIndex(v => v.id === selectedVideo.id);
                    if (currentIndex < videos.length - 1) {
                      setSelectedVideo(videos[currentIndex + 1]);
                    }
                  }}
                />
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold">{selectedVideo.title}</h1>
                    <div className="flex items-center gap-3 text-white/40 mt-2">
                      <span>{selectedVideo.views.toLocaleString()} views</span>
                      <span>•</span>
                      <span>{selectedVideo.createdAt.toDate().toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleShare(selectedVideo)}
                    className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all"
                  >
                    <Share2 className="w-5 h-5" />
                    Share
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                <h2 className="text-xl font-bold">Up Next</h2>
                <div className="space-y-4">
                  {videos.filter(v => v.id !== selectedVideo.id).map(video => (
                    <div 
                      key={video.id}
                      onClick={() => setSelectedVideo(video)}
                      className="flex gap-4 group cursor-pointer"
                    >
                      <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-white/5 flex-shrink-0">
                        <img 
                          src={video.thumbnailUrl} 
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-sm line-clamp-2 group-hover:text-orange-500 transition-colors">
                          {video.title}
                        </h3>
                        <p className="text-xs text-white/40 mt-1">{video.authorName}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ) : activeTab === 'profile' ? (
          <motion.div
            key="profile"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-2xl mx-auto space-y-8"
          >
            <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-8">
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 rounded-full bg-orange-500/20 flex items-center justify-center border-2 border-orange-500/30">
                  <User className="w-12 h-12 text-orange-500" />
                </div>
                <div>
                  <h2 className="text-3xl font-bold">Your Profile</h2>
                  <p className="text-white/40">
                    {isAuthenticated ? 'Connected to Google Drive' : 'Not connected'}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider">Account Actions</h3>
                {isAuthenticated ? (
                  <button 
                    onClick={handleLogout}
                    className="w-full py-4 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all"
                  >
                    <LogOut className="w-5 h-5" />
                    Disconnect Google Drive
                  </button>
                ) : (
                  <button 
                    onClick={handleConnect}
                    className="w-full py-4 bg-white text-black rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-white/90 transition-all"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Connect Google Drive
                  </button>
                )}
              </div>

              <div className="pt-8 border-t border-white/10 space-y-4">
                <button 
                  onClick={() => setShowDebug(true)}
                  className="block text-sm text-orange-500/60 hover:text-orange-500 underline"
                >
                  Troubleshoot Connection (Debug Info)
                </button>
                <button 
                  onClick={() => window.location.reload()}
                  className="block text-sm text-white/40 hover:text-white underline"
                >
                  Force Refresh App (Fixes upload issues)
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="library"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-12"
          >
            {/* Hero Section */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-orange-500/20 to-purple-500/20 border border-white/10 p-12">
              <div className="relative z-10 max-w-2xl">
                <h1 className="text-5xl font-bold tracking-tight mb-4 leading-tight">
                  Your Personal <span className="text-orange-500">Video Cloud</span>
                </h1>
                <p className="text-lg text-white/60 mb-8">
                  Connect your Google Drive to use your 5TB storage. Upload, manage, and share your videos with ease.
                </p>
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  {isAuthenticated ? (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <button 
                        onClick={() => setIsUploadModalOpen(true)}
                        className="px-8 py-4 bg-orange-500 text-black font-bold rounded-2xl hover:bg-orange-600 transition-all flex items-center gap-2 shadow-xl shadow-orange-500/20"
                      >
                        <Plus className="w-5 h-5" />
                        Upload New Video
                      </button>
                      <button 
                        onClick={handleLogout}
                        className="px-8 py-4 bg-white/5 text-white font-bold rounded-2xl hover:bg-white/10 border border-white/10 transition-all flex items-center gap-2"
                      >
                        <LogOut className="w-5 h-5" />
                        Logout
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-4">
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <button 
                          onClick={handleConnect}
                          className="px-8 py-4 bg-white text-black font-bold rounded-2xl hover:bg-white/90 transition-all flex items-center gap-2 shadow-xl shadow-white/10"
                        >
                          <Play className="w-5 h-5 fill-current" />
                          Connect Google Drive
                        </button>
                        <button 
                          onClick={checkAuthStatus}
                          className="px-6 py-4 bg-white/5 text-white/60 hover:text-white font-medium rounded-2xl border border-white/10 transition-all"
                        >
                          Already logged in? Refresh
                        </button>
                      </div>
                      <div className="flex items-center gap-4">
                        <button 
                          onClick={() => setShowDebug(true)}
                          className="text-xs text-orange-500/60 hover:text-orange-500 underline"
                        >
                          Troubleshoot Connection (Debug Info)
                        </button>
                        <span className="text-white/20">•</span>
                        <a 
                          href={window.location.href} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-white/40 hover:text-white underline"
                        >
                          Open in New Tab (Recommended)
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="absolute top-0 right-0 w-1/2 h-full opacity-20 pointer-events-none">
                <div className="absolute inset-0 bg-gradient-to-l from-[#0a0a0a] to-transparent z-10" />
                <img 
                  src="https://picsum.photos/seed/stream/800/800" 
                  alt="Hero"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>

            {/* Debug Modal */}
            <AnimatePresence>
              {showDebug && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowDebug(false)}
                    className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                  />
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="relative w-full max-w-lg bg-[#1a1a1a] border border-white/10 rounded-3xl p-6 shadow-2xl overflow-hidden"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-xl font-bold">Troubleshooting</h2>
                      <button 
                        onClick={() => setShowDebug(false)}
                        className="p-2 hover:bg-white/5 rounded-xl transition-colors"
                      >
                        <Plus className="w-6 h-6 rotate-45" />
                      </button>
                    </div>

                    <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
                      <div className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Login Status:</span>
                          <span className={isAuthenticated ? 'text-green-500 font-bold' : 'text-red-500 font-bold'}>
                            {isAuthenticated ? 'Authenticated' : 'Not Logged In'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-white/60">Iframe Mode:</span>
                          <span>{window.self !== window.top ? 'Yes (Restricted)' : 'No (Recommended)'}</span>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider">Server Configuration</h3>
                        <div className="grid grid-cols-1 gap-2">
                          {[
                            { label: 'SESSION_SECRET', status: debugInfo?.hasSessionSecret },
                            { label: 'GOOGLE_CLIENT_ID', status: debugInfo?.hasClientId },
                            { label: 'GOOGLE_CLIENT_SECRET', status: debugInfo?.hasClientSecret },
                            { label: 'APP_URL', status: debugInfo?.appUrl },
                          ].map(item => (
                            <div key={item.label} className="flex items-center justify-between p-3 bg-white/5 rounded-xl text-sm">
                              <span>{item.label}</span>
                              <span>{item.status ? '✅ Set' : '❌ Missing'}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {debugInfo?.appUrl && !window.location.origin.includes(debugInfo.appUrl.replace('https://', '')) && (
                        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl space-y-2">
                          <p className="text-red-500 font-bold flex items-center gap-2">
                            <Filter className="w-4 h-4" />
                            APP_URL Mismatch Detected
                          </p>
                          <p className="text-xs text-red-500/80">
                            Your APP_URL secret is set to <code className="bg-black/20 px-1 rounded">{debugInfo.appUrl}</code> but you are currently visiting <code className="bg-black/20 px-1 rounded">{window.location.origin}</code>.
                          </p>
                          <p className="text-xs text-white/60">
                            Please update your APP_URL secret to match exactly.
                          </p>
                        </div>
                      )}

                      <div className="space-y-3">
                        <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider">Google Console Setup</h3>
                        <p className="text-xs text-white/60">Copy this exact URL into your Google Cloud Console "Authorized redirect URIs":</p>
                        <div className="flex items-center gap-2 p-3 bg-black/40 rounded-xl border border-white/5">
                          <code className="text-xs text-orange-500 flex-1 truncate">{debugInfo?.redirectUri || 'Loading...'}</code>
                          <button 
                            onClick={() => {
                              navigator.clipboard.writeText(debugInfo?.redirectUri || '');
                              alert('Copied!');
                            }}
                            className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-[10px] font-bold transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
                        <button 
                          onClick={handleLogout}
                          className="w-full py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl font-bold transition-all"
                        >
                          Clear Session & Reload
                        </button>
                        <button 
                          onClick={() => window.location.reload()}
                          className="w-full py-3 bg-white/5 hover:bg-white/10 text-white/60 rounded-xl font-bold transition-all"
                        >
                          Hard Refresh Page
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* Library Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
                <input
                  type="text"
                  placeholder="Search your library..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-4 focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                />
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={fetchVideos}
                  className="p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white/60 hover:text-white transition-all"
                  title="Refresh Library"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
                <button className="p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white/60 hover:text-white transition-all">
                  <Filter className="w-5 h-5" />
                </button>
                <select className="bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all appearance-none cursor-pointer">
                  <option>Most Recent</option>
                  <option>Most Viewed</option>
                  <option>File Size</option>
                </select>
              </div>
            </div>

            {/* Video Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {filteredVideos.map(video => (
                <VideoCard 
                  key={video.id} 
                  video={video} 
                  onClick={() => setSelectedVideo(video)}
                  onShare={(e) => {
                    e.stopPropagation();
                    handleShare(video);
                  }}
                />
              ))}
              
              {/* Empty State */}
              {filteredVideos.length === 0 && (
                <div className="col-span-full py-20 text-center space-y-4">
                  <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto">
                    <Search className="w-10 h-10 text-white/20" />
                  </div>
                  <h3 className="text-xl font-bold">No videos found</h3>
                  <p className="text-white/40">Try adjusting your search or upload something new.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <UploadModal 
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUpload={handleUpload}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        isPaused={isPaused}
        onTogglePause={togglePauseResume}
      />

      {sharingVideo && (
        <ShareModal 
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          videoUrl={`${window.location.origin}/v/${sharingVideo.id}`}
          videoTitle={sharingVideo.title}
        />
      )}
    </Layout>
    </ErrorBoundary>
  );
}
