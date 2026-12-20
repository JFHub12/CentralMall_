import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  X,
  Smartphone,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Share,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION } from '../hooks/usePWAUpdater';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  pwaInstallPrompt?: any;
  hasAppUpdate?: boolean;
  updating?: boolean;
  onApplyUpdate?: () => Promise<void> | void;
}

const UPDATED_SVG_CODE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <radialGradient id="cm-bg" cx="50%" cy="44%" r="60%">
      <stop offset="0%" stop-color="#5a0616" />
      <stop offset="55%" stop-color="#36050e" />
      <stop offset="100%" stop-color="#24050b" />
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#cm-bg)" />
  <circle cx="256" cy="212" r="102" stroke="#e61c34" stroke-width="3.5" />
  <circle cx="256" cy="212" r="68" fill="#e61c34" />
  <g stroke="#ffffff" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M229 190 L238 179 H274 L283 190" fill="none" />
    <rect x="225" y="190" width="62" height="55" rx="7" fill="none" />
    <path d="M243 203 C243 219 269 219 269 203" fill="none" />
  </g>
  <text x="256" y="346" text-anchor="middle" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="38" font-weight="800">Central Mall</text>
  <text x="256" y="378" text-anchor="middle" fill="#e2a8b1" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="600" letter-spacing="2.8">CAMPUS MARKETPLACE</text>
</svg>`;

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  isOpen,
  onClose,
  pwaInstallPrompt,
  hasAppUpdate = false,
  updating = false,
  onApplyUpdate,
}) => {
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [installStatus, setInstallStatus] = useState<string | null>(null);

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  const handleInstallClick = async () => {
    if (pwaInstallPrompt) {
      try {
        pwaInstallPrompt.prompt();
        const choice = await pwaInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setInstallStatus('Central Mall app installed to your device with the new icon!');
        } else {
          setInstallStatus('Installation dismissed. You can install at any time from here.');
        }
      } catch {
        setInstallStatus('Use your browser menu (⋮ or Share) → "Add to Home Screen".');
      }
    } else if (isIOS) {
      setInstallStatus(
        'On iPhone / iPad Safari: Tap the Share button (□↑) at the bottom bar, then choose "Add to Home Screen".'
      );
    } else {
      setInstallStatus(
        'Open browser menu (⋮ or Share) → Tap "Install Central Mall" or "Add to Home Screen".'
      );
    }
  };

  const handleCopySvg = () => {
    navigator.clipboard.writeText(UPDATED_SVG_CODE);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2500);
  };

  const handleDownloadPng = () => {
    const a = document.createElement('a');
    a.href = '/pwa-512x512.png?v=2.1';
    a.download = 'central-mall-app-icon-512x512.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadFavicon = () => {
    const a = document.createElement('a');
    a.href = '/favicon.svg?v=2.1';
    a.download = 'central-mall-favicon.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 15 }}
        className="relative w-full max-w-4xl bg-[#0e0306] border-2 border-[#e61c34]/70 rounded-3xl shadow-[0_0_50px_rgba(230,28,52,0.35)] overflow-hidden text-gray-100 p-6 sm:p-8"
      >
        {/* Top Glow Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#24050B] via-[#e61c34] to-[#ff3355]" />

        {/* Header */}
        <div className="flex items-center justify-between pb-5 border-b border-rose-950/80">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src="/pwa-192x192.png?v=2.1"
                alt="Central Mall App Icon"
                className="w-12 h-12 rounded-2xl border border-[#e61c34]/60 shadow-[0_0_15px_rgba(230,28,52,0.5)] object-cover"
              />
              {hasAppUpdate && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#ff073a] text-white text-[11px] font-black flex items-center justify-center border-2 border-[#0e0306] animate-pulse">
                  1
                </span>
              )}
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-white flex items-center gap-2 flex-wrap">
                <span>Central Mall App & Icon Center</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#e61c34]/20 text-rose-200 border border-[#e61c34]/40 font-mono">
                  v{APP_VERSION}
                </span>
              </h3>
              <p className="text-xs text-rose-200/70">
                Cross-device Home Screen & Desktop installation with official Central Mall emblem
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close App Download Modal"
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-6 items-center">
          {/* Left: Official App Icon Preview & Browser Tab Simulator */}
          <div className="md:col-span-5 flex flex-col items-center bg-[#190509] border border-rose-950 rounded-3xl p-6 relative overflow-hidden text-center">
            <div className="relative mb-4">
              <img
                src="/pwa-512x512.png?v=2.1"
                alt="Central Mall Campus Marketplace Official Icon"
                className="w-36 h-36 rounded-[28px] shadow-[0_12px_36px_rgba(230,28,52,0.45)] border border-[#e61c34]/50 object-cover"
              />
              {hasAppUpdate && (
                <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-[#ff073a] text-white text-[10px] font-black uppercase tracking-wider border-2 border-[#190509] shadow-md">
                  New Icon
                </span>
              )}
            </div>

            {/* Simulated Browser Tab */}
            <div className="w-full bg-[#120306] border border-rose-950/90 rounded-xl p-2.5 flex items-center space-x-2 text-left">
              <div className="flex space-x-1">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
              </div>
              <div className="flex-1 bg-black/50 rounded-lg px-2 py-1 flex items-center space-x-1.5 border border-rose-950 text-[10px] text-gray-200">
                <img
                  src="/favicon-32x32.png?v=2.1"
                  alt=""
                  className="w-3.5 h-3.5 rounded-sm object-cover shrink-0"
                />
                <span className="truncate">Central Mall - Central University Hub</span>
              </div>
            </div>

            <p className="text-[11px] text-rose-200/70 mt-3 leading-relaxed">
              Adaptive PNGs (192px, 512px, Maskable, Apple Touch 180px & multi-res .ico) ready for iOS, Android, macOS & Windows.
            </p>
          </div>

          {/* Right: Update Prompt, Install Action & Device Instructions */}
          <div className="md:col-span-7 space-y-4">
            {/* App Update Alert Card for Existing Installations */}
            {hasAppUpdate && onApplyUpdate && (
              <div className="bg-gradient-to-r from-[#3a0710] to-[#24050b] border border-[#ff243c]/70 rounded-2xl p-4 shadow-lg">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-[#ff3355] shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                      App Update Available • Replace Old Icon
                    </h4>
                    <p className="text-xs text-rose-100/85 mt-1 leading-relaxed">
                      A new Central Mall version (v{APP_VERSION}) with the updated icon is ready. Tap below to activate the update and clear your notification badge.
                    </p>
                    <button
                      onClick={() => onApplyUpdate()}
                      disabled={updating}
                      className="mt-3 w-full py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-[#e61c34] hover:bg-[#ff243c] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
                      <span>{updating ? 'Updating App...' : 'Update Now & Clear Badge'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-[#190509] border border-rose-950 rounded-2xl p-4">
              <h4 className="text-xs font-bold text-rose-200 uppercase tracking-wider mb-2">
                Install / Refresh Home Screen App
              </h4>
              <p className="text-xs text-gray-300 mb-4 leading-relaxed">
                Install Central Mall onto your iPhone, Android, or Desktop with the new icon. If your device previously cached the old icon on your Home Screen, remove the old shortcut and install again.
              </p>

              <button
                onClick={handleInstallClick}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-[#e61c34] to-[#b50e22] hover:from-[#ff243c] hover:to-[#e61c34] shadow-[0_0_20px_rgba(230,28,52,0.4)] flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isIOS ? <Share className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                <span>
                  {pwaInstallPrompt
                    ? 'Install Central Mall App (One-Click)'
                    : isIOS
                    ? 'How to Install on iPhone / iPad'
                    : 'Install / Add to Home Screen'}
                </span>
              </button>

              {installStatus && (
                <div className="mt-3 p-2.5 rounded-xl bg-black/50 border border-rose-900/60 text-xs text-rose-200">
                  {installStatus}
                </div>
              )}
            </div>

            {/* Quick Asset Export Buttons */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={handleDownloadPng}
                className="py-2.5 px-2.5 rounded-xl text-xs font-semibold text-gray-200 bg-[#140407] hover:bg-[#24060d] border border-rose-950 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#e61c34]" />
                <span>Icon PNG</span>
              </button>

              <button
                onClick={handleDownloadFavicon}
                className="py-2.5 px-2.5 rounded-xl text-xs font-semibold text-gray-200 bg-[#140407] hover:bg-[#24060d] border border-rose-950 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#e61c34]" />
                <span>Favicon SVG</span>
              </button>

              <button
                onClick={handleCopySvg}
                className="py-2.5 px-2.5 rounded-xl text-xs font-semibold text-gray-200 bg-[#140407] hover:bg-[#24060d] border border-rose-950 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedSvg ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#e61c34]" />
                )}
                <span>{copiedSvg ? 'Copied!' : 'Copy SVG'}</span>
              </button>
            </div>

            {/* Standalone Suite Link */}
            <div className="pt-1 text-center sm:text-left flex items-center justify-between text-xs text-gray-400">
              <a
                href="/favicon-suite.html"
                target="_blank"
                rel="noreferrer"
                className="text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1"
              >
                <span>Open Fullscreen Favicon & Icon Suite</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-gray-500 font-mono">Shift + A for Admin</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
