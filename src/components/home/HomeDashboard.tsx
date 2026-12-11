import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Languages,
  Loader2,
  Minus,
  MonitorDown,
  Moon,
  Play,
  Plus,
  Radio,
  Settings,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { isUnplayedBlankMatch } from '../../engine/scoringEngine';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { t } from '../../i18n/translations';
import {
  Language,
  LiveShareSnapshot,
  MatchRecord,
  NavTab,
  ThemeMode,
  TournamentRecord,
} from '../../types/domino';
import { getShareableOrigin } from '../../utils/shareUrl';
import { BrandLogo } from '../common/BrandLogo';
import { SoftwareDownloadView } from '../common/SoftwareDownloadView';
import { OfficialRulebook } from './OfficialRulebook';

interface HomeDashboardProps {
  language: Language;
  theme: ThemeMode;
  uiZoom: number;
  holdThreshold: 5 | 7 | 10;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  publicShares: LiveShareSnapshot[];
  onNavigate: (tab: NavTab) => void;
  onChangeLanguage: (lang: Language) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeZoom: (zoom: number) => void;
  onOpenSettings: () => void;
  onDownloadWorkspaceBackup: () => void;
  onNotify?: (msg: string) => void;
  onStartNewMatch: () => void;
  onOpenMatchInScoreboard: (matchId: string) => void;
  onWatchSpectatorShare: (shareId: string) => void;
  onShareMatch: (match: MatchRecord) => void;
}

type HomeSubView = 'dashboard' | 'guidelines' | 'settings' | 'download';

const RANK_ORDINAL = (rank: number) => {
  if (rank <= 0) return '';
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
};

const RANK_BADGE_STYLE = (rank: number) => {
  if (rank === 1) {
    return 'bg-amber-400 text-amber-950';
  }
  if (rank === 2) {
    return 'bg-sky-200 dark:bg-sky-900/70 text-sky-800 dark:text-sky-200';
  }
  if (rank === 3) {
    return 'bg-emerald-200/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200';
  }
  return 'bg-rose-200/80 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200';
};

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  language,
  theme,
  uiZoom,
  holdThreshold,
  matches,
  tournaments,
  publicShares,
  onChangeLanguage,
  onChangeTheme,
  onChangeZoom,
  onOpenSettings,
  onDownloadWorkspaceBackup,
  onNotify,
  onStartNewMatch,
  onOpenMatchInScoreboard,
  onWatchSpectatorShare,
  onShareMatch,
}) => {
  const dict = t(language);
  const bn = language === 'bn';
  const [subView, setSubView] = useState<HomeSubView>('dashboard');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [installingApp, setInstallingApp] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const categoryScrollRef = useRef<HTMLDivElement>(null);

  const standaloneInstallUrl =
    typeof window !== 'undefined' ? `${getShareableOrigin()}/?install=1` : '/?install=1';

  const handleCopyInstallLink = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(standaloneInstallUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = standaloneInstallUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    onNotify?.(
      copied
        ? bn
          ? 'অ্যাপ লিংক কপি হয়েছে! ব্রাউজারের নতুন ট্যাবে পেস্ট করে ওপেন করুন।'
          : 'App link copied! Paste & open it in a new browser tab.'
        : bn
        ? 'উপরের বক্স থেকে লিংকটি সিলেক্ট করে কপি করুন।'
        : 'Please select and copy the link shown in the box.'
    );
  };

  const handleDownloadSourceZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const res = await fetch('/dominos-pittu-full-project.zip');
      if (!res.ok) throw new Error('Archive unavailable');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'DOMINOS_PITTU_Full_Software_Package.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.(
        bn
          ? 'সম্পূর্ণ প্রজেক্ট ব্যাকআপ (.ZIP) ডাউনলোড হয়েছে!'
          : 'Full Project Backup (.ZIP) downloaded!'
      );
    } catch {
      const a = document.createElement('a');
      a.href = '/dominos-pittu-full-project.zip';
      a.download = 'DOMINOS_PITTU_Full_Software_Package.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify?.(
        bn ? 'প্রজেক্ট ব্যাকআপ (.ZIP) ডাউনলোড শুরু হয়েছে' : 'Project backup (.ZIP) download started'
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleOneClickInstallApp = async () => {
    if (installingApp) return;

    if (isInstalled) {
      onNotify?.(
        bn
          ? 'অ্যাপটি ইতিমধ্যেই আপনার ডিভাইসে ইনস্টল করা আছে!'
          : 'App is already installed on your device!'
      );
      return;
    }

    if (isInstallable) {
      setInstallingApp(true);
      try {
        const accepted = await install();
        if (accepted) {
          onNotify?.(
            bn
              ? 'DOMINOS PITTU অ্যাপ ইনস্টল হচ্ছে!'
              : 'Installing DOMINOS PITTU app to your device!'
          );
          setInstallModalOpen(false);
        } else {
          setInstallModalOpen(true);
        }
      } finally {
        setInstallingApp(false);
      }
      return;
    }

    // Inside preview iframe, iOS Safari, or when browser requires top-level tab / menu tap:
    // Show dedicated 1-Tap Mobile App Install Modal instead of downloading a .ZIP archive.
    setInstallModalOpen(true);
  };

  const activeMatches = useMemo(
    () =>
      matches.filter(
        (m) =>
          (m.currentStatus === 'live' || m.currentStatus === 'ready') &&
          (!isUnplayedBlankMatch(m) || Boolean(m.tournamentId))
      ),
    [matches]
  );

  const totalViewers =
    activeMatches.reduce((sum, m) => sum + (m.viewerCount || 0), 0) +
    publicShares.reduce((sum, s) => sum + (s.viewerCount || 0), 0);

  const activeTournamentsCount = useMemo(
    () => tournaments.filter((trn) => trn.status === 'active').length,
    [tournaments]
  );

  const categoryLiveCounts = useMemo(
    () => [
      {
        key: 'individual' as const,
        label: bn ? 'সিঙ্গেল' : 'Individual',
        count: activeMatches.filter((m) => m.matchType === 'individual').length,
      },
      {
        key: 'rotational_league' as const,
        label: bn ? 'রোটেশনাল লিগ' : 'Rotational Mix',
        count: activeMatches.filter((m) => m.matchType === 'rotational_league').length,
      },
      {
        key: 'individual_knockout' as const,
        label: bn ? 'ইন্ডি. নকআউট' : 'Individual Knockout',
        count: activeMatches.filter((m) => m.matchType === 'individual_knockout').length,
      },
      {
        key: 'team_friendly' as const,
        label: bn ? '২×২ টিম' : '2×2 Team',
        count: activeMatches.filter((m) => m.matchType === 'team_friendly').length,
      },
      {
        key: 'team_knockout' as const,
        label: bn ? '২×২ নকআউট' : '2×2 Knockout',
        count: activeMatches.filter((m) => m.matchType === 'team_knockout').length,
      },
    ],
    [activeMatches, bn]
  );

  const liveCountDisplay =
    activeMatches.length +
    publicShares.filter((s) => !activeMatches.some((m) => m.matchId === s.matchId)).length;

  const scrollCategoryRow = (dir: 'left' | 'right') => {
    const el = categoryScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -160 : 160, behavior: 'smooth' });
  };

  // EXCLUSIVE FULL-VIEW PANEL: GUIDELINES ONLY (Zero Settings, Zero Dashboard/Scoreboard visible)
  if (subView === 'guidelines') {
    return (
      <div className="w-full max-w-[1060px] mx-auto space-y-3 min-w-0">
        <div className="rounded-2xl glass-panel border border-amber-300/80 dark:border-amber-800/70 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSubView('dashboard')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-white/90 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-amber-50 dark:hover:bg-slate-800 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {bn ? 'হোমে ফিরুন' : 'Back'}
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {bn ? 'অফিসিয়াল গেম নিয়মাবলী ও র‍্যাঙ্কিং চার্ট' : 'Official Game Guidelines & Rulebook'}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate">
                {bn ? '২৮ গুটি, ৪ খেলোয়াড় ও ৯টি অফিসিয়াল নিয়ম' : 'All 9 Official Rules & Ranking Point System'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubView('dashboard')}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 shrink-0"
            aria-label="Close guidelines"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <OfficialRulebook
          language={language}
          holdThreshold={holdThreshold}
          expanded={true}
          onToggle={() => setSubView('dashboard')}
        />
      </div>
    );
  }

  // EXCLUSIVE FULL-VIEW PANEL: SETTINGS ONLY (Zero Guidelines, Zero Dashboard/Scoreboard visible)
  if (subView === 'settings') {
    return (
      <div className="w-full max-w-lg mx-auto space-y-2.5 min-w-0">
        <div className="rounded-2xl glass-panel border border-indigo-200/80 dark:border-indigo-800/70 shadow-sm px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSubView('dashboard')}
              className="h-7 px-2.5 rounded-lg border border-indigo-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>{bn ? 'ফিরুন' : 'Back'}</span>
            </button>
            <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
              {bn ? 'কুইক সেটিংস' : 'Quick Settings'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setSubView('dashboard')}
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 flex items-center justify-center shrink-0"
            aria-label="Close settings"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <section className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-700/70 shadow-md p-2.5 sm:p-3.5 space-y-2.5">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-950/60 divide-y divide-slate-200/70 dark:divide-slate-800 overflow-hidden">
            {/* Language Switch */}
            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-slate-800 dark:text-slate-100">
                <Languages className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                {bn ? 'ভাষা' : 'Language'}
              </span>
              <div className="inline-flex rounded-lg bg-slate-200/75 dark:bg-slate-800 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-colors ${
                    language === 'en' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('bn')}
                  className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-colors ${
                    language === 'bn' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>

            {/* Day / Night Mode */}
            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-slate-800 dark:text-slate-100">
                {theme === 'dark' ? (
                  <Moon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                )}
                {bn ? 'ডে / নাইট' : 'Day / Night'}
              </span>
              <div className="inline-flex rounded-lg bg-slate-200/75 dark:bg-slate-800 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeTheme('light')}
                  className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-colors ${
                    theme === 'light' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Day
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('dark')}
                  className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-colors ${
                    theme === 'dark' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Night
                </button>
              </div>
            </div>

            {/* Quick Zoom + / - */}
            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100">
                {bn ? 'ডিসপ্লে জুম' : 'Display Zoom'}
              </span>
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.max(75, uiZoom - 5))}
                  disabled={uiZoom <= 75}
                  className="w-6 h-6 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center disabled:opacity-40 text-slate-800 dark:text-white"
                  aria-label="Zoom out"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-10 text-center text-[11px] font-mono font-extrabold tabular-score text-slate-900 dark:text-white">
                  {uiZoom}%
                </span>
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.min(125, uiZoom + 5))}
                  disabled={uiZoom >= 125}
                  className="w-6 h-6 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center disabled:opacity-40 text-slate-800 dark:text-white"
                  aria-label="Zoom in"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-9 px-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white flex items-center justify-center gap-1.5 text-[11px] font-extrabold shadow-xs transition-opacity"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{bn ? 'সব সেটিংস ও সাউন্ড' : 'All Settings'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('download')}
              className="h-9 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white flex items-center justify-center gap-1.5 text-[11px] font-extrabold shadow-xs transition-opacity"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{bn ? 'অ্যাপ ইনস্টল' : 'Install App'}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // EXCLUSIVE FULL-VIEW PANEL: DOWNLOAD FULL SOFTWARE ONLY
  if (subView === 'download') {
    return (
      <SoftwareDownloadView
        language={language}
        onClose={() => setSubView('dashboard')}
        onDownloadWorkspaceJson={onDownloadWorkspaceBackup}
      />
    );
  }

  // MAIN HOME DASHBOARD VIEW
  return (
    <div className="space-y-2 sm:space-y-3 w-full max-w-[1060px] mx-auto min-w-0">
      {/* 1. COMPACT SINGLE-ROW BRAND BLOCK + SETTINGS & INSTALL PILLS */}
      <section className="px-1 sm:px-2 py-0.5 sm:py-1 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        {/* Left: Brand Symbol + Unclipped Title */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="sm:hidden w-8 h-8 rounded-lg overflow-hidden bg-white border-2 border-slate-900 dark:border-amber-400/80 ring-1 ring-amber-400/80 shadow-[0_2px_6px_rgba(15,23,42,0.2)] p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-11-27_at_12.03.16_AM_ef5c43eb.jpeg"
              alt="DOMINOS PITTU Logo"
              className="w-full h-full object-contain rounded-[inherit]"
            />
          </div>
          <div className="hidden sm:block shrink-0">
            <BrandLogo size="md" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-lg font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              {dict.appName}
            </h1>
            <p className="text-[9px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 leading-tight truncate">
              {dict.appSubtitle}
            </p>
          </div>
        </div>

        {/* Right: Settings (White) | App Install Pill (Blue->Purple) */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubView('settings')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[10.5px] sm:text-xs font-extrabold shadow-xs transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
            <span>{bn ? 'সেটিংস' : 'Settings'}</span>
          </button>

          <button
            type="button"
            disabled={installingApp}
            onClick={() => void handleOneClickInstallApp()}
            aria-label={bn ? 'এক ক্লিকে অ্যাপ ইনস্টল করুন' : 'One-Click Install Mobile App'}
            title={bn ? 'এক ক্লিকে অ্যাপ ইনস্টল করুন' : 'One-Click Install Mobile App'}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 disabled:opacity-75 text-white shadow-sm transition-all active:scale-[0.98] shrink-0"
          >
            {installingApp ? (
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
            ) : isInstalled ? (
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.4]" />
            ) : (
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.4]" />
            )}
            <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-200 stroke-[2.5]" />
            <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2]" />
          </button>
        </div>
      </section>

      {/* 3. DASHBOARD OVERVIEW & LIVE STATUS */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-1 text-[9.5px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
            <Radio className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">{bn ? 'টুর্নামেন্ট ও লাইভ স্ট্যাটাস' : 'TOURNAMENT & LIVE STATUS'}</span>
          </div>
          <span className="text-[9.5px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-score shrink-0">
            {totalViewers} {bn ? 'জন দর্শক' : 'Spectators Online'}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 sm:gap-2.5">
          {/* Card 1: Active Live Matches */}
          <div className="rounded-lg sm:rounded-xl glass-pastel-rose border border-rose-300/85 dark:border-rose-800/70 px-1.5 py-1 sm:p-2.5 shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-0.5">
              <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                <span className="w-4 h-4 sm:w-7 sm:h-7 rounded sm:rounded-lg bg-rose-200/85 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <Radio className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                </span>
                <span className="text-sm sm:text-xl font-black text-rose-900 dark:text-rose-200 tabular-score leading-none">
                  {String(liveCountDisplay).padStart(2, '0')}
                </span>
              </div>
              <span className="px-1 sm:px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[6.5px] sm:text-[9px] font-extrabold uppercase leading-none shrink-0">
                LIVE
              </span>
            </div>
            <div className="mt-0.5 sm:mt-1 text-[8px] sm:text-xs font-semibold text-rose-800 dark:text-rose-300 leading-tight truncate">
              <span className="sm:hidden">{bn ? 'লাইভ ম্যাচ' : 'Live Match'}</span>
              <span className="hidden sm:inline">{bn ? 'অ্যাক্টিভ লাইভ ম্যাচ' : 'Active Live Matches'}</span>
            </div>
          </div>

          {/* Card 2: Total Tournaments */}
          <div className="rounded-lg sm:rounded-xl glass-pastel-sky border border-sky-300/85 dark:border-sky-800/70 px-1.5 py-1 sm:p-2.5 shadow-xs min-w-0">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="w-4 h-4 sm:w-7 sm:h-7 rounded sm:rounded-lg bg-sky-200/85 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                <Trophy className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
              </span>
              <span className="text-sm sm:text-xl font-black text-sky-900 dark:text-sky-200 tabular-score leading-none">
                {String(tournaments.length).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-0.5 sm:mt-1 text-[8px] sm:text-xs font-semibold text-sky-800 dark:text-sky-300 leading-tight truncate">
              <span className="sm:hidden">{bn ? 'টুর্নামেন্ট' : 'Tournaments'}</span>
              <span className="hidden sm:inline">{dict.home.totalTournaments}</span>
            </div>
          </div>

          {/* Card 3: Active Tournaments */}
          <div className="rounded-lg sm:rounded-xl glass-pastel-emerald border border-emerald-300/85 dark:border-emerald-800/70 px-1.5 py-1 sm:p-2.5 shadow-xs min-w-0">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="w-4 h-4 sm:w-7 sm:h-7 rounded sm:rounded-lg bg-emerald-200/85 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Award className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
              </span>
              <span className="text-sm sm:text-xl font-black text-emerald-900 dark:text-emerald-200 tabular-score leading-none">
                {String(activeTournamentsCount).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-0.5 sm:mt-1 text-[8px] sm:text-xs font-semibold text-emerald-800 dark:text-emerald-300 leading-tight truncate">
              <span className="sm:hidden">{bn ? 'সক্রিয়' : 'Active Trn.'}</span>
              <span className="hidden sm:inline">{dict.home.activeTournaments}</span>
            </div>
          </div>

          {/* Card 4: Live Viewer Count */}
          <div className="rounded-lg sm:rounded-xl glass-pastel-amber border border-amber-300/85 dark:border-amber-800/70 px-1.5 py-1 sm:p-2.5 shadow-xs min-w-0">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="w-4 h-4 sm:w-7 sm:h-7 rounded sm:rounded-lg bg-amber-200/85 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Eye className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
              </span>
              <span className="text-sm sm:text-xl font-black text-amber-900 dark:text-amber-200 tabular-score leading-none">
                {String(totalViewers).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-0.5 sm:mt-1 text-[8px] sm:text-xs font-semibold text-amber-800 dark:text-amber-300 leading-tight truncate">
              <span className="sm:hidden">{bn ? 'দর্শক' : 'Live Viewers'}</span>
              <span className="hidden sm:inline">{dict.home.liveViewers}</span>
            </div>
          </div>
        </div>

        {/* All Category Live Match Status — STRICTLY SINGLE HORIZONTAL SWIPEABLE/SCROLLABLE ROW */}
        <div className="rounded-xl glass-panel border border-sky-200/75 dark:border-slate-700/70 px-2 py-1.5 sm:px-3 sm:py-1.5 flex items-center gap-1.5 min-w-0">
          <span className="text-[8.5px] sm:text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap">
            {bn ? 'ক্যাটাগরি লাইভ:' : 'Category Live:'}
          </span>

          <button
            type="button"
            onClick={() => scrollCategoryRow('left')}
            className="hidden sm:inline-flex p-0.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800 shrink-0"
            aria-label="Scroll categories left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div
            ref={categoryScrollRef}
            className="flex-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x min-w-0"
          >
            {categoryLiveCounts.map((cat) => (
              <span
                key={cat.key}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md sm:rounded-lg bg-white/85 dark:bg-slate-900/85 border border-sky-200/80 dark:border-slate-700 text-[9px] sm:text-[11px] font-bold text-slate-800 dark:text-slate-100 tabular-score whitespace-nowrap shrink-0"
              >
                <span>{cat.label}</span>
                <span
                  className={`px-1 rounded text-[8.5px] sm:text-[9.5px] font-extrabold ${
                    cat.count > 0
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cat.count}
                </span>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollCategoryRow('right')}
            className="hidden sm:inline-flex p-0.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800 shrink-0"
            aria-label="Scroll categories right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 4. ACTIVE LIVE MATCHES */}
      <section className="space-y-1 sm:space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-1 text-[9.5px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
            <Radio className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">{bn ? 'চলমান লাইভ ম্যাচসমূহ' : 'ACTIVE LIVE MATCHES'}</span>
          </div>
          <span className="text-[9.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
            {liveCountDisplay} {bn ? 'টি চলমান' : 'in progress'}
          </span>
        </div>

        {activeMatches.length === 0 && publicShares.length === 0 ? (
          <div className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-700/60 p-4 text-center space-y-2">
            <Users className="w-7 h-7 text-blue-500 mx-auto" />
            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
              {bn ? 'এখন কোনো লাইভ ম্যাচ চলছে না।' : 'No active live matches right now.'}
            </p>
            <button
              type="button"
              onClick={onStartNewMatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Play className="w-3.5 h-3.5" />
              {dict.actions.newMatch}
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 sm:space-y-2">
            {activeMatches.map((match) => {
              const sorted = [...match.players].sort((a, b) => a.totalPoints - b.totalPoints);
              const hasScoredRound =
                match.rounds.some((r) => r.roundEvent !== 'void' && r.roundEvent !== 'four_doubles') &&
                match.players.some((p) => p.totalPoints > 0);
              return (
                <div
                  key={match.matchId}
                  className="rounded-xl sm:rounded-2xl glass-panel border border-sky-200/85 dark:border-slate-700/70 shadow-sm p-1.5 sm:p-3 space-y-1 sm:space-y-1.5"
                >
                  {/* Header */}
                  <div className="space-y-0.5 sm:space-y-1">
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <div className="flex items-center gap-1 min-w-0 flex-1">
                        <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-rose-100 dark:bg-rose-950 border border-rose-300 dark:border-rose-700 flex items-center justify-center shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                        </span>
                        <h3 className="text-[11px] sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {match.matchTitle || match.scheduleLabel}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[8px] sm:text-[9.5px] font-extrabold uppercase leading-none">
                          LIVE
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-sky-100/90 dark:bg-slate-800 text-sky-900 dark:text-slate-200 text-[8px] sm:text-[9.5px] font-bold leading-none tabular-score">
                          R{match.rounds.length}
                        </span>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full glass-pastel-sky border border-sky-200 dark:border-sky-800 text-[8.5px] sm:text-[11px] font-bold text-blue-700 dark:text-blue-300 leading-none tabular-score">
                          <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          {match.viewerCount || 1} Live
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pl-4">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100/90 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 text-[8.5px] sm:text-[10px] font-bold leading-none">
                        {dict.categories[match.matchType]}
                      </span>
                    </div>
                  </div>

                  {/* Table Header */}
                  <div className="grid grid-cols-12 px-1.5 sm:px-2 text-[8px] sm:text-[9.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    <div className="col-span-6 sm:col-span-7">{bn ? 'খেলোয়াড়ের নাম' : 'NAME OF PLAYER'}</div>
                    <div className="col-span-3 text-center">{bn ? 'পয়েন্ট' : 'POINT'}</div>
                    <div className="col-span-3 sm:col-span-2 text-right">{bn ? 'র‍্যাঙ্ক' : 'RANK'}</div>
                  </div>

                  {/* Player Rows */}
                  <div className="space-y-0.5">
                    {sorted.map((p, idx) => (
                      <div
                        key={p.playerId}
                        className="grid grid-cols-12 items-center rounded-lg sm:rounded-xl bg-white/75 dark:bg-slate-950/60 border border-sky-200/70 dark:border-slate-800/70 px-1.5 sm:px-3 py-0.5 sm:py-1 text-[10.5px] sm:text-xs"
                      >
                        <div className="col-span-6 sm:col-span-7 flex items-center gap-1 min-w-0">
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">{idx + 1}.</span>
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {p.playerName}
                            {p.teamName ? ` (${p.teamName})` : ''}
                          </span>
                          {p.slotIndex === match.currentStarterIndex && (
                            <span className="px-1 py-0.5 rounded bg-blue-600 text-white text-[8px] font-extrabold leading-none shrink-0">
                              S
                            </span>
                          )}
                          {p.mitCount > 0 && (
                            <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[8px] font-extrabold leading-none shrink-0">
                              MIT
                            </span>
                          )}
                          {p.holdCount > 0 && (
                            <span className="px-1 py-0.5 rounded bg-yellow-600 text-white text-[8px] font-extrabold leading-none shrink-0">
                              H
                            </span>
                          )}
                        </div>

                        <div className="col-span-3 text-center font-extrabold tabular-score text-slate-900 dark:text-white">
                          {p.totalPoints}{' '}
                          <span className="text-[9px] font-normal text-slate-500 dark:text-slate-400">pts</span>
                        </div>

                        <div className="col-span-3 sm:col-span-2 flex justify-end min-h-[1.2rem] items-center">
                          {hasScoredRound && p.rank > 0 ? (
                            <span
                              className={`px-1.5 sm:px-2 py-0.5 rounded text-[9.5px] sm:text-[10.5px] font-extrabold leading-tight tabular-score ${RANK_BADGE_STYLE(
                                p.rank
                              )}`}
                            >
                              {RANK_ORDINAL(p.rank)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Compact Side-by-Side Action Buttons */}
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenMatchInScoreboard(match.matchId)}
                      className="w-full py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-opacity"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{dict.actions.watchLive}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareMatch(match)}
                      className="w-full py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-opacity"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{bn ? 'শেয়ার লিংক' : 'Share Live Link'}</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {publicShares
              .filter((s) => !activeMatches.some((m) => m.matchId === s.matchId))
              .map((share) => (
                <div
                  key={share.shareId}
                  className="rounded-2xl glass-panel border border-sky-200/85 dark:border-slate-700/70 shadow-sm p-2.5 sm:p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-extrabold uppercase shrink-0">
                        PUBLIC LIVE
                      </span>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {share.matchTitle}
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-score shrink-0">
                      {share.viewerCount} Viewers
                    </span>
                  </div>
                  <div className="space-y-1">
                    {share.players.map((p, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg bg-white/75 dark:bg-slate-950/60 border border-sky-200/70 dark:border-slate-800/70 px-2.5 py-1.5 text-[11px] sm:text-xs"
                      >
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {idx + 1}. {p.playerName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold tabular-score text-slate-900 dark:text-white">
                            {p.totalPoints} pts
                          </span>
                          {share.roundNumber > 0 && p.rank > 0 ? (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold tabular-score ${RANK_BADGE_STYLE(
                                p.rank
                              )}`}
                            >
                              {RANK_ORDINAL(p.rank)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onWatchSpectatorShare(share.shareId)}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    {dict.actions.watchLive}
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* 5. GUIDELINES BAR — Below Active Live Matches, Right Above Footer */}
      <section className="pt-1">
        <button
          type="button"
          onClick={() => setSubView('guidelines')}
          className="w-full rounded-xl sm:rounded-2xl glass-pastel-amber border border-amber-300/85 dark:border-amber-800/70 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2.5 shadow-xs hover:shadow-sm transition-all active:scale-[0.995] text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                {bn ? 'নিয়মাবলী (Guidelines) ও র‍্যাঙ্কিং চার্ট' : 'Guidelines & Official Rulebook'}
              </div>
              <div className="text-[10px] sm:text-xs font-semibold text-amber-900/80 dark:text-amber-200/80 truncate">
                {bn ? '২৮ গুটি, ৪ খেলোয়াড় ও ৯টি অফিসিয়াল নিয়ম দেখুন' : '28 Domino Tiles, 9 Official Rules & Ranking Points'}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] sm:text-xs font-extrabold shadow-xs shrink-0 whitespace-nowrap">
            <span>{bn ? 'নিয়মাবলী' : 'Guidelines'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </section>

      {/* 1-Tap Mobile App Install Modal (Portaled to document.body at z-[100]) */}
      {installModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3"
            onClick={() => setInstallModalOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/90 dark:border-slate-700 shadow-2xl p-4 sm:p-5 space-y-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandLogo size="sm" />
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                      {bn ? 'DOMINOS PITTU অ্যাপ ইনস্টল' : 'Install DOMINOS PITTU App'}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {bn ? 'মোবাইল ও ডেস্কটপে সরাসরি অ্যাপ ইনস্টল' : 'Install standalone app on Mobile & Desktop'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
                  aria-label="Close install modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isInstalled ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3 flex items-center gap-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {bn
                      ? 'অ্যাপটি ইতিমধ্যেই আপনার ডিভাইসে ইনস্টল করা আছে।'
                      : 'DOMINOS PITTU is already installed on this device.'}
                  </span>
                </div>
              ) : isInstallable ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {bn
                      ? 'আপনার ডিভাইসে অ্যাপ ইনস্টল করার জন্য প্রস্তুত! নিচের বাটনে ১ বার ট্যাপ করলেই মোবাইলের হোম স্ক্রিনে অ্যাপ ইনস্টল হয়ে যাবে।'
                      : 'Ready for instant installation! Tap below once to install DOMINOS PITTU onto your device.'}
                  </p>
                  <button
                    type="button"
                    disabled={installingApp}
                    onClick={() => void handleOneClickInstallApp()}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md"
                  >
                    <MonitorDown className="w-4 h-4" />
                    {bn ? '১ ক্লিকে অ্যাপ ইনস্টল করুন' : 'Install App in 1 Click'}
                  </button>
                </div>
              ) : isInIframe ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-slate-800 dark:text-slate-200 leading-relaxed space-y-1.5">
                    <p className="font-bold text-amber-900 dark:text-amber-200">
                      {bn
                        ? 'AI Studio Preview ফ্রেমে সরাসরি ইনস্টল ও নতুন ট্যাব ব্লক থাকে:'
                        : 'AI Studio Preview blocks direct install & popups:'}
                    </p>
                    <p>
                      {bn
                        ? '১. নিচের "লিংক কপি করুন" চাপুন (অথবা নিচের Preview বার থেকে "..." → Open in new tab চাপুন)।'
                        : '1. Tap "Copy App Link" below (or tap "..." → Open in new tab at the bottom of Preview).'}
                    </p>
                    <p>
                      {bn
                        ? '২. Chrome বা Edge-এর নতুন ট্যাবে পেস্ট করে খুলুন, তারপর "Install Now" বা মেনু (⋮ / ≡) → "Install app / Add to phone" ট্যাপ করুন।'
                        : '2. Open it in a full Chrome/Edge tab, then tap "Install Now" or menu (⋮ / ≡) → "Install app / Add to phone".'}
                    </p>
                  </div>

                  <input
                    type="text"
                    readOnly
                    value={standaloneInstallUrl}
                    onClick={(e) => e.currentTarget.select()}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono text-slate-800 dark:text-slate-200"
                    aria-label="App install link"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyInstallLink()}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      {bn ? 'লিংক কপি করুন' : 'Copy App Link'}
                    </button>

                    <a
                      href={standaloneInstallUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 rounded-xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      {bn ? 'নতুন ট্যাবে খুলুন' : 'Open Tab'}
                    </a>
                  </div>
                </div>
              ) : isIOS ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-slate-800 dark:text-slate-200 space-y-1.5">
                    <p className="font-bold text-amber-900 dark:text-amber-200">
                      {bn ? 'iPhone / iPad (Safari) ইনস্টল পদ্ধতি:' : 'iPhone / iPad (Safari) Install Steps:'}
                    </p>
                    <p>
                      {bn
                        ? '১. Safari-এর নিচে Share (↑) বাটনে ট্যাপ করুন।'
                        : '1. Tap the Share (↑) icon in Safari.'}
                    </p>
                    <p>
                      {bn
                        ? '২. নিচে স্ক্রল করে "Add to Home Screen" সিলেক্ট করে Add চাপুন।'
                        : '2. Scroll down, tap "Add to Home Screen", then tap Add.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyInstallLink()}
                    className="w-full py-2 px-3 rounded-xl border border-sky-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {bn ? 'অ্যাপ লিংক কপি করুন' : 'Copy App Link'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 p-3 text-xs text-slate-800 dark:text-slate-200 space-y-1.5">
                    <p className="font-bold text-blue-900 dark:text-blue-200">
                      {bn ? 'ব্রাউজার মেনু থেকে ইনস্টল করুন:' : 'Install from Browser Menu:'}
                    </p>
                    <p>
                      {bn
                        ? 'Chrome-এ উপরের মেনু (⋮) → "Install app" / "Add to home screen" অথবা Edge-এ নিচের ডানদিকের মেনু (≡) → "Add to phone" ট্যাপ করুন।'
                        : 'In Chrome tap (⋮) → "Install app" / "Add to home screen", or in Edge tap bottom menu (≡) → "Add to phone".'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MonitorDown className="w-3.5 h-3.5" />
                      {bn ? 'রিফ্রেশ করুন' : 'Refresh'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyInstallLink()}
                      className="w-full py-2 px-3 rounded-xl border border-sky-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {bn ? 'লিংক কপি' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleDownloadSourceZip()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-60"
                >
                  {downloadingZip ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileArchive className="w-3.5 h-3.5" />
                  )}
                  {bn ? 'সোর্স কোড ব্যাকআপ (.ZIP) ডাউনলোড' : 'Download Project Source (.ZIP)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInstallModalOpen(false);
                    setSubView('download');
                  }}
                  className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {bn ? 'সব অপশন দেখুন' : 'All Options'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
