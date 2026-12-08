import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, Pause, RotateCcw, Settings, Volume2, VolumeX, 
  Maximize, Minimize, Plus, Minus, Clock, Sparkles, Check
} from 'lucide-react';

type TimerState = 'setup' | 'running' | 'paused' | 'finished';

type ColorTheme = {
  id: string;
  name: string;
  textClass: string;
  bgClass: string;
  accentClass: string;
};

const THEMES: ColorTheme[] = [
  { id: 'pure-white', name: 'Pure White (Reference)', textClass: 'text-white', bgClass: 'bg-[#111111]', accentClass: 'bg-white text-black hover:bg-zinc-200' },
  { id: 'amber', name: 'Vintage Amber', textClass: 'text-amber-500', bgClass: 'bg-zinc-950', accentClass: 'bg-amber-500 text-black hover:bg-amber-400' },
  { id: 'emerald', name: 'Matrix Emerald', textClass: 'text-emerald-400', bgClass: 'bg-zinc-950', accentClass: 'bg-emerald-500 text-black hover:bg-emerald-400' },
  { id: 'cyan', name: 'Cyber Cyan', textClass: 'text-cyan-400', bgClass: 'bg-zinc-950', accentClass: 'bg-cyan-500 text-black hover:bg-cyan-400' },
  { id: 'rose', name: 'Sunset Rose', textClass: 'text-rose-400', bgClass: 'bg-zinc-950', accentClass: 'bg-rose-500 text-black hover:bg-rose-400' },
];

export default function App() {
  // Timer setup state (in seconds)
  const [hours, setHours] = useState(1);
  const [minutes, setMinutes] = useState(0);
  const [seconds, setSeconds] = useState(0);

  // Runtime state
  const [timeLeft, setTimeLeft] = useState(3600); // 1 hour default matching image
  const [timerState, setTimerState] = useState<TimerState>('setup');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedTheme, setSelectedTheme] = useState<ColorTheme>(THEMES[0]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const inactivityTimerRef = useRef<number | null>(null);

  // Calculate total seconds from h, m, s
  const totalInputSeconds = hours * 3600 + minutes * 60 + seconds;

  // Sync timeLeft when in setup mode and inputs change
  useEffect(() => {
    if (timerState === 'setup') {
      setTimeLeft(totalInputSeconds > 0 ? totalInputSeconds : 1);
    }
  }, [hours, minutes, seconds, timerState]);

  // Web Audio API sound generator
  const playBeep = useCallback((isFinal = false) => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = isFinal ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isFinal ? 880 : 440, audioCtx.currentTime);
      if (isFinal) {
        osc.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.5);
      }

      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (isFinal ? 1.5 : 0.3));

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + (isFinal ? 1.5 : 0.3));
    } catch {
      // AudioContext not allowed or supported without user interaction
    }
  }, [soundEnabled]);

  // Timer countdown loop
  useEffect(() => {
    let interval: number | undefined;

    if (timerState === 'running') {
      interval = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setTimerState('finished');
            playBeep(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerState, playBeep]);

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Handle mouse movement in running mode to show controls temporarily
  const handleMouseMove = () => {
    if (timerState === 'running' || timerState === 'paused') {
      setShowControls(true);
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        if (timerState === 'running') {
          setShowControls(false);
        }
      }, 2500);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (timerState === 'setup') {
          if (totalInputSeconds > 0) {
            startTimer();
          }
        } else if (timerState === 'running') {
          pauseTimer();
        } else if (timerState === 'paused') {
          resumeTimer();
        }
        e.preventDefault();
      } else if (e.code === 'Escape') {
        if (timerState !== 'setup') {
          resetTimer();
        } else {
          setShowSettingsModal(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [timerState, totalInputSeconds]);

  const startTimer = () => {
    if (totalInputSeconds <= 0) return;
    setTimeLeft(totalInputSeconds);
    setTimerState('running');
    setShowControls(false);
  };

  const pauseTimer = () => {
    setTimerState('paused');
    setShowControls(true);
  };

  const resumeTimer = () => {
    setTimerState('running');
    setShowControls(false);
  };

  const resetTimer = () => {
    setTimerState('setup');
    setShowControls(true);
    setTimeLeft(totalInputSeconds > 0 ? totalInputSeconds : 3600);
  };

  // Format seconds into H:MM:SS or MM:SS
  const formatTime = (totalSecs: number) => {
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');

    if (h > 0) {
      return `${h}:${pad(m)}:${pad(s)}`;
    }
    return `${m}:${pad(s)}`;
  };

  const setPreset = (h: number, m: number, s: number) => {
    setHours(h);
    setMinutes(m);
    setSeconds(s);
  };

  return (
    <div 
      className={`min-h-screen w-full flex flex-col items-center justify-center transition-colors duration-500 relative select-none overflow-hidden ${selectedTheme.bgClass}`}
      onMouseMove={handleMouseMove}
      onClick={() => {
        if (timerState === 'running' && !showControls) {
          setShowControls(true);
          if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current);
          inactivityTimerRef.current = window.setTimeout(() => {
            setShowControls(false);
          }, 2500);
        }
      }}
    >
      {/* Top Bar / Navbar (Only in setup or when controls are shown) */}
      <div className={`absolute top-0 left-0 right-0 p-6 flex items-center justify-between z-20 transition-opacity duration-300 ${
        timerState === 'running' && !showControls ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white shadow-lg">
            <Clock className="w-5 h-5 text-zinc-300" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide text-zinc-200">Zen Timer</h1>
            <p className="text-xs text-zinc-500">Minimalist countdown</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 text-zinc-400 hover:text-white transition shadow-sm"
            title={soundEnabled ? "Mute Sound" : "Enable Sound"}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          
          <button 
            onClick={toggleFullscreen}
            className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 text-zinc-400 hover:text-white transition shadow-sm"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          <button 
            onClick={() => setShowSettingsModal(true)}
            className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 text-zinc-400 hover:text-white transition shadow-sm"
            title="Theme & Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Timer Display Area */}
      <main className="flex flex-col items-center justify-center flex-1 w-full max-w-5xl px-4 z-10">
        {timerState === 'setup' ? (
          <div className="w-full max-w-xl bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-8 shadow-2xl flex flex-col gap-8 animate-in fade-in zoom-in-95 duration-300">
            <div className="text-center">
              <h2 className="text-xl font-bold tracking-tight text-white mb-1">Set Timer Duration</h2>
              <p className="text-sm text-zinc-400">Choose a preset or customize hours, minutes, and seconds.</p>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-4 gap-2.5">
              {[
                { label: '1m', h: 0, m: 1, s: 0 },
                { label: '5m', h: 0, m: 5, s: 0 },
                { label: '15m', h: 0, m: 15, s: 0 },
                { label: '30m', h: 0, m: 30, s: 0 },
                { label: '45m', h: 0, m: 45, s: 0 },
                { label: '1h', h: 1, m: 0, s: 0 },
                { label: '90m', h: 1, m: 30, s: 0 },
                { label: '2h', h: 2, m: 0, s: 0 },
              ].map((p) => {
                const isActive = hours === p.h && minutes === p.m && seconds === p.s;
                return (
                  <button
                    key={p.label}
                    onClick={() => setPreset(p.h, p.m, p.s)}
                    className={`py-2.5 px-3 rounded-xl text-sm font-medium transition border ${
                      isActive 
                        ? 'bg-zinc-100 text-black border-white shadow-md' 
                        : 'bg-zinc-950/50 text-zinc-300 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Time Pickers (Hours, Minutes, Seconds) */}
            <div className="flex items-center justify-center gap-4 bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/60">
              {/* Hours */}
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Hours</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setHours(Math.max(0, hours - 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="w-16 text-center text-2xl font-bold tracking-tight text-white">
                    {hours.toString().padStart(2, '0')}
                  </div>
                  <button 
                    onClick={() => setHours(Math.min(23, hours + 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <span className="text-2xl font-bold text-zinc-600 mt-6">:</span>

              {/* Minutes */}
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Minutes</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setMinutes(Math.max(0, minutes - 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="w-16 text-center text-2xl font-bold tracking-tight text-white">
                    {minutes.toString().padStart(2, '0')}
                  </div>
                  <button 
                    onClick={() => setMinutes(Math.min(59, minutes + 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <span className="text-2xl font-bold text-zinc-600 mt-6">:</span>

              {/* Seconds */}
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Seconds</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setSeconds(Math.max(0, seconds - 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="w-16 text-center text-2xl font-bold tracking-tight text-white">
                    {seconds.toString().padStart(2, '0')}
                  </div>
                  <button 
                    onClick={() => setSeconds(Math.min(59, seconds + 1))}
                    className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Start Button */}
            <button
              onClick={startTimer}
              disabled={totalInputSeconds <= 0}
              className={`w-full py-4 rounded-2xl font-semibold text-base transition flex items-center justify-center gap-2 shadow-xl ${
                totalInputSeconds > 0
                  ? `${selectedTheme.accentClass} shadow-black/40 cursor-pointer`
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700/50'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              Start Timer
            </button>
          </div>
        ) : (
          /* Running / Paused / Finished Display matching exact reference image style */
          <div className="flex flex-col items-center justify-center w-full">
            <div className={`text-center font-bold tracking-tight transition-all duration-300 ${selectedTheme.textClass}`}
                 style={{ fontSize: 'clamp(4rem, 18vw, 16rem)', lineHeight: 1 }}>
              {formatTime(timeLeft)}
            </div>

            {/* Finished message */}
            {timerState === 'finished' && (
              <div className="mt-8 animate-bounce bg-white text-black px-6 py-3 rounded-2xl font-bold text-lg shadow-2xl flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Time is up!
              </div>
            )}

            {/* Controls overlay when paused, finished or when mouse is moved */}
            <div className={`mt-12 flex items-center gap-4 transition-all duration-300 ${
              showControls || timerState === 'finished' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
            }`}>
              {timerState === 'running' ? (
                <button
                  onClick={pauseTimer}
                  className="px-6 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white font-medium flex items-center gap-2 shadow-xl transition hover:scale-105 cursor-pointer"
                >
                  <Pause className="w-5 h-5" />
                  Pause
                </button>
              ) : timerState === 'paused' ? (
                <button
                  onClick={resumeTimer}
                  className="px-6 py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-black font-semibold flex items-center gap-2 shadow-xl transition hover:scale-105 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Resume
                </button>
              ) : null}

              <button
                onClick={resetTimer}
                className="px-6 py-3.5 rounded-2xl bg-white text-black hover:bg-zinc-200 font-semibold flex items-center gap-2 shadow-xl transition hover:scale-105 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                Back to Home / Setup
              </button>
            </div>

            {/* Subtle hint when controls are hidden */}
            {timerState === 'running' && !showControls && (
              <div className="absolute bottom-8 text-zinc-600 text-xs tracking-wider uppercase font-medium animate-pulse">
                Move mouse or click to show controls
              </div>
            )}
          </div>
        )}
      </main>

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Timer Settings & Themes</h3>
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-3">Color Theme</label>
              <div className="grid grid-cols-1 gap-2">
                {THEMES.map((theme) => {
                  const isSelected = selectedTheme.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => setSelectedTheme(theme)}
                      className={`flex items-center justify-between p-3 rounded-xl border transition ${
                        isSelected 
                          ? 'bg-zinc-800 border-white/40 text-white shadow-md' 
                          : 'bg-zinc-950/40 border-zinc-800/80 text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border border-zinc-600 ${theme.id === 'pure-white' ? 'bg-white' : theme.id === 'amber' ? 'bg-amber-500' : theme.id === 'emerald' ? 'bg-emerald-400' : theme.id === 'cyan' ? 'bg-cyan-400' : 'bg-rose-400'}`} />
                        <span className="text-sm font-medium">{theme.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 flex justify-end">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="px-5 py-2.5 rounded-xl bg-white text-black font-semibold text-sm hover:bg-zinc-200 transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
