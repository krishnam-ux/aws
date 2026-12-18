'use client';

import React, { useState, useRef, useEffect } from 'react';

/* =========================================================================
   PORTRAIT VIDEO GALLERY CONFIGURATION (9:16 VERTICAL FORMAT)
   Add real .mp4 / .webm portrait video URLs to `src` when ready.
   ========================================================================= */
export interface PortraitVideoItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  /** Leave empty/undefined until real portrait video asset is added */
  src?: string;
  poster?: string;
  duration?: string;
}

export const PORTRAIT_VIDEO_GALLERY: PortraitVideoItem[] = [
  {
    id: 'community-moments',
    category: 'AWS RE:INVENT & EVENTS',
    title: 'Community Moments',
    subtitle: 'Real experiences. Real learning. Real community.',
    src: '/videos/portrait/community-moments-1.mp4',
  },
  {
    id: 'community-highlights',
    category: 'AWS COMMUNITY EVENTS',
    title: 'Community Highlights',
    subtitle: 'Meetups, student talks & campus cloud sessions.',
    src: '/videos/portrait/community-moments-2.mp4',
  },
  {
    id: 'workshops-activities',
    category: 'WORKSHOPS & ACTIVITIES',
    title: 'Student Builders',
    subtitle: 'Hands-on labs, architecture sprints & peer learning.',
    src: '/videos/portrait/community-moments-3.mp4',
  },
];

interface PortraitVideoShowcaseProps {
  onPlaybackChange?: (isPlaying: boolean) => void;
}

export default function PortraitVideoShowcase({
  onPlaybackChange,
}: PortraitVideoShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const [currentTimeStr, setCurrentTimeStr] = useState<string>('0:00');
  const [durationStr, setDurationStr] = useState<string>('0:00');
  const [placeholderNotice, setPlaceholderNotice] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const onPlaybackChangeRef = useRef(onPlaybackChange);
  onPlaybackChangeRef.current = onPlaybackChange;

  const activeVideo = PORTRAIT_VIDEO_GALLERY[activeIndex] || PORTRAIT_VIDEO_GALLERY[0];
  const hasPlayableVideo = Boolean(activeVideo?.src);
  const totalItems = PORTRAIT_VIDEO_GALLERY.length;

  useEffect(() => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTimeStr('0:00');
    setDurationStr(activeVideo.duration || '0:00');
    setPlaceholderNotice(false);
    onPlaybackChangeRef.current?.(false);
    if (videoRef.current && activeVideo.src) {
      videoRef.current.load();
    }
  }, [activeIndex, activeVideo.duration, activeVideo.src]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const togglePlay = () => {
    if (!hasPlayableVideo) {
      setPlaceholderNotice((prev) => !prev);
      return;
    }

    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid
        .play()
        .then(() => {
          setIsPlaying(true);
          onPlaybackChange?.(true);
        })
        .catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
      onPlaybackChange?.(false);
    }
  };

  const toggleMute = () => {
    if (!hasPlayableVideo) {
      setIsMuted((prev) => !prev);
      return;
    }
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (vid && vid.duration) {
      setProgress((vid.currentTime / vid.duration) * 100);
      setCurrentTimeStr(formatTime(vid.currentTime));
      setDurationStr(formatTime(vid.duration));
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const vid = videoRef.current;
    if (!hasPlayableVideo || !vid || !vid.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    vid.currentTime = pos * vid.duration;
  };

  const toggleFullscreen = () => {
    const target = videoRef.current || containerRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    }
  };

  const selectReel = (index: number) => {
    setActiveIndex(index);
  };

  const nextReel = () => {
    setActiveIndex((prev) => (prev + 1) % totalItems);
  };

  const prevReel = () => {
    setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
  };

  return (
    <div className="relative flex flex-col items-center w-full">
      {/* Subtle Ambient Aura Behind Portrait Frame */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-[36px] opacity-60 blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 30% 20%, rgba(255, 153, 0, 0.16), transparent 55%), radial-gradient(circle at 75% 80%, rgba(124, 58, 237, 0.22), transparent 60%)',
        }}
        aria-hidden="true"
      />

      {/* Portrait 9:16 Showcase Frame */}
      <div
        ref={containerRef}
        className="relative w-full max-w-[264px] sm:max-w-[280px] aspect-[9/16] rounded-[24px] overflow-hidden border border-white/15 shadow-[0_24px_60px_-15px_rgba(7,13,29,0.55)] flex flex-col justify-between group"
        style={{
          background:
            'linear-gradient(155deg, #070D1D 0%, #0D1634 52%, #1A133A 100%)',
        }}
      >
        {/* Top Orange-to-Purple Hairline Accent */}
        <div
          className="absolute top-0 left-0 right-0 h-[2px] z-20 bg-gradient-to-r from-[#FF9900] via-purple-400/80 to-transparent"
          aria-hidden="true"
        />

        {/* Subtle Architectural Grid inside Frame (Visible when placeholder is active) */}
        {!hasPlayableVideo && (
          <div
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
            aria-hidden="true"
          />
        )}

        {/* Active Video Element (when a real portrait video src is configured) */}
        {hasPlayableVideo && (
          <video
            key={activeVideo.src}
            ref={videoRef}
            src={activeVideo.src}
            poster={activeVideo.poster}
            preload="auto"
            playsInline
            muted={isMuted}
            loop
            onLoadedMetadata={() => {
              const vid = videoRef.current;
              if (vid && vid.duration) {
                setDurationStr(formatTime(vid.duration));
              }
            }}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => {
              setIsPlaying(false);
              onPlaybackChange?.(false);
            }}
            onClick={togglePlay}
            className="absolute inset-0 w-full h-full object-contain bg-[#060B18] cursor-pointer"
          />
        )}

        {/* Top Bar: Progress Segments & Category Label */}
        <div className="relative z-20 px-4 pt-3.5 pb-2 bg-gradient-to-b from-[#070D1D]/90 via-[#070D1D]/45 to-transparent space-y-2.5">
          {/* Gallery Slot Progress Indicators */}
          <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Portrait video reels">
            {PORTRAIT_VIDEO_GALLERY.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectReel(idx)}
                aria-label={`Select reel ${idx + 1}: ${item.title}`}
                aria-selected={idx === activeIndex}
                className="h-1 rounded-full overflow-hidden bg-white/15 cursor-pointer focus:outline-none"
              >
                <span
                  className={`block h-full rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? 'w-full bg-[#FF9900]'
                      : idx < activeIndex
                        ? 'w-full bg-purple-400/60'
                        : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-white/10 text-[9px] font-mono font-bold tracking-wider uppercase text-purple-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF9900]" />
              {activeVideo.category}
            </span>
            <span className="text-[10px] font-mono font-semibold text-slate-300">
              0{activeIndex + 1} / 0{totalItems}
            </span>
          </div>
        </div>

        {/* Centerpiece: Clean Placeholder or Video Play Trigger */}
        <div className="relative z-10 flex-grow flex flex-col items-center justify-center px-5 text-center">
          {!hasPlayableVideo ? (
            <div className="flex flex-col items-center space-y-4">
              {/* Tactile Play Emblem */}
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Play community video preview"
                className="group/play relative flex items-center justify-center w-16 h-16 rounded-full bg-[#FF9900]/15 border border-[#FF9900]/40 hover:border-[#FF9900] hover:bg-[#FF9900]/25 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF9900]"
              >
                <span className="flex items-center justify-center w-11 h-11 rounded-full bg-[#FF9900] text-[#070D1D] shadow-lg shadow-[#FF9900]/25 transition-transform group-hover/play:scale-105">
                  <svg className="w-5 h-5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </button>

              {/* Required Placeholder Title & Subtitle */}
              <div className="space-y-2 max-w-[215px]">
                <h3 className="font-display font-extrabold text-xl text-white tracking-tight leading-tight">
                  Community Moments
                </h3>
                <p className="text-xs font-sans text-slate-300 leading-relaxed">
                  Real experiences. Real learning. Real community.
                </p>
              </div>

              {/* Subtle Series Label / Interactive Preview Notice */}
              <div className="pt-1">
                {placeholderNotice ? (
                  <span className="inline-block px-3 py-1 rounded-md bg-purple-500/20 border border-purple-400/30 text-[10px] font-medium text-purple-200 leading-snug">
                    {activeVideo.subtitle} Showcase slot ready for upcoming videos.
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-[10px] font-mono text-slate-300">
                    <span className="text-[#FF9900] font-bold">9:16</span>
                    <span>&bull;</span>
                    <span>{activeVideo.title}</span>
                  </span>
                )}
              </div>
            </div>
          ) : (
            !isPlaying && (
              <div className="w-full h-full flex flex-col items-center justify-end pb-3 relative">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={`Play ${activeVideo.title}`}
                  className="mb-auto mt-auto flex items-center justify-center w-14 h-14 rounded-full bg-[#FF9900] text-[#070D1D] shadow-xl hover:scale-105 transition-transform cursor-pointer focus:outline-none focus:ring-2 focus:ring-white"
                >
                  <svg className="w-6 h-6 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
                <div className="w-full px-2 py-2 rounded-lg bg-[#070D1D]/70 backdrop-blur-xs border border-white/10 text-center">
                  <div className="font-display font-bold text-xs text-white leading-tight">
                    {activeVideo.title}
                  </div>
                  <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                    {activeVideo.subtitle}
                  </div>
                </div>
              </div>
            )
          )}
        </div>

        {/* Bottom Video Controls & Reel Carousel Navigation */}
        <div className="relative z-20 bg-[#070D1D]/90 backdrop-blur-md border-t border-white/10 px-3.5 py-3 space-y-2.5">
          {/* Interactive Progress Scrubber */}
          <div
            onClick={handleSeek}
            role="slider"
            aria-label="Video playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            tabIndex={0}
            className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden cursor-pointer"
          >
            <div
              className="h-full bg-gradient-to-r from-[#FF9900] to-purple-400 transition-all duration-100 rounded-full"
              style={{ width: `${hasPlayableVideo ? progress : 0}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-white">
            {/* Playback & Audio Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                className="p-1.5 rounded-md hover:bg-white/10 text-white hover:text-[#FF9900] transition-colors cursor-pointer"
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
              >
                {isPlaying ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-md hover:bg-white/10 text-white hover:text-[#FF9900] transition-colors cursor-pointer"
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              >
                {isMuted ? (
                  <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.414 0-.75-.336-.75-.75V9.75c0-.414.336-.75.75-.75h4.74z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-[#FF9900]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.414 0-.75-.336-.75-.75V9.75c0-.414.336-.75.75-.75h4.74z" />
                  </svg>
                )}
              </button>

              <span className="text-[10px] font-mono text-slate-300 pl-0.5">
                {hasPlayableVideo ? `${currentTimeStr} / ${durationStr}` : 'Upcoming'}
              </span>
            </div>

            {/* Reel Carousel Switcher & Fullscreen */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevReel}
                className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Previous portrait video"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={nextReel}
                className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Next portrait video"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Fullscreen video showcase"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
