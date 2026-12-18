'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import PortraitVideoShowcase from '@/components/PortraitVideoShowcase';

/* =========================================================================
   HERO SLIDER DATA TYPES & CONFIGURATION
   ========================================================================= */
export interface HeroSlideData {
  id: string;
  badge: string;
  title: string;
  subtitle?: string;
  description: string;
  primaryCta: {
    label: string;
    url: string;
    isExternal?: boolean;
  };
  secondaryCta?: {
    label: string;
    url: string;
    isExternal?: boolean;
  };
  active?: boolean;
  order?: number;
}

const SLIDES: HeroSlideData[] = [
  {
    id: 'community',
    badge: 'AWS STUDENT BUILDER GROUP',
    title: 'Build. Learn. Explore.',
    subtitle: 'AWS Student Builder Group at Chandigarh University – Uttar Pradesh',
    description:
      'A student-led technology community focused on cloud computing, artificial intelligence, data, DevOps and hands-on technology learning.',
    primaryCta: {
      label: 'Join the Community',
      url: 'https://chat.whatsapp.com/HuEI5i4I8KkEya47yBKynD',
      isExternal: true,
    },
    secondaryCta: {
      label: 'Explore Events',
      url: '/events',
      isExternal: false,
    },
    active: true,
    order: 1,
  },
  {
    id: 'events',
    badge: 'COMMUNITY SESSIONS & LABS',
    title: 'Learn Together. Build Together.',
    subtitle: 'Workshops, Technical Sessions & Hands-on Labs',
    description:
      'Explore workshops, technical sessions, community events and hands-on learning experiences designed to help students build real cloud skills.',
    primaryCta: {
      label: 'Explore Events',
      url: '/events',
      isExternal: false,
    },
    secondaryCta: {
      label: 'View Resources',
      url: '/resources',
      isExternal: false,
    },
    active: true,
    order: 2,
  },
  {
    id: 'learning',
    badge: 'HANDS-ON CLOUD & DEVELOPMENT',
    title: 'Learn AWS. Build Real Projects.',
    subtitle: 'Practical Cloud Skills & Project Building',
    description:
      'Hands-on learning through workshops, projects, technical sessions and community collaboration across modern cloud infrastructure.',
    primaryCta: {
      label: 'Explore Events',
      url: '/events',
      isExternal: false,
    },
    secondaryCta: {
      label: 'View Resources',
      url: '/resources',
      isExternal: false,
    },
    active: true,
    order: 3,
  },
  {
    id: 'moments',
    badge: 'STUDENT BUILDER NETWORK',
    title: 'Where Builders Meet.',
    subtitle: 'Collaboration, Mentorship & Growth',
    description:
      'Discover the people, sessions and moments that make our student community active, collaborative and focused on peer growth.',
    primaryCta: {
      label: 'View Gallery',
      url: '/events',
      isExternal: false,
    },
    secondaryCta: {
      label: 'Meet Leadership',
      url: '/leadership',
      isExternal: false,
    },
    active: true,
    order: 4,
  },
];

const AUTO_SLIDE_INTERVAL = 6000;

export default function HeroSlider() {
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const totalSlides = SLIDES.length;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, []);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  useEffect(() => {
    if (isPaused || isVideoPlaying || prefersReducedMotion) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      nextSlide();
    }, AUTO_SLIDE_INTERVAL);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, isVideoPlaying, prefersReducedMotion, nextSlide, currentSlide]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setIsPaused(true);
      } else if (!isVideoPlaying) {
        setIsPaused(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isVideoPlaying]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextSlide, prevSlide]);

  const handleVideoPlaybackChange = useCallback((playing: boolean) => {
    setIsVideoPlaying(playing);
    setIsPaused(playing);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
    setTouchStartX(null);
  };

  const slide = SLIDES[currentSlide];

  return (
    <section
      className="relative w-full bg-white border-b border-[#D5DCE5] overflow-hidden select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        if (!isVideoPlaying) setIsPaused(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      role="region"
      aria-roledescription="carousel"
      aria-label="AWS Community Hero Slider"
    >
      {/* Subtle Architectural Grid Pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.35]"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(213, 220, 229, 0.4) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(213, 220, 229, 0.4) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Ambient Warm & Purple Gradient Accent */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[300px] bg-gradient-to-b from-[#FF9900]/5 via-purple-500/5 to-transparent blur-3xl pointer-events-none" />

      {/* Main Viewport Container */}
      <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12 flex flex-col justify-between min-h-[540px] lg:min-h-[580px]">
        {/* Hero Content Grid: Left Editorial + Right Portrait 9:16 Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center flex-grow py-2">
          {/* Left Column: Typography, Mission & CTAs */}
          <div key={slide.id} className="lg:col-span-7 flex flex-col justify-center space-y-4 animate-fade-in">
            <div>
              <span className="inline-flex items-center px-2.5 py-1 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-[#0B1B2B] text-white border border-slate-800 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-aws-orange mr-1.5"></span>
                {slide.badge}
              </span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.85rem] text-brand-navy tracking-tight leading-[1.12]">
              {slide.title}
            </h1>

            {slide.subtitle && (
              <h2 className="font-display font-semibold text-xs sm:text-sm text-slate-700 tracking-wide uppercase">
                {slide.subtitle}
              </h2>
            )}

            <p className="text-xs sm:text-sm text-slate-600 font-sans leading-relaxed max-w-xl">
              {slide.description}
            </p>

            {/* Primary & Secondary CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              {slide.primaryCta.isExternal ? (
                <a
                  href={slide.primaryCta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary py-2 px-4.5 text-xs sm:text-sm shadow-xs flex items-center space-x-1.5 group"
                >
                  <span>{slide.primaryCta.label}</span>
                  <svg className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </a>
              ) : (
                <Link
                  href={slide.primaryCta.url}
                  className="btn-primary py-2 px-4.5 text-xs sm:text-sm shadow-xs flex items-center space-x-1.5 group"
                >
                  <span>{slide.primaryCta.label}</span>
                  <svg className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              )}

              {slide.secondaryCta && (
                slide.secondaryCta.isExternal ? (
                  <a
                    href={slide.secondaryCta.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-2 px-4 text-xs sm:text-sm"
                  >
                    {slide.secondaryCta.label}
                  </a>
                ) : (
                  <Link
                    href={slide.secondaryCta.url}
                    className="btn-secondary py-2 px-4 text-xs sm:text-sm"
                  >
                    {slide.secondaryCta.label}
                  </Link>
                )
              )}
            </div>
          </div>

          {/* Right Column: Portrait 9:16 Video Showcase */}
          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <PortraitVideoShowcase onPlaybackChange={handleVideoPlaybackChange} />
          </div>
        </div>

        {/* Bottom Slider Navigation Tabs & Controls */}
        <div className="pt-4 sm:pt-6 mt-4 border-t border-slate-200/90 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {SLIDES.map((s, idx) => {
              const isActive = idx === currentSlide;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`group flex items-center space-x-2 px-3 py-1.5 rounded text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0B1B2B] text-white shadow-xs'
                      : 'bg-white hover:bg-slate-50 text-slate-600 border border-slate-200'
                  }`}
                  aria-label={`Go to slide ${idx + 1}: ${s.title}`}
                  aria-current={isActive ? 'true' : 'false'}
                >
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      isActive ? 'text-aws-orange' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span className="text-xs font-display font-semibold hidden sm:inline">
                    {idx === 0 && 'Community'}
                    {idx === 1 && 'Events'}
                    {idx === 2 && 'Learning'}
                    {idx === 3 && 'Moments'}
                  </span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-aws-orange"></span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
            <div className="hidden md:flex flex-col space-y-1 w-24">
              <div className="h-1 bg-slate-200 rounded-full overflow-hidden">
                <div
                  key={currentSlide}
                  className={`h-full bg-aws-orange transition-all duration-200 rounded-full ${
                    isPaused || isVideoPlaying || prefersReducedMotion ? 'opacity-50' : 'animate-sliderProgress'
                  }`}
                  style={{
                    animationDuration: `${AUTO_SLIDE_INTERVAL}ms`,
                    animationPlayState: isPaused || isVideoPlaying || prefersReducedMotion ? 'paused' : 'running',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={prevSlide}
                className="p-1.5 sm:p-2 rounded bg-white border border-slate-200 hover:border-aws-orange hover:text-aws-orange text-brand-navy shadow-xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-aws-orange"
                aria-label="Previous slide"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>

              <button
                type="button"
                onClick={nextSlide}
                className="p-1.5 sm:p-2 rounded bg-white border border-slate-200 hover:border-aws-orange hover:text-aws-orange text-brand-navy shadow-xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-aws-orange"
                aria-label="Next slide"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
