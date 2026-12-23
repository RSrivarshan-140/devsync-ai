import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Monitor, Smartphone } from 'lucide-react';
import { Modal } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallAppButton({
  onToast,
}: {
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const installUrl =
    typeof window !== 'undefined'
      ? window.location.href.replace('127.0.0.1', 'localhost')
      : 'http://localhost:8000/';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(installUrl);
      setCopied(true);
      onToast?.('Copied URL — paste into Chrome or Edge to install.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast?.(installUrl, 'success');
    }
  };

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari iOS standalone flag
      window.navigator.standalone === true;
    if (isStandalone) {
      setInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      onToast?.('DevSync AI installed as an app!', 'success');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [onToast]);

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setGuideOpen(true);
  };

  if (installed) {
    return (
      <span
        className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 sm:inline-flex"
        title="Running as an installed standalone app"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        App Mode
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
        title="Install DevSync AI as a desktop or mobile app"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title="Install DevSync AI as an App">
        <div className="space-y-4 text-xs text-slate-300">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-amber-100">
            Embedded preview tabs cannot install apps directly. Open the URL below in{' '}
            <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> to trigger the native app installer.
            <div className="mt-2.5 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-cyan-300">
                {installUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/25 px-2.5 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/35"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5">
            <Monitor className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
            <div>
              <p className="font-semibold text-white">Windows / macOS / Linux (Chrome or Edge)</p>
              <p className="mt-1 leading-relaxed text-slate-400">
                Click the <strong className="text-slate-200">Install icon</strong> in the right side of your browser address bar, or open menu{' '}
                <span className="font-mono text-cyan-300">⋮ → Cast, save, and share → Install DevSync AI</span>.
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500">
                On Windows, you can also double-click <span className="font-mono text-slate-300">Launch-DevSync-AI.bat</span> in the project folder to open it in a dedicated app window.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-violet-400" />
            <div>
              <p className="font-semibold text-white">Android &amp; iPhone / iPad</p>
              <p className="mt-1 leading-relaxed text-slate-400">
                <strong className="text-slate-200">Android (Chrome):</strong> Tap <span className="font-mono text-cyan-300">⋮ → Install app</span> or <span className="font-mono text-cyan-300">Add to Home screen</span>.
              </p>
              <p className="mt-1 leading-relaxed text-slate-400">
                <strong className="text-slate-200">iOS (Safari):</strong> Tap the <span className="font-mono text-cyan-300">Share</span> button, then choose <span className="font-mono text-cyan-300">Add to Home Screen</span>.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
            >
              Got it
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
