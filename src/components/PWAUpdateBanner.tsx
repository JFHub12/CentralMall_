import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, RefreshCw, X, CheckCircle2, Smartphone } from 'lucide-react';
import { APP_VERSION } from '../hooks/usePWAUpdater';

interface PWAUpdateBannerProps {
  hasUpdate: boolean;
  showBanner: boolean;
  updating: boolean;
  justUpdated: boolean;
  isStandalone: boolean;
  onUpdateNow: () => void;
  onDismiss: () => void;
  onOpenInstallModal: () => void;
  onClearJustUpdated: () => void;
}

export const PWAUpdateBanner: React.FC<PWAUpdateBannerProps> = ({
  hasUpdate,
  showBanner,
  updating,
  justUpdated,
  isStandalone,
  onUpdateNow,
  onDismiss,
  onOpenInstallModal,
  onClearJustUpdated,
}) => {
  return (
    <>
      <AnimatePresence>
        {hasUpdate && showBanner && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] z-50 rounded-2xl bg-[#180307]/95 backdrop-blur-xl border border-[#e61c34]/60 shadow-[0_14px_40px_rgba(36,5,11,0.75)] p-4 text-white"
          >
            <div className="flex items-start gap-3.5">
              {/* New Central Mall Icon Preview with Notification Badge "1" */}
              <div className="relative shrink-0">
                <img
                  src="/pwa-192x192.png?v=2.1"
                  alt="New Central Mall App Icon"
                  className="w-13 h-13 rounded-2xl border border-[#ff243c]/60 shadow-lg object-cover"
                />
                <span
                  aria-label="1 pending app update"
                  className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#ff073a] text-white text-[11px] font-black flex items-center justify-center border-2 border-[#180307] shadow-md animate-pulse"
                >
                  1
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#ff3355] shrink-0" />
                    <span className="text-xs font-extrabold tracking-wide uppercase text-rose-200">
                      App Update • v{APP_VERSION}
                    </span>
                  </div>
                  <button
                    onClick={onDismiss}
                    aria-label="Dismiss update notification"
                    className="p-1 rounded-lg text-rose-300/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h4 className="text-sm font-bold text-white mt-0.5 leading-snug">
                  New Central Mall App Icon Ready
                </h4>
                <p className="text-xs text-rose-100/80 mt-1 leading-relaxed">
                  {isStandalone
                    ? 'Update now to apply the new burgundy Central Mall icon and latest offline performance.'
                    : 'Your app has a new official icon & v2.1 upgrade. Tap Update Now to refresh your device.'}
                </p>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    onClick={onUpdateNow}
                    disabled={updating}
                    id="pwa-update-now-btn"
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#e61c34] to-[#b50e22] hover:from-[#ff243c] hover:to-[#ce1126] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
                    <span>{updating ? 'Updating...' : 'Update to New Icon'}</span>
                  </button>

                  <button
                    onClick={onOpenInstallModal}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-rose-100 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    title="View install & icon refresh options"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post-Update Confirmation Toast */}
      <AnimatePresence>
        {justUpdated && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[390px] z-50 rounded-2xl bg-[#180307]/95 backdrop-blur-xl border border-emerald-500/60 shadow-2xl p-4 text-white"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-white">Central Mall Updated to v{APP_VERSION}</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  New icon and manifest are active! If your phone Home Screen still caches the old icon, remove the shortcut and tap Install App again.
                </p>
                <div className="flex items-center gap-2 mt-2.5">
                  <button
                    onClick={() => {
                      onClearJustUpdated();
                      onOpenInstallModal();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Re-install / Refresh Shortcut
                  </button>
                  <button
                    onClick={onClearJustUpdated}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
