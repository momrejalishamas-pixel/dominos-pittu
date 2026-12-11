import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Image as ImageIcon,
  Languages,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Smartphone,
  Sun,
  Upload,
  Vibrate,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  AuditLogEntry,
  MatchRecord,
  TournamentRecord,
  UserSettings,
  WallpaperId,
  WorkspaceBackup,
} from '../../types/domino';
import { ConfirmModal } from '../common/ConfirmModal';

interface SettingsModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  settings: UserSettings;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
  onClose: () => void;
  onUpdateSettings: (next: UserSettings) => void;
  onTestSound: () => void;
  onRestoreBackup: (backup: WorkspaceBackup) => void;
  onFactoryReset: () => void;
}

type SettingsTab = 'display' | 'sound' | 'rules' | 'data';

export const WALLPAPER_OPTIONS: {
  id: WallpaperId;
  label: string;
  shortLabel: string;
  bnLabel: string;
  src: string;
}[] = [
  {
    id: 'green_felt',
    label: 'Green Felt Table (Default)',
    shortLabel: 'Green Felt',
    bnLabel: 'গ্রিন ফেল্ট',
    src: '/assets/aistudio/Background-1__1__ead69498.jpg',
  },
  {
    id: 'wooden_table',
    label: 'Classic Wooden Table',
    shortLabel: 'Wood Table',
    bnLabel: 'কাঠের টেবিল',
    src: '/assets/aistudio/Background-1__2__d8c28870.jpg',
  },
  {
    id: 'black_cascading',
    label: 'Black Cascading Dominos',
    shortLabel: 'Dark Domino',
    bnLabel: 'ব্ল্যাক ডমিনো',
    src: '/assets/aistudio/Background-1__3__04503746.jpg',
  },
  {
    id: 'blue_tiles',
    label: 'Blue Tiles Domino Art',
    shortLabel: 'Blue Art',
    bnLabel: 'ব্লু টাইলস',
    src: '/assets/aistudio/Background-1__1__34f99afc.jpeg',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  isAdmin,
  settings,
  matches,
  tournaments,
  auditLogs,
  onClose,
  onUpdateSettings,
  onTestSound,
  onRestoreBackup,
  onFactoryReset,
}) => {
  const bn = settings.language === 'bn';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('display');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const update = (patch: Partial<UserSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  const updateSound = (patch: Partial<UserSettings['sound']>) => {
    onUpdateSettings({ ...settings, sound: { ...settings.sound, ...patch } });
  };

  const handleDownloadBackup = () => {
    const backup: WorkspaceBackup = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      matches,
      tournaments,
      auditLogs,
      settings,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dominos_pittu_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackup;
      if (!Array.isArray(parsed.matches) || !Array.isArray(parsed.tournaments)) {
        setRestoreMsg('Invalid backup JSON structure.');
        return;
      }
      onRestoreBackup(parsed);
      setRestoreMsg(bn ? 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে।' : 'Workspace backup restored successfully.');
    } catch {
      setRestoreMsg(bn ? 'ফাইল পড়া যায়নি।' : 'Failed to parse JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'display', label: bn ? 'ডিসপ্লে' : 'Display', icon: Sliders },
    { id: 'sound', label: bn ? 'সাউন্ড' : 'Sound', icon: Volume2 },
    { id: 'rules', label: bn ? 'রুলস' : 'Rules', icon: Shield },
    { id: 'data', label: bn ? 'ডেটা' : 'Backup', icon: Download },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md sm:max-w-lg max-h-[88dvh] flex flex-col overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sleek Premium Header */}
        <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-50/90 via-white to-sky-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/80 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Settings className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                {bn ? 'সেটিংস ও কন্ট্রোল' : 'Settings & Control'}
              </h2>
              <p className="text-[9.5px] font-medium text-slate-500 dark:text-slate-400 leading-tight truncate">
                {bn ? 'থিম, ওয়ালপেপার, সাউন্ড, রুলস ও ব্যাকআপ' : 'Theme, Wallpaper, Sound, Rules & Backup'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center shrink-0"
            aria-label="Close settings"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Segmented Tab Strip */}
        <div className="px-3 pt-2 pb-1.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40 shrink-0">
          <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/90">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-7 px-1.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-all truncate ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body (Compact Single-Screen Groups) */}
        <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto text-xs">
          {activeTab === 'display' && (
            <>
              {/* Grouped Control Rows */}
              <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/65 dark:bg-slate-950/50 divide-y divide-slate-200/70 dark:divide-slate-800/80 overflow-hidden">
                {/* Appearance */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    {settings.theme === 'dark' ? (
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    {bn ? 'থিম মোড' : 'Appearance'}
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => update({ theme: 'light' })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold inline-flex items-center gap-1 transition-all ${
                        settings.theme === 'light'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Sun className="w-3 h-3" />
                      Day
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ theme: 'dark' })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold inline-flex items-center gap-1 transition-all ${
                        settings.theme === 'dark'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Moon className="w-3 h-3" />
                      Night
                    </button>
                  </div>
                </div>

                {/* Language */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    <Languages className="w-3.5 h-3.5 text-blue-600" />
                    {bn ? 'ভাষা' : 'Language'}
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => update({ language: 'en' })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-all ${
                        settings.language === 'en'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ language: 'bn' })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold transition-all ${
                        settings.language === 'bn'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                </div>

                {/* Display Zoom */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    <ZoomIn className="w-3.5 h-3.5 text-purple-600" />
                    {bn ? 'ডিসপ্লে জুম' : 'Display Zoom'}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => update({ uiZoom: 100 })}
                      className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mr-1 hover:underline"
                    >
                      {bn ? 'রিসেট' : 'Reset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ uiZoom: Math.max(75, (settings.uiZoom || 100) - 5) })}
                      className="w-6 h-6 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      aria-label="Zoom out"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-10 text-center font-mono font-extrabold text-[11px] tabular-nums text-slate-900 dark:text-white">
                      {settings.uiZoom || 100}%
                    </span>
                    <button
                      type="button"
                      onClick={() => update({ uiZoom: Math.min(125, (settings.uiZoom || 100) + 5) })}
                      className="w-6 h-6 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      aria-label="Zoom in"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Mobile Compact Scale */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                    {bn ? 'মোবাইল ভিউ' : 'Mobile View'}
                  </span>
                  <button
                    type="button"
                    onClick={() => update({ mobileCompactScale: !settings.mobileCompactScale })}
                    className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold border transition-all ${
                      settings.mobileCompactScale
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {settings.mobileCompactScale
                      ? bn
                        ? 'কমপ্যাক্ট চালু'
                        : 'Compact ON'
                      : bn
                      ? 'স্ট্যান্ডার্ড'
                      : 'Standard'}
                  </button>
                </div>
              </div>

              {/* Compact 4-Column Wallpaper Selector + Opacity */}
              <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/65 dark:bg-slate-950/50 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    {bn ? 'টেবিল ওয়ালপেপার' : 'Table Wallpaper'}
                  </span>
                  <span className="text-[10.5px] font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
                    {settings.wallpaperOpacity}%
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {WALLPAPER_OPTIONS.map((wp) => {
                    const active = settings.wallpaper === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => update({ wallpaper: wp.id })}
                        className={`relative rounded-lg overflow-hidden border-2 text-left transition-all ${
                          active
                            ? 'border-blue-600 ring-1 ring-blue-500/40'
                            : 'border-slate-200 dark:border-slate-700 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img src={wp.src} alt={wp.shortLabel} className="w-full h-10 object-cover" />
                        {active && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                        <div className="px-1 py-0.5 text-[9px] font-bold text-slate-800 dark:text-slate-200 truncate bg-white/95 dark:bg-slate-900 text-center">
                          {bn ? wp.bnLabel : wp.shortLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[9.5px] font-bold text-slate-400 w-7">15%</span>
                  <input
                    type="range"
                    min={15}
                    max={70}
                    value={settings.wallpaperOpacity}
                    onChange={(e) => update({ wallpaperOpacity: Number(e.target.value) })}
                    className="flex-1 accent-blue-600 h-1.5"
                    aria-label="Wallpaper opacity"
                  />
                  <span className="text-[9.5px] font-bold text-slate-400 w-7 text-right">70%</span>
                </div>
              </div>
            </>
          )}

          {activeTab === 'sound' && (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/65 dark:bg-slate-950/50 p-2.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-900 dark:text-white">
                    <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                    {bn ? 'মাস্টার সাউন্ড' : 'Master Audio'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onTestSound}
                      className="h-6 px-2.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10.5px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      {bn ? 'টেস্ট' : 'Test'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSound({ masterEnabled: !settings.sound.masterEnabled })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold ${
                        settings.sound.masterEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {settings.sound.masterEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 w-16 tabular-nums">
                    Vol {settings.sound.volume}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.sound.volume}
                    onChange={(e) => updateSound({ volume: Number(e.target.value) })}
                    className="flex-1 accent-emerald-600 h-1.5"
                    aria-label="Master volume"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['tileClack', 'Tile Tap'],
                    ['pointChime', 'Point Entry'],
                    ['mitFanfare', 'MIT Fanfare'],
                    ['victoryFanfare', 'Win Celebration'],
                  ] as const
                ).map(([key, label]) => {
                  const enabled = settings.sound[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateSound({ [key]: !enabled })}
                      className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-between transition-colors ${
                        enabled
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => update({ vibration: !settings.vibration })}
                className={`w-full h-8 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-between transition-colors ${
                  settings.vibration
                    ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Vibrate className="w-3.5 h-3.5" />
                  {bn ? 'হ্যাপটিক ভাইব্রেশন' : 'Haptic Vibration'}
                </span>
                <span className="text-[10px] font-black uppercase">
                  {settings.vibration ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/65 dark:bg-slate-950/50 divide-y divide-slate-200/70 dark:divide-slate-800/80 overflow-hidden">
              {/* Hold Threshold */}
              <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {bn ? 'HOLD থ্রেশহোল্ড' : 'Hold Threshold'}
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-800 gap-0.5">
                  {([5, 7, 10] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => update({ holdThreshold: val })}
                      className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold ${
                        settings.holdThreshold === val
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      ≤{val}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grand Finale Target */}
              <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 shrink-0">
                  {bn ? 'ফিনালে টার্গেট' : 'Finale Target'}
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-800 gap-0.5">
                  {[50, 100, 125, 150, 200].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => update({ grandFinalTargetPoint: v })}
                      className={`h-6 px-1.5 sm:px-2 rounded-md text-[10px] font-extrabold tabular-nums ${
                        settings.grandFinalTargetPoint === v
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {/* Starter Rotation */}
              <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {bn ? 'স্টার্টার রোটেশন' : 'Starter Rotation'}
                </span>
                <button
                  type="button"
                  onClick={() => update({ clockwiseStarterRotation: !settings.clockwiseStarterRotation })}
                  className={`h-6 px-2.5 rounded-md text-[10.5px] font-extrabold border ${
                    settings.clockwiseStarterRotation
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {settings.clockwiseStarterRotation ? 'Clockwise Auto' : 'Manual Start'}
                </button>
              </div>

              {/* Spectator Mode */}
              <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {bn ? 'দর্শক লিংক মোড' : 'Spectator Link'}
                </span>
                <button
                  type="button"
                  onClick={() => update({ spectatorApprovalRequired: !settings.spectatorApprovalRequired })}
                  className="h-6 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] font-bold text-slate-800 dark:text-slate-200"
                >
                  {settings.spectatorApprovalRequired ? 'Approval' : 'Open Public'}
                </button>
              </div>

              {/* Admin UPI ID */}
              <div className="px-2.5 py-2 space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Admin UPI ID (Tournament QR)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.adminUpiId}
                  onChange={(e) => update({ adminUpiId: e.target.value })}
                  className="w-full h-7 px-2.5 text-[11px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white flex items-center justify-between gap-2 shadow-xs"
              >
                <div className="text-left">
                  <div className="text-[11.5px] font-extrabold">
                    {bn ? 'JSON ব্যাকআপ ডাউনলোড' : 'Download Backup JSON'}
                  </div>
                  <div className="text-[9.5px] opacity-85">
                    {bn ? 'সব ম্যাচ ও টুর্নামেন্ট সেভ করুন' : 'Export matches, tournaments & settings'}
                  </div>
                </div>
                <Download className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-900 dark:text-white flex items-center justify-between gap-2"
              >
                <div className="text-left">
                  <div className="text-[11.5px] font-extrabold">
                    {bn ? 'ব্যাকআপ রিস্টোর করুন' : 'Restore From JSON'}
                  </div>
                  <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                    {bn ? 'আগের ব্যাকআপ ফাইল লোড করুন' : 'Import a saved workspace JSON file'}
                  </div>
                </div>
                <Upload className="w-4 h-4 text-blue-600 shrink-0" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => void handleUploadBackup(e)}
              />

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="w-full px-3 py-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 hover:bg-rose-100/70 text-rose-700 dark:text-rose-400 flex items-center justify-between gap-2"
              >
                <div className="text-left">
                  <div className="text-[11.5px] font-extrabold">
                    {bn ? 'ওয়ার্কস্পেস রিসেট' : 'Factory Reset'}
                  </div>
                  <div className="text-[9.5px] opacity-80">
                    {bn ? 'সব লোকাল ডেটা মুছে নতুন শুরু' : 'Clear local matches & reset brackets'}
                  </div>
                </div>
                <RotateCcw className="w-4 h-4 shrink-0" />
              </button>

              {restoreMsg && (
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 px-1">
                  {restoreMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmResetOpen}
        danger
        title={bn ? 'সব ডেটা রিসেট করবেন?' : 'Reset All Workspace Data?'}
        message={
          bn
            ? 'এটি বর্তমান ওয়ার্কস্পেসের সব ম্যাচ ও টুর্নামেন্ট মুছে নতুন করে শুরু করবে।'
            : 'This clears local matches and resets all tournaments to clean starting brackets.'
        }
        confirmLabel={bn ? 'হ্যাঁ, রিসেট করুন' : 'Reset Workspace'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onFactoryReset();
          onClose();
        }}
      />
    </div>
  );
};
