import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import splashAaravImg from '../assets/images/splash_aarav_ganga_1797621460945.jpg';
import splashBridgeImg from '../assets/images/splash_bridge_twilight_1797621462577.jpg';
import splashDatsunImg from '../assets/images/splash_datsun_drift_1797621461937.jpg';
import {
  PLAYER_NAME_MAX_LENGTH,
  sanitizePlayerName,
  validatePlayerNameInput,
} from '../game/playerProfile';

interface TitleScreenProps {
  bestScore: number;
  initialPlayerName: string;
  touchControlsEnabled: boolean;
  onStartStory: (playerName: string) => void;
  onStartFreePlay: (playerName: string) => void;
}

interface SplashSlide {
  id: string;
  src: string;
  alt: string;
  objectPosition: string;
  caption: string;
}

const SPLASH_SLIDES: SplashSlide[] = [
  {
    id: 'aarav',
    src: splashAaravImg,
    alt: 'Aarav in a beige trench coat and eyeglasses standing before the gold Datsun 240K GT on JP Ganga Path at sunset',
    objectPosition: '50% 28%',
    caption: 'JP Ganga Path',
  },
  {
    id: 'datsun',
    src: splashDatsunImg,
    alt: 'Champagne-gold Datsun 240K GT drifting around the palm-lined riverfront boulevard at golden sunset',
    objectPosition: '50% 55%',
    caption: '240K GT Drift',
  },
  {
    id: 'bridges',
    src: splashBridgeImg,
    alt: 'Twin white arched and cable-stayed bridges across the Ganga River backed by snow-capped peaks at twilight',
    objectPosition: '50% 50%',
    caption: 'Twin River Bridges',
  },
];

const SLIDE_INTERVAL_MS = 9000;

export function TitleScreen({
  bestScore,
  initialPlayerName,
  onStartStory,
  onStartFreePlay,
}: TitleScreenProps) {
  const [nameInput, setNameInput] = useState(initialPlayerName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<string, boolean>>({});
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SPLASH_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  const handleLaunch = useCallback(
    (mode: 'story' | 'freeplay') => {
      const validationError = validatePlayerNameInput(nameInput);
      if (validationError) {
        setNameError(validationError);
        nameInputRef.current?.focus();
        return;
      }
      setNameError(null);
      const cleanName = sanitizePlayerName(nameInput);
      if (mode === 'story') {
        onStartStory(cleanName);
      } else {
        onStartFreePlay(cleanName);
      }
    },
    [nameInput, onStartFreePlay, onStartStory],
  );

  // Global keyboard shortcuts when NOT typing in the Player Name field
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Enter') {
        e.preventDefault();
        handleLaunch('story');
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleLaunch('freeplay');
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setActiveSlide((prev) => (prev + 1) % SPLASH_SLIDES.length);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setActiveSlide((prev) => (prev - 1 + SPLASH_SLIDES.length) % SPLASH_SLIDES.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaunch]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    setTilt({ x: nx, y: ny });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleLaunch('story');
  };

  const handleMarkFailed = (id: string) => {
    setFailedSlides((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const frameTransform = reducedMotion
    ? 'none'
    : `perspective(1450px) rotateY(${(-3.8 + tilt.x * 2.1).toFixed(2)}deg) rotateX(${(1.1 - tilt.y * 1.3).toFixed(2)}deg) rotateZ(-0.9deg)`;

  const currentSlide = SPLASH_SLIDES[activeSlide];

  return (
    <div
      data-testid="splash-screen"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-black text-[#f4f4f5] select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Top Cinema Letterbox Edge */}
      <div className="h-[clamp(10px,2.4vh,38px)] shrink-0 bg-black" aria-hidden="true" />

      {/* Center Stage: Angled Perspective Artwork Frame inside Pure Black Viewport */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-[clamp(10px,3.8vw,64px)] pb-1 sm:pb-0">
        <div
          className="relative w-full h-full max-w-[1360px] max-h-[760px] overflow-hidden bg-[#18121f] shadow-[0_32px_90px_rgba(0,0,0,0.95)]"
          style={{
            transform: frameTransform,
            transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow:
              '0 0 0 1px rgba(255, 255, 255, 0.08), 0 36px 90px rgba(0, 0, 0, 0.96)',
          }}
        >
          {/* Rotating Painted Key Art Layers */}
          {SPLASH_SLIDES.map((slide, idx) => {
            const isActive = idx === activeSlide;
            const failed = Boolean(failedSlides[slide.id]);
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className="absolute inset-0 transition-opacity duration-700 ease-out"
                style={{
                  opacity: isActive ? 1 : 0,
                  pointerEvents: 'none',
                }}
              >
                {!failed ? (
                  <img
                    key={`${slide.id}-${isActive ? 'on' : 'off'}`}
                    src={slide.src}
                    alt={slide.alt}
                    referrerPolicy="no-referrer"
                    onError={() => handleMarkFailed(slide.id)}
                    className={`w-full h-full object-cover ${isActive ? 'splash-kenburns' : ''}`}
                    style={{ objectPosition: slide.objectPosition }}
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center text-sm text-[#e4e4e7]"
                    style={{
                      background:
                        'linear-gradient(160deg, #3c2246 0%, #9f4f5c 45%, #e3a268 100%)',
                    }}
                  >
                    {slide.caption}
                  </div>
                )}
              </div>
            );
          })}

          {/* Subtle Cinema Edge Vignette — keeps black frame transition sharp and dramatic */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 52% 45%, rgba(0,0,0,0) 56%, rgba(0,0,0,0.48) 100%), linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 76%, rgba(0,0,0,0.68) 100%)',
            }}
          />

          {/* Quiet Top-Right Best Score (only shown if player has a saved high score) */}
          {bestScore > 0 && (
            <div className="absolute top-4 right-5 pointer-events-none text-xs font-semibold tracking-wider text-white/90 tabular-nums drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              BEST · ${bestScore.toLocaleString()}
            </div>
          )}

          {/* Subtle Top-Left Scene Switcher Label */}
          <div className="absolute top-4 left-5 flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-white/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            <span>{currentSlide.caption}</span>
            <span aria-hidden="true" className="text-white/50">·</span>
            <span className="tabular-nums text-white/70">
              {activeSlide + 1} / {SPLASH_SLIDES.length}
            </span>
          </div>
        </div>

        {/* Iconic Stacked Emblem Logo overlapping bottom-left edge of the artwork frame */}
        <div
          className="absolute left-[clamp(14px,4.8vw,78px)] bottom-2 sm:bottom-[clamp(4px,2.2vh,22px)] z-10 pointer-events-none select-none"
          aria-label="Sunset Vice"
        >
          <div className="relative flex flex-col items-start leading-[0.88]">
            <span
              className="font-display splash-logo-stroke text-white tracking-[0.02em]"
              style={{ fontSize: 'clamp(2.25rem, 6.2vw, 5.2rem)' }}
            >
              SUNSET
            </span>
            <div className="flex items-end mt-0.5">
              <span
                className="font-display splash-logo-stroke text-white tracking-[0.03em]"
                style={{ fontSize: 'clamp(2.45rem, 6.8vw, 5.7rem)' }}
              >
                VICE
              </span>
              {/* Sharp Crest Badge (original JP Patna emblem) */}
              <div
                className="ml-1.5 sm:ml-2 mb-0.5 sm:mb-2 px-2 py-0.5 sm:px-3 sm:py-1 -skew-x-6 border-[2.5px] sm:border-[3px] border-black shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
                style={{
                  background:
                    'linear-gradient(155deg, #2d7a47 0%, #1d5732 55%, #123820 100%)',
                }}
              >
                <span className="font-display splash-sub-stroke text-[#f4f1ea] text-base sm:text-2xl tracking-[0.08em] leading-none block">
                  PATNA
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Validation Alert pinned cleanly above bottom command bar when empty */}
      {nameError && (
        <div className="w-full px-4 sm:px-8 pt-2 pb-0 bg-black flex justify-start shrink-0">
          <p
            role="alert"
            data-testid="player-name-error"
            className="text-xs font-medium text-[#f87171]"
          >
            {nameError}
          </p>
        </div>
      )}

      {/* Single Ultra-Clean Pure-Black Bottom Command Strip (Responsive on Mobile & Reference Layout on Desktop) */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label="Start Sunset Vice"
        className="relative z-20 shrink-0 w-full bg-black border-t border-white/10 px-3 sm:px-8 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:flex-wrap md:flex-nowrap items-stretch sm:items-center justify-between gap-2 sm:gap-x-6 sm:gap-y-2.5"
      >
        {/* Left: Compact Inline Player Name Input (+ compact mobile slide selector) */}
        <div className="flex items-center justify-between gap-2.5 min-w-0 sm:shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-none">
            <label
              htmlFor="player-name-input"
              className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#a1a1aa] whitespace-nowrap shrink-0"
            >
              Player
            </label>
            <input
              ref={nameInputRef}
              id="player-name-input"
              data-testid="player-name-input"
              type="text"
              value={nameInput}
              maxLength={PLAYER_NAME_MAX_LENGTH}
              autoComplete="given-name"
              placeholder="Enter name"
              onChange={(e) => {
                setNameInput(e.target.value);
                if (nameError) setNameError(null);
              }}
              onKeyDown={(e) => {
                if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                  e.stopPropagation();
                }
              }}
              className="min-w-0 flex-1 sm:flex-none sm:w-[190px] h-9 rounded-sm border border-white/20 bg-[#121215] px-2.5 sm:px-3 text-sm font-medium text-white placeholder:text-[#71717a] focus:border-[#e5c07b] focus:outline-none focus:ring-1 focus:ring-[#e5c07b]"
            />
          </div>

          {/* Mobile/Tablet Slide Switcher */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0 pl-1" role="group" aria-label="Switch splash scene">
            {SPLASH_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`View ${slide.caption}`}
                aria-current={idx === activeSlide ? 'true' : undefined}
                onClick={() => setActiveSlide(idx)}
                className={`h-1.5 rounded-none transition-all cursor-pointer ${
                  idx === activeSlide ? 'w-5 bg-[#e5c07b]' : 'w-2.5 bg-white/30 hover:bg-white/55'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Center: Tap-Friendly Buttons on Mobile, Iconic Key-Cap Mode Prompts on Desktop */}
        <div className="flex items-center gap-2 sm:gap-5 sm:shrink-0">
          <button
            type="button"
            data-freeplay="true"
            onClick={() => handleLaunch('freeplay')}
            className="group flex-1 sm:flex-none flex items-center justify-center gap-2 h-10 sm:h-9 px-3 sm:px-2 rounded-sm sm:rounded-none border border-white/25 sm:border-0 bg-white/10 sm:bg-transparent text-xs sm:text-sm font-semibold text-[#f4f4f5] sm:text-[#e4e4e7] hover:text-white active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5c07b]"
          >
            <span>Sandbox Mode</span>
            <kbd className="hidden sm:inline-flex items-center justify-center rounded-sm border border-white/45 bg-white text-black px-2 py-0.5 text-[11px] font-bold tracking-wide leading-none group-hover:bg-[#f4f4f5]">
              SPACE
            </kbd>
          </button>

          <button
            type="submit"
            data-start="true"
            className="group flex-1 sm:flex-none flex items-center justify-center gap-2 h-10 sm:h-9 px-3 sm:px-2 rounded-sm sm:rounded-none border border-[#e5c07b] sm:border-0 bg-[#e5c07b] sm:bg-transparent text-xs sm:text-sm font-bold sm:font-semibold text-black sm:text-[#f5d08a] hover:sm:text-[#ffe3a8] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5c07b]"
          >
            <span>Story Mode</span>
            <kbd className="hidden sm:inline-flex items-center justify-center rounded-sm border border-[#e5c07b] bg-[#e5c07b] text-black px-2.5 py-0.5 text-[11px] font-bold tracking-wide leading-none group-hover:bg-[#f2d497]">
              ENTER
            </kbd>
          </button>
        </div>

        {/* Right: Minimal Slide Selector + Quiet Credit (Desktop) */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-1.5" role="group" aria-label="Switch splash scene">
            {SPLASH_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`View ${slide.caption}`}
                aria-current={idx === activeSlide ? 'true' : undefined}
                onClick={() => setActiveSlide(idx)}
                className={`h-1.5 rounded-none transition-all cursor-pointer ${
                  idx === activeSlide ? 'w-7 bg-[#e5c07b]' : 'w-3 bg-white/30 hover:bg-white/55'
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-[#8f8f99] whitespace-nowrap">
            Developed by Navneet
          </span>
        </div>
      </form>
    </div>
  );
}
