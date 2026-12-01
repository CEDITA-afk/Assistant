import React, { useState } from 'react';
import { Check, Copy, Download, Monitor, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  fullWidth = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Nasconde il pulsante solo se l'app è già in esecuzione come PWA installata
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(window.location.href);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Installa Cadence in locale sul dispositivo"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isInstallable
            ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
            : 'border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
        } ${fullWidth ? 'w-full py-2.5' : ''}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={fullWidth ? '' : 'hidden sm:inline'}>
          {isInstallable ? 'Installa App' : 'Scarica App'}
        </span>
        {!fullWidth && <span className="sm:hidden">Installa</span>}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Installa Cadence in locale"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Installa Cadence in Locale (PWA)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Funziona offline come app nativa su Pixel Pro, iPhone e PC
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Chiudi finestra installazione"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isInstallable ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Il browser è pronto per installare Cadence direttamente sulla schermata Home.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) setShowGuide(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Installa ora sul dispositivo
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {isInIframe && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 p-3 text-amber-800 dark:text-amber-200">
                    Stai visualizzando l&apos;app dentro un&apos;anteprima incorporata: per far comparire l&apos;installazione diretta, apri il link dell&apos;app (o il tuo link GitHub Pages) in una scheda dedicata di Chrome.
                  </div>
                )}

                {isIOS ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                      <Smartphone className="h-4 w-4 text-blue-500" />
                      <span>iPhone / iPad (Safari)</span>
                    </div>
                    <p>
                      1. Tocca il pulsante <strong>Condividi</strong> nella barra di Safari.
                      <br />
                      2. Scorri e seleziona <strong>Aggiungi alla schermata Home</strong>.
                    </p>
                  </div>
                ) : isAndroid ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                      <Smartphone className="h-4 w-4 text-emerald-500" />
                      <span>Google Pixel Pro / Android (Chrome)</span>
                    </div>
                    <p>
                      1. Tocca il menu <strong>⋮</strong> in alto a destra su Chrome.
                      <br />
                      2. Tocca <strong>Aggiungi a schermata Home</strong> → <strong>Installa</strong>.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-1.5">
                      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                        <Smartphone className="h-4 w-4 text-emerald-500" />
                        <span>Su Google Pixel Pro / Android (Chrome)</span>
                      </div>
                      <p>
                        Apri il sito su Chrome, tocca <strong>⋮</strong> in alto a destra e seleziona <strong>Aggiungi a schermata Home</strong> → <strong>Installa</strong>.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-1.5">
                      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                        <Monitor className="h-4 w-4 text-blue-500" />
                        <span>Su Computer (Chrome / Edge)</span>
                      </div>
                      <p>
                        Clicca l&apos;icona <strong>Installa</strong> nella barra degli indirizzi in alto a destra, oppure dal menu <strong>⋮ → Trasmetti, salva e condividi → Installa pagina come app</strong>.
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Link copiato
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copia link app
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
