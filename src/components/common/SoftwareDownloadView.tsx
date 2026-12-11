import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileArchive,
  FolderCode,
  Laptop,
  MonitorDown,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { Language } from '../../types/domino';
import { getShareableOrigin } from '../../utils/shareUrl';

interface SoftwareDownloadViewProps {
  language: Language;
  onClose: () => void;
  onDownloadWorkspaceJson: () => void;
}

export const SoftwareDownloadView: React.FC<SoftwareDownloadViewProps> = ({
  language,
  onClose,
  onDownloadWorkspaceJson,
}) => {
  const bn = language === 'bn';
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const standaloneInstallUrl =
    typeof window !== 'undefined' ? `${getShareableOrigin()}/?install=1` : '/?install=1';

  return (
    <div className="w-full max-w-[1060px] mx-auto space-y-3 sm:space-y-4">
      {/* Dedicated Header Bar (Exclusive View — No Background Dashboard) */}
      <div className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-700/70 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-slate-800 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {bn ? 'ফিরে যান' : 'Back'}
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white truncate">
              {bn ? 'সম্পূর্ণ সফটওয়্যার ডাউনলোড ও ইনস্টল' : 'Download Full Software & Install App'}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate">
              {bn
                ? 'Installable App (PWA) এবং Complete Project Package (.ZIP) আলাদাভাবে দেওয়া হয়েছে'
                : 'Clearly separated into Installable App (PWA) & Complete Project Source Package (.ZIP)'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 shrink-0"
          aria-label="Close download view"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Two Distinct Cards: Option 1 = Installable App (PWA) | Option 2 = Complete Project ZIP Package */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {/* Card A: Installable App (PWA) */}
        <section className="rounded-2xl glass-pastel-sky border border-sky-300/80 dark:border-sky-800/70 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <MonitorDown className="w-5 h-5" />
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-[10px] font-extrabold uppercase tracking-wide">
                    {bn ? 'অপশন ১ · ইন্সটলেবল অ্যাপ' : 'Option 1 · Installable App (PWA)'}
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {bn ? 'Desktop ও Mobile-এ অ্যাপ ইনস্টল' : 'Install Standalone App (Desktop & Mobile)'}
                  </h2>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  isOnline
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {isOnline ? 'Online Ready' : 'Offline Mode'}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {bn
                ? 'এই Web App-টি অফলাইন ক্যাশিং ও Service Worker সহ একটি পূর্ণাঙ্গ PWA। ইনস্টল করলে আলাদা ব্রাউজার বার ছাড়াই Desktop এবং Mobile-এ অ্যাপের মতো চলবে।'
                : 'Runs as a native-style standalone application on Windows, macOS, Android, and iOS with offline Service Worker caching and full scoring features.'}
            </p>

            <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200/80 dark:border-slate-700 p-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Laptop className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{bn ? 'Desktop (Chrome / Edge):' : 'Desktop (Chrome / Edge):'}</span>
              </div>
              <p className="pl-6 text-[11.5px]">
                {bn
                  ? 'নিচের Install App বাটনে ক্লিক করুন অথবা ব্রাউজার অ্যাড্রেস বারের Install আইকন ব্যবহার করুন।'
                  : 'Click the Install App button below or use the Install icon in the browser address bar (when opened outside an embedded preview frame).'}
              </p>

              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white pt-1">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{bn ? 'Mobile (Android / iPhone Safari):' : 'Mobile (Android & iPhone Safari):'}</span>
              </div>
              <p className="pl-6 text-[11.5px]">
                {isIOS
                  ? bn
                    ? 'Safari-তে Share বাটনে ট্যাপ করে "Add to Home Screen" সিলেক্ট করুন।'
                    : 'Tap the Share icon in Safari toolbar → scroll down and tap "Add to Home Screen".'
                  : bn
                  ? 'Android Chrome মেনু (⋮) থেকে "Install App" বা "Add to Home Screen" ট্যাপ করুন।'
                  : 'Tap "Install App" below or open Chrome Menu (⋮) → "Install App" / "Add to Home Screen".'}
              </p>
            </div>
          </div>

          <div className="pt-1">
            {isInstalled ? (
              <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {bn ? 'অ্যাপ ইতিমধ্যেই ইনস্টল করা আছে' : 'App Installed (Running Standalone)'}
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-opacity"
              >
                <MonitorDown className="w-4 h-4" />
                {bn ? 'এখনই অ্যাপ ইনস্টল করুন (PWA)' : 'Install App Now (PWA)'}
              </button>
            ) : isInIframe ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800 p-2.5 text-[11.5px] text-amber-950 dark:text-amber-100 leading-snug">
                  {bn
                    ? 'AI Studio Preview ফ্রেমের ভেতর থেকে ব্রাউজার অ্যাপ ইনস্টল ও নতুন ট্যাব ব্লক করে। নিচের লিংক কপি করে Chrome/Edge-এর নতুন ট্যাবে ওপেন করুন (অথবা নিচের "..." → Open in new tab চাপুন)।'
                    : 'AI Studio Preview blocks app installation and popups inside this frame. Copy the link below and open it in a new Chrome/Edge tab (or use Preview "..." → Open in new tab).'}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={standaloneInstallUrl}
                    onClick={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-800 dark:text-slate-200"
                    aria-label="App install URL"
                  />
                  <a
                    href={standaloneInstallUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {bn ? 'ওপেন' : 'Open'}
                  </a>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-blue-600/10 border border-blue-400/50 dark:border-blue-700 px-3.5 py-2.5 text-center text-xs font-bold text-blue-900 dark:text-blue-200">
                {isIOS
                  ? bn
                    ? 'iOS Safari: Share আইকন → Add to Home Screen চাপুন'
                    : 'iOS Safari: Tap Share → Add to Home Screen'
                  : bn
                  ? 'ব্রাউজার মেনু (⋮) → "Install App" / "Add to Home Screen" ট্যাপ করুন'
                  : 'Open Browser Menu (⋮) → Tap "Install App" or "Add to Home Screen"'}
              </div>
            )}
          </div>
        </section>

        {/* Card B: Complete Project Backup / Source ZIP Package */}
        <section className="rounded-2xl glass-pastel-emerald border border-emerald-300/80 dark:border-emerald-800/70 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <FileArchive className="w-5 h-5" />
              </div>
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold uppercase tracking-wide">
                  {bn ? 'অপশন ২ · কমপ্লিট প্রজেক্ট প্যাকেজ' : 'Option 2 · Complete Project Backup (.ZIP)'}
                </span>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {bn ? 'সম্পূর্ণ সোর্স কোড ও অ্যাসেট ZIP ডাউনলোড' : 'Complete Software Package (.ZIP Archive)'}
                </h2>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {bn
                ? 'শুধুমাত্র শর্টকাট লিংক নয়—এতে পুরো প্রজেক্টের সকল Application Source Files, Assets, Icons এবং Configuration Files সংরক্ষিত রয়েছে।'
                : 'Not a URL shortcut—this downloads the complete runnable project archive containing all source code, assets, PWA icons, and build configuration files.'}
            </p>

            <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-200/80 dark:border-slate-700 p-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <FolderCode className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{bn ? 'প্যাকেজের ভেতরে যা থাকছে:' : 'Included in ZIP Package:'}</span>
              </div>
              <ul className="pl-6 list-disc space-y-0.5 text-[11.5px]">
                <li>{bn ? 'সম্পূর্ণ React + TypeScript অ্যাপ্লিকেশন (src/)' : 'All Application Files & Scoring Engine (src/)'}</li>
                <li>{bn ? 'লোগো, ওয়ালপেপার এবং PWA আইকন অ্যাসেট (public/)' : 'Brand Logo, Wallpapers & PWA Icons (public/)'}</li>
                <li>{bn ? 'কনফিগারেশন ফাইল (package.json, vite.config.ts, tsconfig.json)' : 'Configuration Files (package.json, vite.config.ts, tsconfig.json)'}</li>
                <li>{bn ? 'অফলাইন চালানোর নির্দেশিকা (README.md)' : 'Setup & Build Instructions (README.md)'}</li>
              </ul>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <a
              href="/dominos-pittu-full-project.zip"
              download="DOMINOS_PITTU_Full_Software_Package.zip"
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-opacity"
            >
              <Download className="w-4 h-4" />
              {bn ? 'সম্পূর্ণ প্রজেক্ট ZIP ডাউনলোড করুন' : 'Download Full Project Package (.ZIP)'}
            </a>

            <button
              type="button"
              onClick={onDownloadWorkspaceJson}
              className="w-full py-2 px-4 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white/85 dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {bn ? 'ম্যাচ ও টুর্নামেন্ট ডেটা ব্যাকআপ (.JSON)' : 'Download Match & Tournament Data Backup (.JSON)'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
