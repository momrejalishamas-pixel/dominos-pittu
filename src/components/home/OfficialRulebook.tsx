import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { Language } from '../../types/domino';

interface OfficialRulebookProps {
  language: Language;
  holdThreshold: 5 | 7 | 10;
  expanded?: boolean;
  onToggle?: () => void;
}

const RANKING_CHART = [
  { pts: '0', rate: '10.00' },
  { pts: '1', rate: '9.00' },
  { pts: '2', rate: '8.00' },
  { pts: '3', rate: '7.00' },
  { pts: '4', rate: '6.00' },
  { pts: '5', rate: '5.00' },
  { pts: '6', rate: '4.00' },
  { pts: '7', rate: '3.00' },
  { pts: '8', rate: '2.00' },
  { pts: '9', rate: '1.00' },
  { pts: '10', rate: '0.99' },
  { pts: '11–30', rate: '0.90' },
  { pts: '31–50', rate: '0.80' },
  { pts: '51–60', rate: '0.70' },
  { pts: '61–70', rate: '0.60' },
  { pts: '71–80', rate: '0.50' },
  { pts: '81–90', rate: '0.40' },
  { pts: '91–100', rate: '0.30' },
  { pts: '101–120', rate: '-0.25' },
  { pts: '121–150', rate: '-0.50' },
];

const CARD_PASTELS = [
  'glass-pastel-sky border-sky-200/80 dark:border-sky-800/70',
  'glass-pastel-emerald border-emerald-200/80 dark:border-emerald-800/70',
  'glass-pastel-amber border-amber-200/80 dark:border-amber-800/70',
  'glass-pastel-purple border-purple-200/80 dark:border-purple-800/70',
  'glass-pastel-rose border-rose-200/80 dark:border-rose-800/70',
];

export const OfficialRulebook: React.FC<OfficialRulebookProps> = ({
  language,
  holdThreshold,
  expanded: controlledExpanded,
  onToggle,
}) => {
  const bn = language === 'bn';
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
  const toggleExpanded = onToggle || (() => setInternalExpanded((v) => !v));

  const rules = [
    {
      code: '4.1',
      title: bn ? 'খেলোয়াড় ও ২৮টি ডোমিনো গুটি' : 'Players & 28 Domino Tiles',
      highlight: bn ? 'Standard Double-Six Set · ৭টি করে গুটি' : 'Standard Double-Six Set · 7 Tiles Each',
      body: bn
        ? 'প্রতিটি টেবিলে মোট ৪ জন খেলোয়াড় থাকবে। 0-0 থেকে 6-6 পর্যন্ত মোট ২৮টি গুটি ব্যবহৃত হবে। প্রত্যেক খেলোয়াড় ৭টি করে গুটি পাবেন।'
        : 'Every table seats 4 players using the standard 28-tile Double-Six set (0-0 to 6-6). Each player receives 7 tiles per round.',
    },
    {
      code: '4.2',
      title: bn ? 'খেলার মূল উদ্দেশ্য (Lowest Score Wins)' : 'Game Objective (Lowest Score Wins)',
      highlight: bn ? 'Penalty Point-Based Game' : 'Penalty Point-Based Game',
      body: bn
        ? 'নিজের Penalty Point যতটা সম্ভব কম রাখা। ১ম ও ২য় স্থানধারী Winner এবং ৩য় ও ৪র্থ স্থানধারী Loser হিসেবে গণ্য হবেন।'
        : 'Keep your penalty points as low as possible. 1st & 2nd places are Winners; 3rd & 4th places are Losers.',
    },
    {
      code: '4.3',
      title: bn ? '[0-0] ওপেনিং ও Start কাউন্টার' : '[0-0] Opening & Start Counter',
      highlight: bn ? '0-0 গুটি যার হাতে তিনি শুরু করবেন' : '0-0 Holder Starts First Round',
      body: bn
        ? 'যে খেলোয়াড়ের হাতে 0-0 গুটি থাকবে তিনি প্রথম রাউন্ড শুরু করবেন। প্রতিটি রাউন্ডে যিনি চাল শুরু করবেন তাঁর Start Counter +1 হবে।'
        : 'Whoever holds 0-0 opens Round 1. Pressing Start for the round opener increments their official Start Counter.',
    },
    {
      code: '4.5',
      title: bn ? 'Direct Bajimat — MIT (0 Points)' : 'Direct Bajimat — MIT (0 Points)',
      highlight: bn ? 'সব গুটি শেষ করলে 0 পয়েন্ট' : 'Finish All 7 Tiles = 0 Points',
      body: bn
        ? 'যে খেলোয়াড় সবার আগে হাতের ৭টি গুটি শেষ করবেন তিনি MIT (0 Point) পাবেন। বাকি তিনজনের হাতের গুটির যোগফল তাঁদের Penalty হিসেবে যোগ হবে।'
        : 'The first player to clear all 7 tiles scores 0 (MIT) and increments their MIT count. The other 3 players add their remaining pip totals.',
    },
    {
      code: '4.6',
      title: bn
        ? `Hold Bajimat বনাম Void Round (Threshold: ≤ ${holdThreshold})`
        : `Hold Bajimat vs Void Round (Threshold: ≤ ${holdThreshold})`,
      highlight: bn ? 'শুধুমাত্র Blocker Player-এর হাতের পয়েন্ট বিবেচ্য' : 'Evaluates ONLY Blocker Player’s Hand',
      body: bn
        ? `খেলা আটকে গেলে যে খেলোয়াড়ের চালে আটকেছে (Blocker Player) শুধু তাঁর হাতের পয়েন্ট গণনা হবে—সবার মধ্যে কম পয়েন্ট নয়। Blocker-এর হাতে ≤ ${holdThreshold} থাকলে HOLD BAJIMAT (Blocker নিজের পয়েন্ট পাবে ও অন্যরা নিজের হাতের পয়েন্ট)। ≥ ${holdThreshold + 1} থাকলে সম্পূর্ণ রাউন্ড VOID হবে (কারও পয়েন্ট যোগ হবে না)।`
        : `When the game blocks, ONLY the Blocker Player’s hand is checked—never the lowest hand at the table. If Blocker holds ≤ ${holdThreshold} pips: HOLD BAJIMAT (Blocker takes their pips + Hold Count +1; others take their hand pips). If Blocker holds ≥ ${holdThreshold + 1} pips: VOID ROUND (0 points added to all).`,
    },
    {
      code: '4.8',
      title: bn ? 'Four-Doubles বাতিল নিয়ম' : 'Four-Doubles Void Rule',
      highlight: bn ? '৪টি বা বেশি Double Tile পড়লে Round Void' : '4+ Double Tiles = Round Void',
      body: bn
        ? 'কোনো খেলোয়াড়ের হাতে ৪টি বা তার বেশি Double Tile (0-0, 1-1, 2-2, 3-3, 4-4, 5-5, 6-6) পড়লে সেই রাউন্ড বাতিল হবে ও নতুন করে গুটি বণ্টন হবে।'
        : 'If any player is dealt 4 or more double tiles (0-0 through 6-6), the round is immediately Void and tiles are reshuffled.',
    },
    {
      code: '4.9',
      title: bn ? 'Target Point ও Grand Finale নিয়ম' : 'Target Point & Grand Finale Visibility',
      highlight: bn ? 'সাধারণ ম্যাচে Default 100 (Option Hidden)' : 'Standard Default 100 (Hidden Outside Grand Finale)',
      body: bn
        ? 'সাধারণ ম্যাচে Target Point 100 ফিক্সড থাকবে এবং Selector Hide থাকবে। শুধুমাত্র Grand Finale শুরু হলে Admin 50 / 100 / 125 / 150 / 200 বা Custom Target নির্বাচন করতে পারবেন।'
        : 'Standard matches lock Target Point to 100 with the selector hidden. Only during a Grand Finale can Admin select 50, 100, 125, 150, 200, or Custom target.',
    },
    {
      code: '4.11',
      title: bn ? 'Tie-Breaker ও Joint 3rd নিয়ম (1v1v1v1)' : 'Tie-Breaker & Joint 3rd Rule (1v1v1v1)',
      highlight: bn ? '১ম বা ২য় স্থানে Tie হলে Tie-Breaker' : 'Top-2 Tie Triggers Tie-Breaker; 3rd Tie Ends Match',
      body: bn
        ? 'Target পূরণের পর ১ম বা ২য় স্থানে Tie থাকলে পরবর্তী রাউন্ডে পয়েন্ট যোগ হতে থাকবে যতক্ষণ না ১ম ও ২য় স্থান আলাদা হয়। ১ম ও ২য় আলাদা হলে ৩য়-৪র্থ সমান থাকলেও (Joint 3rd) ম্যাচ শেষ হবে।'
        : 'If 1st or 2nd place is tied after reaching Target, Tie-Breaker rounds continue accumulating points until 1st and 2nd are distinct. If 1st and 2nd are clear while 3rd & 4th tie, Joint 3rd ends the match.',
    },
    {
      code: '7.0',
      title: bn ? '২×২ টিম ম্যাচ ও টাই-ব্রেকার নিয়ম' : '2×2 Team Match & Tie-Breaker Rules',
      highlight: bn ? 'Team A (P1+P3) vs Team B (P2+P4)' : 'Team A (P1+P3) vs Team B (P2+P4)',
      body: bn
        ? 'প্রত্যেক Player-এর Individual Target 100। একটি দলের দুজন Player 100+ হলে (এবং অন্য দলের দুজন না হলে) সেই দল সরাসরি হারবে। উভয় দলের দুজন 100+ হলে কম Team Total-এর দল জিতবে। Team Total সমান থাকলে Tie-Breaker চলবে।'
        : 'Each player has an individual 100-pt limit. If both players on only one team hit 100+, that team loses immediately. Otherwise, once Target is reached, the lower combined Team Total wins; equal Team Totals trigger Tie-Breaker rounds.',
    },
  ];

  return (
    <section className="rounded-2xl glass-pastel-amber border border-amber-200/80 dark:border-amber-800/70 shadow-sm overflow-hidden">
      {/* Clickable Collapsible Header — Clicking reveals ALL rules & Ranking Chart INSIDE */}
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={expanded}
        className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-2.5 text-left hover:bg-white/30 dark:hover:bg-slate-800/30 transition-colors"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-500/20 text-orange-700 dark:text-orange-300 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
              {bn ? 'অফিসিয়াল DOMINOS PITTU গেম রুলবুক' : 'Official DOMINOS PITTU Game Rulebook'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
              {expanded
                ? bn
                  ? 'সব নিয়ম ও র‍্যাঙ্কিং চার্ট লুকাতে এখানে ক্লিক করুন'
                  : 'Tap to collapse official rules & ranking point chart'
                : bn
                ? 'সব নিয়মাবলি ও র‍্যাঙ্কিং চার্ট ভেতরে দেখতে এখানে ক্লিক করুন'
                : 'Click here to open all official rules & ranking point chart inside'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4" />
            {bn ? 'সব নিয়মাবলি (৯টি)' : 'All 9 Rules + Chart'}
          </span>
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/75 dark:bg-slate-900/60 border border-amber-200/80 dark:border-amber-800 flex items-center justify-center text-slate-700 dark:text-slate-200">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {/* Expandable Inner Rulebook Content */}
      {expanded && (
        <div className="px-3 sm:px-5 pb-5 pt-3 border-t border-amber-200/70 dark:border-amber-800/60 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {rules.map((r, idx) => (
              <article
                key={r.code}
                className={`rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between gap-2 ${
                  CARD_PASTELS[idx % CARD_PASTELS.length]
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-mono text-blue-700 dark:text-blue-300 font-bold">
                    <span>RULE {r.code}</span>
                    <span className="text-amber-800 dark:text-amber-300 font-sans text-[11px] font-bold">
                      {r.highlight}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-extrabold text-slate-900 dark:text-slate-100">{r.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{r.body}</p>
                </div>
              </article>
            ))}
          </div>

          {/* Official Ranking Point Chart (Rule 4.13 & 4.14) */}
          <div className="rounded-xl glass-pastel-emerald border border-emerald-200/80 dark:border-emerald-800/70 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {bn ? 'অফিসিয়াল র‍্যাঙ্কিং পয়েন্ট চার্ট (০–১৫০ পয়েন্ট)' : 'Official Ranking Point Chart & Minus System (0–150 pts)'}
                </h3>
              </div>
              <span className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300">
                {bn ? '১–৯ পয়েন্টে প্রতি ১ পয়েন্টে ১ করে কমে · ১০০+ এ Minus Rate' : '1–9 drops by 1.00 per point · 101+ applies Minus Rate'}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-1.5 sm:gap-2">
              {RANKING_CHART.map((item) => {
                const isMinus = item.rate.startsWith('-');
                return (
                  <div
                    key={item.pts}
                    className={`rounded-lg border p-1.5 sm:p-2 text-center ${
                      isMinus
                        ? 'border-rose-300/90 dark:border-rose-900/70 bg-rose-100/75 dark:bg-rose-950/45'
                        : 'border-emerald-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/75'
                    }`}
                  >
                    <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400 tabular-score">
                      {item.pts} pts
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-extrabold tabular-score mt-0.5 ${
                        isMinus ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {item.rate}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {bn ? '০ পয়েন্ট = ১০.০০ র‍্যাঙ্কিং পয়েন্ট' : '0 Penalty = 10.00 Ranking Rate'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                {bn ? '১০১–১২০ = -০.২৫ · ১২১–১৫০ = -০.৫০' : '101–120 = -0.25 · 121–150 = -0.50'}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
