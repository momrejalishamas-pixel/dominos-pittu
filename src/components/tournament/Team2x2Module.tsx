import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Unlock,
} from 'lucide-react';
import {
  generateTeamKnockoutFixtures,
  validateRegistrationNoDuplicates,
} from '../../engine/tournamentEngine';
import {
  Language,
  MatchRecord,
  MatchStatus,
  TournamentFixture,
  TournamentRecord,
  TournamentSlot,
} from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';
import { ConfirmModal } from '../common/ConfirmModal';

interface Team2x2ModuleProps {
  language: Language;
  isAdmin: boolean;
  adminUpiId?: string;
  tournament16: TournamentRecord;
  tournament8: TournamentRecord;
  matches: MatchRecord[];
  onUpdateTournament: (trn: TournamentRecord) => void;
  onLaunchFixtureInScoreboard: (trn: TournamentRecord, fixture: TournamentFixture) => void;
  onWriteAudit: (action: string, targetPath: string, summary: string) => void;
}

type ModeChoice = 'ko16' | 'ko8';
type KnockoutTab =
  | 'overview'
  | 'registration'
  | 'roster'
  | 'fixture'
  | 'schedule'
  | 'live'
  | 'bracket'
  | 'results'
  | 'history'
  | 'admin';

export const Team2x2Module: React.FC<Team2x2ModuleProps> = ({
  language,
  isAdmin,
  tournament16,
  tournament8,
  matches,
  onUpdateTournament,
  onLaunchFixtureInScoreboard,
  onWriteAudit,
}) => {
  const bn = language === 'bn';
  const [mode, setMode] = useState<ModeChoice>('ko16');
  const [activeTab, setActiveTab] = useState<KnockoutTab>('registration');

  // Active isolated tournament (16 Teams or 8 Teams)
  const trn = mode === 'ko16' ? tournament16 : tournament8;
  const maxTeams = mode === 'ko16' ? 16 : 8;

  // Registration Form State
  const [selectedSlot, setSelectedSlot] = useState<number>(1);
  const currentSlot = trn.slots.find((s) => s.slotNumber === selectedSlot) || trn.slots[0];

  const [teamName, setTeamName] = useState(currentSlot.teamName);
  const [p1Name, setP1Name] = useState(currentSlot.player1Name);
  const [p2Name, setP2Name] = useState(currentSlot.player2Name || '');
  const [captain, setCaptain] = useState(currentSlot.captain || '');
  const [formError, setFormError] = useState<string | null>(null);

  // Roster search & filter
  const [rosterSearch, setRosterSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending'>('all');

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    danger?: boolean;
    action: () => void;
  } | null>(null);

  const syncFormToSlot = (slotNum: number, sourceTrn: TournamentRecord = trn) => {
    const s = sourceTrn.slots.find((x) => x.slotNumber === slotNum);
    if (!s) return;
    setSelectedSlot(slotNum);
    setTeamName(s.teamName);
    setP1Name(s.player1Name);
    setP2Name(s.player2Name || '');
    setCaptain(s.captain || '');
    setFormError(null);
  };

  const handleModeSwitch = (nextMode: ModeChoice) => {
    setMode(nextMode);
    const nextTrn = nextMode === 'ko16' ? tournament16 : tournament8;
    syncFormToSlot(1, nextTrn);
  };

  const registeredCount = trn.slots.filter((s) => s.player1Name.trim() && (s.player2Name || '').trim()).length;

  const handleSaveSlotRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    if (trn.rosterLocked && !isAdmin) {
      setFormError(bn ? 'রোস্টার লক করা আছে। শুধুমাত্র অ্যাডমিন পরিবর্তন করতে পারবেন।' : 'Roster is locked. Only Admin can modify locked entries.');
      return;
    }
    if (!trn.registrationOpen && !isAdmin) {
      setFormError(bn ? 'রেজিস্ট্রেশন বর্তমানে বন্ধ আছে।' : 'Registration is currently closed by Admin.');
      return;
    }
    if (!teamName.trim() || !p1Name.trim() || !p2Name.trim()) {
      setFormError(bn ? 'টিমের নাম, Player 1 এবং Player 2 আবশ্যিক।' : 'Team Name, Player 1, and Player 2 are required.');
      return;
    }

    const dupErr = validateRegistrationNoDuplicates(
      trn.slots,
      selectedSlot,
      teamName,
      p1Name,
      p2Name
    );
    if (dupErr) {
      setFormError(dupErr);
      return;
    }

    const updatedSlots = trn.slots.map((s) =>
      s.slotNumber === selectedSlot
        ? {
            ...s,
            teamName: teamName.trim(),
            player1Name: p1Name.trim(),
            player2Name: p2Name.trim(),
            captain: captain.trim() || p1Name.trim(),
            registrationStatus: 'approved' as const,
          }
        : s
    );

    const updatedFixtures = trn.fixtures.map((f) => {
      if (f.roundNumber !== 1) return f;
      const [sA, sB] = f.slotNumbers;
      const tA = updatedSlots.find((x) => x.slotNumber === sA)?.teamName || f.teamAName;
      const tB = updatedSlots.find((x) => x.slotNumber === sB)?.teamName || f.teamBName;
      return {
        ...f,
        teamAName: tA,
        teamBName: tB,
        participantNames: [tA || '', tB || ''],
      };
    });

    onUpdateTournament({
      ...trn,
      slots: updatedSlots,
      fixtures: updatedFixtures,
      updatedAtIso: new Date().toISOString(),
    });
    setFormError(null);
    onWriteAudit(
      'TEAM_REGISTRATION_SAVED',
      `tournaments/${trn.tournamentId}`,
      `Saved Slot ${selectedSlot}: ${teamName.trim()} (${p1Name.trim()} & ${p2Name.trim()})`
    );
  };

  const handleDeleteSlot = (slotNum: number) => {
    setConfirmState({
      title: `Clear Team Slot ${String(slotNum).padStart(2, '0')}?`,
      message: 'This removes the team players and resets this slot.',
      danger: true,
      action: () => {
        const padded = String(slotNum).padStart(2, '0');
        const updatedSlots: TournamentSlot[] = trn.slots.map((s) =>
          s.slotNumber === slotNum
            ? {
                ...s,
                teamName: `Team ${padded}`,
                player1Name: '',
                player2Name: '',
                captain: '',
                registrationStatus: 'pending',
              }
            : s
        );
        onUpdateTournament({ ...trn, slots: updatedSlots, updatedAtIso: new Date().toISOString() });
        if (selectedSlot === slotNum) {
          setTeamName(`Team ${padded}`);
          setP1Name('');
          setP2Name('');
          setCaptain('');
        }
        setConfirmState(null);
      },
    });
  };

  const handleToggleRosterLock = () => {
    setConfirmState({
      title: trn.rosterLocked ? 'Unlock Tournament Roster?' : 'Finalize & Lock Roster?',
      message: trn.rosterLocked
        ? 'Unlocking allows editing registered teams again.'
        : 'Locking prevents non-admin modifications to the approved team list.',
      action: () => {
        onUpdateTournament({
          ...trn,
          rosterLocked: !trn.rosterLocked,
          status: !trn.rosterLocked ? 'locked' : 'registration',
          updatedAtIso: new Date().toISOString(),
        });
        onWriteAudit(
          trn.rosterLocked ? 'ROSTER_UNLOCKED' : 'ROSTER_LOCKED',
          `tournaments/${trn.tournamentId}`,
          `Roster lock toggled to ${!trn.rosterLocked}`
        );
        setConfirmState(null);
      },
    });
  };

  const handleFixtureScheduleEdit = (
    fixtureId: string,
    patch: Partial<Pick<TournamentFixture, 'matchDate' | 'matchTime' | 'status' | 'matchOrder'>>
  ) => {
    const updatedFixtures = trn.fixtures.map((f) =>
      f.fixtureId === fixtureId ? { ...f, ...patch } : f
    );
    onUpdateTournament({ ...trn, fixtures: updatedFixtures, updatedAtIso: new Date().toISOString() });
  };

  const filteredRoster = useMemo(() => {
    return trn.slots.filter((s) => {
      const q = rosterSearch.trim().toLowerCase();
      const matchText =
        !q ||
        s.teamName.toLowerCase().includes(q) ||
        s.player1Name.toLowerCase().includes(q) ||
        (s.player2Name || '').toLowerCase().includes(q);
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'approved' && s.registrationStatus === 'approved') ||
        (statusFilter === 'pending' && s.registrationStatus === 'pending');
      return matchText && matchStatus;
    });
  }, [trn.slots, rosterSearch, statusFilter]);

  const liveLinkedMatches = matches.filter(
    (m) => m.tournamentId === trn.tournamentId && m.currentStatus === 'live'
  );

  const tabs: { id: KnockoutTab; short: string; label: string }[] = [
    { id: 'overview', short: 'Overview', label: '1. Overview' },
    { id: 'registration', short: `Reg ${registeredCount}/${maxTeams}`, label: `2. Register (${registeredCount}/${maxTeams})` },
    { id: 'roster', short: 'Roster', label: '3. Roster' },
    { id: 'fixture', short: `Fix (${trn.fixtures.length})`, label: `4. Fixtures (${trn.fixtures.length})` },
    { id: 'schedule', short: 'Schedule', label: '5. Schedule' },
    { id: 'live', short: `Live (${liveLinkedMatches.length})`, label: `6. Live (${liveLinkedMatches.length})` },
    { id: 'bracket', short: 'Bracket', label: '7. Bracket' },
    { id: 'results', short: 'Results', label: '8. Results' },
    { id: 'history', short: 'History', label: '9. History' },
    { id: 'admin', short: 'Admin', label: '10. Admin' },
  ];

  const roundsGrouped = useMemo(() => {
    const groups = new Map<number, { roundName: string; items: TournamentFixture[] }>();
    for (const f of trn.fixtures) {
      if (!groups.has(f.roundNumber)) {
        groups.set(f.roundNumber, { roundName: f.roundName, items: [] });
      }
      groups.get(f.roundNumber)!.items.push(f);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [trn.fixtures]);

  return (
    <div className="space-y-2 sm:space-y-3 w-full min-w-0">
      {/* Compact Header + Mode Toggle + 10-Tab Strip */}
      <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 shadow-sm p-2 sm:p-3 space-y-1.5 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
              {bn ? '২×২ টুর্নামেন্ট' : '2×2 Tournament'}
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Team A (P1+P3) vs Team B (P2+P4) · {trn.grandFinalTarget} pts · No Bye
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-lg border border-sky-200/70 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => handleModeSwitch('ko16')}
              className={`h-6 sm:h-7 px-2 rounded-md text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
                mode === 'ko16'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              16 Teams (15M)
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('ko8')}
              className={`h-6 sm:h-7 px-2 rounded-md text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
                mode === 'ko8'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              8 Teams (7M)
            </button>
          </div>
        </div>

        {/* Ultra-compact 5x2 grid on mobile, inline flex-wrap on desktop */}
        <div className="grid grid-cols-5 sm:flex sm:flex-wrap gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-6 sm:h-7 px-1 sm:px-2.5 rounded-md text-[9.5px] sm:text-[11px] font-bold transition-colors truncate whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <span className="sm:hidden">{tab.short}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 space-y-2.5 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {trn.tournamentName}
              </h2>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-400">
                {trn.totalTeams} Teams · {trn.totalPlayers} Players · {trn.fixtures.length} Matches
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md glass-pastel-sky border border-sky-200 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 uppercase shrink-0">
              {trn.status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg glass-pastel-sky border border-sky-200/80 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-600 dark:text-slate-400">Registered Teams</div>
              <div className="text-base sm:text-lg font-bold tabular-score text-slate-900 dark:text-white">
                {registeredCount} / {maxTeams}
              </div>
            </div>
            <div className="rounded-lg glass-pastel-emerald border border-emerald-200/80 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-600 dark:text-slate-400">Registered Players</div>
              <div className="text-base sm:text-lg font-bold tabular-score text-emerald-700 dark:text-emerald-400">
                {registeredCount * 2} / {maxTeams * 2}
              </div>
            </div>
            <div className="rounded-lg glass-pastel-purple border border-purple-200/80 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-600 dark:text-slate-400">Completed Matches</div>
              <div className="text-base sm:text-lg font-bold tabular-score text-purple-700 dark:text-purple-300">
                {trn.fixtures.filter((f) => f.status === 'completed').length} / {trn.fixtures.length}
              </div>
            </div>
            <div className="rounded-lg glass-pastel-amber border border-amber-200/80 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-600 dark:text-slate-400">Grand Final Target</div>
              <div className="text-base sm:text-lg font-bold tabular-score text-amber-700 dark:text-amber-400">
                {trn.grandFinalTarget} pts
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: COMPACT TEAM REGISTRATION (NO PAYMENT) */}
      {activeTab === 'registration' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-start w-full min-w-0">
          {/* Compact Left Form */}
          <form
            onSubmit={handleSaveSlotRegistration}
            className="lg:col-span-5 min-w-0 w-full rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 shadow-sm p-2.5 sm:p-3.5 space-y-2 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {bn ? `টিম ${String(selectedSlot).padStart(2, '0')} এন্ট্রি` : `Team ${String(selectedSlot).padStart(2, '0')} Setup`}
                </h2>
                <span className="text-[10px] font-mono font-bold text-blue-700 dark:text-blue-400 tabular-score">
                  ({registeredCount}/{maxTeams})
                </span>
              </div>
              {Boolean(currentSlot.player1Name && currentSlot.player2Name) && (
                <button
                  type="button"
                  onClick={() => handleDeleteSlot(selectedSlot)}
                  className="h-6 px-2 rounded-md border border-red-200 dark:border-red-900/70 text-[10px] font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            {/* Compact 8-column Slot Selector Grid */}
            <div className="grid grid-cols-8 gap-1">
              {trn.slots.map((s) => {
                const isSel = s.slotNumber === selectedSlot;
                const isFilled = Boolean(s.player1Name && s.player2Name);
                return (
                  <button
                    key={s.slotNumber}
                    type="button"
                    onClick={() => syncFormToSlot(s.slotNumber)}
                    className={`h-6 sm:h-7 rounded-md text-[10px] sm:text-[11px] font-mono font-bold border transition-colors ${
                      isSel
                        ? 'bg-blue-600 text-white border-blue-600'
                        : isFilled
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {String(s.slotNumber).padStart(2, '0')}
                  </button>
                );
              })}
            </div>

            {formError && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/50 dark:border-red-900 px-2.5 py-1.5 text-[10.5px] font-semibold text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Team Name
                </label>
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-[11px] font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Captain (Opt)
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={captain}
                  onChange={(e) => setCaptain(e.target.value)}
                  className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-[11px] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Player 1
                </label>
                <input
                  type="text"
                  placeholder="Player 1 name"
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-[11px] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Player 2
                </label>
                <input
                  type="text"
                  placeholder="Player 2 name"
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-[11px] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-7 sm:h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors"
            >
              {bn ? `টিম ${String(selectedSlot).padStart(2, '0')} সেভ করুন` : `Save Team ${String(selectedSlot).padStart(2, '0')}`}
            </button>
          </form>

          {/* Compact Right Registered Team List (2-column even on mobile) */}
          <div className="lg:col-span-7 min-w-0 w-full rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 shadow-sm p-2.5 sm:p-3.5 space-y-2 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Team List (T01 – T{String(maxTeams).padStart(2, '0')})
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" /> Dup Check
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {trn.slots.map((slot) => {
                const isFilled = Boolean(slot.player1Name && slot.player2Name);
                return (
                  <div
                    key={slot.slotNumber}
                    onClick={() => syncFormToSlot(slot.slotNumber)}
                    className={`cursor-pointer rounded-lg border p-1.5 sm:p-2 flex items-center justify-between gap-1.5 transition-colors min-w-0 ${
                      slot.slotNumber === selectedSlot
                        ? 'border-blue-500 glass-pastel-sky'
                        : isFilled
                        ? 'border-emerald-300 dark:border-emerald-800 glass-pastel-emerald'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="px-1 py-0.2 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[9px] font-mono font-bold shrink-0">
                          {String(slot.slotNumber).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                          {slot.teamName}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                        {isFilled ? `${slot.player1Name} & ${slot.player2Name}` : 'Tap to add players'}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          syncFormToSlot(slot.slotNumber);
                        }}
                        className="p-1 rounded text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-950"
                        title="Edit team"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {isFilled && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSlot(slot.slotNumber);
                          }}
                          className="p-1 rounded text-red-600 hover:bg-red-100 dark:hover:bg-red-950"
                          title="Clear slot"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TEAM ROSTER */}
      {activeTab === 'roster' && (
        <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 space-y-2.5 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Search team or player..."
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  className="w-full h-7 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-[11px] text-slate-900 dark:text-white"
                />
              </div>
              <CompactSelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val as typeof statusFilter)}
                modalTitle="Roster Filter"
                ariaLabel="Roster status filter"
                className="h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'pending', label: 'Pending' },
                ]}
              />
            </div>

            <button
              type="button"
              onClick={handleToggleRosterLock}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-bold shrink-0 ${
                trn.rosterLocked
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
              }`}
            >
              {trn.rosterLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {trn.rosterLocked ? 'Unlock' : 'Lock Roster'}
            </button>
          </div>

          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-1.5 px-2">#</th>
                  <th className="py-1.5 px-2">Team</th>
                  <th className="py-1.5 px-2">Player 1</th>
                  <th className="py-1.5 px-2">Player 2</th>
                  <th className="py-1.5 px-2">Captain</th>
                  <th className="py-1.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRoster.map((s) => (
                  <tr key={s.slotNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 px-2 font-mono font-bold">{String(s.slotNumber).padStart(2, '0')}</td>
                    <td className="py-1.5 px-2 font-bold text-slate-900 dark:text-white">{s.teamName}</td>
                    <td className="py-1.5 px-2">{s.player1Name || '—'}</td>
                    <td className="py-1.5 px-2">{s.player2Name || '—'}</td>
                    <td className="py-1.5 px-2">{s.captain || '—'}</td>
                    <td className="py-1.5 px-2 uppercase font-mono text-[10px]">{s.registrationStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: KNOCKOUT FIXTURE */}
      {activeTab === 'fixture' && (
        <div className="space-y-2.5">
          {roundsGrouped.map(([roundNum, group]) => (
            <section
              key={roundNum}
              className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 space-y-2 min-w-0 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  R{roundNum} — {group.roundName}
                </h3>
                <span className="text-[10.5px] font-mono font-bold text-blue-600 dark:text-blue-400">
                  {group.items.length} Matches
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {group.items.map((fix) => {
                  const canLaunch = fix.slotNumbers.length === 2 && fix.status !== 'completed';
                  return (
                    <div
                      key={fix.fixtureId}
                      className="rounded-lg glass-pastel-sky border border-sky-200/80 dark:border-slate-800 p-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          M{String(fix.matchNumber).padStart(2, '0')} · {fix.status.toUpperCase()}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {fix.teamAName} <span className="text-slate-400 font-normal">vs</span> {fix.teamBName}
                        </div>
                        {fix.winnerLabel && (
                          <div className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                            Winner: {fix.winnerLabel} ({fix.scoreSummary})
                          </div>
                        )}
                      </div>
                      {canLaunch ? (
                        <button
                          type="button"
                          onClick={() => onLaunchFixtureInScoreboard(trn, fix)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          Start
                        </button>
                      ) : fix.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 shrink-0">Awaiting</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* TAB 5: SEPARATE MATCH SCHEDULE MANAGEMENT */}
      {activeTab === 'schedule' && (
        <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-1.5 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
              Match Schedule ({maxTeams} Teams)
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
              {trn.fixtures.length} Matches
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {trn.fixtures.map((fix) => (
              <div
                key={fix.fixtureId}
                className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-950/50 p-1.5 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-1 py-0.2 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[9px] font-mono font-bold shrink-0">
                      M{String(fix.matchNumber).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                      {fix.roundName.replace('Pre-Quarter Final', 'Pre-QF').replace('Quarter Final', 'QF').replace('Semi Final', 'SF')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                      {fix.teamAName} vs {fix.teamBName}
                    </span>
                  </div>
                  {fix.slotNumbers.length === 2 && fix.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => onLaunchFixtureInScoreboard(trn, fix)}
                      className="h-5 px-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-[9.5px] font-bold whitespace-nowrap shrink-0"
                    >
                      Open
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1">
                  <input
                    type="date"
                    value={fix.matchDate}
                    onChange={(e) => handleFixtureScheduleEdit(fix.fixtureId, { matchDate: e.target.value })}
                    className="h-6 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 text-[10px] text-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="text"
                    value={fix.matchTime}
                    onChange={(e) => handleFixtureScheduleEdit(fix.fixtureId, { matchTime: e.target.value })}
                    className="h-6 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[10px] text-slate-800 dark:text-slate-200"
                  />
                  <CompactSelect
                    value={fix.status}
                    onChange={(val) =>
                      handleFixtureScheduleEdit(fix.fixtureId, { status: val as MatchStatus })
                    }
                    modalTitle="Fixture Status"
                    ariaLabel="Fixture status"
                    className="h-6 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 text-[10px] font-semibold text-slate-800 dark:text-slate-200"
                    options={[
                      { value: 'scheduled', label: 'Scheduled' },
                      { value: 'ready', label: 'Ready' },
                      { value: 'live', label: 'Live' },
                      { value: 'completed', label: 'Completed' },
                      { value: 'postponed', label: 'Postponed' },
                      { value: 'cancelled', label: 'Cancelled' },
                    ]}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 6: LIVE MATCHES */}
      {activeTab === 'live' && (
        <section className="rounded-xl glass-panel border border-rose-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 min-w-0 overflow-hidden">
          {liveLinkedMatches.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 text-center py-4">
              No 2×2 Knockout matches are live right now. Launch a fixture from Fixtures or Schedule.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {liveLinkedMatches.map((m) => (
                <div key={m.matchId} className="rounded-lg glass-pastel-rose border border-rose-200 dark:border-slate-800 p-2.5 space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{m.scheduleLabel}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">Round {m.rounds.length}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 7: VISUAL BRACKET VIEW */}
      {activeTab === 'bracket' && (
        <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2 sm:p-3 min-w-0 overflow-hidden">
          <div className="w-full min-w-0 overflow-x-auto pb-1">
            <div className="flex gap-2 min-w-[540px] sm:min-w-0">
              {roundsGrouped.map(([roundNum, group]) => (
                <div key={roundNum} className="w-[132px] sm:w-auto sm:flex-1 shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-wide text-blue-700 dark:text-blue-400 border-b border-slate-200/80 dark:border-slate-800 pb-1">
                    <span className="truncate">{group.roundName}</span>
                    <span className="text-[9px] font-mono text-slate-400 shrink-0">{group.items.length}</span>
                  </div>
                  <div className="space-y-1">
                    {group.items.map((fix) => (
                      <div
                        key={fix.fixtureId}
                        className={`rounded-md border overflow-hidden divide-y divide-slate-200/60 dark:divide-slate-800/70 ${
                          fix.isGrandFinale
                            ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-950/25'
                            : 'border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-950/60'
                        }`}
                      >
                        <div className="px-1.5 py-0.5 flex items-center justify-between gap-1 text-[8.5px] font-mono bg-slate-100/75 dark:bg-slate-900/75 text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-slate-600 dark:text-slate-300">
                            M{String(fix.matchNumber).padStart(2, '0')}
                          </span>
                          <span
                            className={`uppercase font-semibold truncate ${
                              fix.status === 'completed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : fix.status === 'live'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {fix.status === 'scheduled' ? 'Sched' : fix.status}
                          </span>
                        </div>
                        <div
                          className={`px-1.5 py-[3px] text-[10px] leading-tight truncate ${
                            fix.winnerLabel && fix.winnerLabel === fix.teamAName
                              ? 'bg-emerald-100/90 dark:bg-emerald-950 font-bold text-emerald-800 dark:text-emerald-300'
                              : fix.loserLabel && fix.loserLabel === fix.teamAName
                              ? 'opacity-45 line-through text-slate-500'
                              : 'font-semibold text-slate-900 dark:text-white'
                          }`}
                        >
                          {fix.teamAName}
                        </div>
                        <div
                          className={`px-1.5 py-[3px] text-[10px] leading-tight truncate ${
                            fix.winnerLabel && fix.winnerLabel === fix.teamBName
                              ? 'bg-emerald-100/90 dark:bg-emerald-950 font-bold text-emerald-800 dark:text-emerald-300'
                              : fix.loserLabel && fix.loserLabel === fix.teamBName
                              ? 'opacity-45 line-through text-slate-500'
                              : 'font-semibold text-slate-900 dark:text-white'
                          }`}
                        >
                          {fix.teamBName}
                        </div>
                        {fix.scoreSummary && (
                          <div className="px-1.5 py-0.5 text-[8.5px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 truncate">
                            {fix.scoreSummary}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 8: RESULTS */}
      {activeTab === 'results' && (
        <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 space-y-2.5 min-w-0 overflow-hidden">
          {trn.champion ? (
            <div className="rounded-xl glass-pastel-amber border border-amber-400 p-3 text-center space-y-0.5">
              <Trophy className="w-6 h-6 text-amber-500 mx-auto" />
              <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                Tournament Champion
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white">{trn.champion}</div>
              {trn.runnerUp && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300">Runner-Up: {trn.runnerUp}</div>
              )}
            </div>
          ) : null}

          <div className="space-y-1.5">
            {trn.fixtures
              .filter((f) => f.status === 'completed')
              .map((f) => (
                <div
                  key={f.fixtureId}
                  className="rounded-lg glass-pastel-emerald border border-emerald-200/80 dark:border-slate-800 p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold mr-1.5">M{String(f.matchNumber).padStart(2, '0')}</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {f.teamAName} vs {f.teamBName}
                    </span>
                  </div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Winner: {f.winnerLabel} · {f.scoreSummary}
                  </div>
                </div>
              ))}
            {trn.fixtures.filter((f) => f.status === 'completed').length === 0 && (
              <p className="text-xs text-slate-600 dark:text-slate-400 text-center py-4">No completed knockout matches yet.</p>
            )}
          </div>
        </section>
      )}

      {/* TAB 9: HISTORY */}
      {activeTab === 'history' && (
        <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 min-w-0 overflow-hidden">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-2">
            Match Archive ({trn.tournamentName})
          </h3>
          <div className="space-y-1.5 text-[11px]">
            {matches
              .filter((m) => m.tournamentId === trn.tournamentId)
              .map((m) => (
                <div
                  key={m.matchId}
                  className="rounded-lg glass-pastel-sky border border-sky-200/80 dark:border-slate-800 p-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{m.scheduleLabel}</div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-400">{m.matchDate} · {m.rounds.length} rounds</div>
                  </div>
                  <span className="font-mono font-bold uppercase text-[10px]">{m.currentStatus}</span>
                </div>
              ))}
            {matches.filter((m) => m.tournamentId === trn.tournamentId).length === 0 && (
              <p className="text-slate-600 dark:text-slate-400 text-center py-4">No archived matches for this tournament yet.</p>
            )}
          </div>
        </section>
      )}

      {/* TAB 10: ADMIN CONTROLS */}
      {activeTab === 'admin' && (
        <section className="rounded-xl glass-panel border border-amber-200/70 dark:border-slate-800/70 p-2.5 sm:p-4 space-y-2.5 min-w-0 overflow-hidden">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
            Admin Controls
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateTournament({
                  ...trn,
                  registrationOpen: !trn.registrationOpen,
                  updatedAtIso: new Date().toISOString(),
                })
              }
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {trn.registrationOpen ? 'Close Registration' : 'Open Registration'}
              </div>
              <div className="text-[10px] text-slate-500">Status: {trn.registrationOpen ? 'Open' : 'Closed'}</div>
            </button>

            <button
              type="button"
              onClick={handleToggleRosterLock}
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {trn.rosterLocked ? 'Unlock Roster' : 'Lock Roster'}
              </div>
              <div className="text-[10px] text-slate-500">Locked: {trn.rosterLocked ? 'Yes' : 'No'}</div>
            </button>

            <button
              type="button"
              onClick={() =>
                setConfirmState({
                  title: 'Regenerate Knockout Bracket?',
                  message: 'This resets fixtures to match current registered team names.',
                  danger: true,
                  action: () => {
                    const fresh = generateTeamKnockoutFixtures(
                      trn.tournamentId,
                      maxTeams as 16 | 8,
                      trn.slots,
                      trn.startDate
                    );
                    onUpdateTournament({
                      ...trn,
                      fixtures: fresh,
                      updatedAtIso: new Date().toISOString(),
                    });
                    setConfirmState(null);
                  },
                })
              }
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-white">Regenerate Fixtures</div>
              <div className="text-[10px] text-slate-500">Sync Round 1 with team names</div>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              Grand Final Target Point
            </div>
            <div className="grid grid-cols-5 gap-1 max-w-sm">
              {[50, 100, 125, 150, 200].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() =>
                    onUpdateTournament({
                      ...trn,
                      grandFinalTarget: pts,
                      updatedAtIso: new Date().toISOString(),
                    })
                  }
                  className={`h-7 rounded-lg text-[11px] font-bold tabular-score transition-colors ${
                    trn.grandFinalTarget === pts
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pts}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <ConfirmModal
        isOpen={confirmState !== null}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.action()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
