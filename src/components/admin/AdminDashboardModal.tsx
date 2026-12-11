import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import {
  AuditLogEntry,
  Language,
  MatchRecord,
  PaymentStatus,
  TournamentRecord,
} from '../../types/domino';

interface AdminDashboardModalProps {
  isOpen: boolean;
  language: Language;
  adminEmail: string;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
  onClose: () => void;
  onUpdateTournament: (trn: TournamentRecord) => void;
  onWriteAudit: (action: string, targetPath: string, summary: string) => void;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  language,
  adminEmail,
  matches,
  tournaments,
  auditLogs,
  onClose,
  onUpdateTournament,
  onWriteAudit,
}) => {
  const bn = language === 'bn';
  const [tab, setTab] = useState<'payments' | 'tournaments' | 'audit' | 'integrity'>('payments');

  const paymentQueue = useMemo(() => {
    const items: {
      tournament: TournamentRecord;
      slotNumber: number;
      teamName: string;
      players: string;
      feeAmount: number;
      utr?: string;
      screenshot?: string;
      status: PaymentStatus;
    }[] = [];

    for (const trn of tournaments) {
      for (const s of trn.slots) {
        if (s.paymentStatus === 'Pending' || s.upiTransactionId || s.paymentScreenshot || s.paymentStatus === 'Paid') {
          items.push({
            tournament: trn,
            slotNumber: s.slotNumber,
            teamName: s.teamName,
            players: [s.player1Name, s.player2Name].filter(Boolean).join(' & ') || 'Slot Reserved',
            feeAmount: s.feeAmount,
            utr: s.upiTransactionId,
            screenshot: s.paymentScreenshot,
            status: s.paymentStatus,
          });
        }
      }
    }
    return items.sort((a, b) => (a.status === 'Pending' ? -1 : b.status === 'Pending' ? 1 : 0));
  }, [tournaments]);

  const integrityFindings = useMemo(() => {
    const issues: string[] = [];
    for (const m of matches) {
      if (m.currentStatus === 'completed' && !m.finalResults) {
        issues.push(`Match "${m.matchTitle}" marked completed without finalResults object.`);
      }
    }
    for (const trn of tournaments) {
      const seen = new Set<string>();
      for (const s of trn.slots) {
        for (const pName of [s.player1Name, s.player2Name]) {
          const norm = (pName || '').trim().toLowerCase();
          if (!norm) continue;
          if (seen.has(norm)) {
            issues.push(`Duplicate player "${pName}" inside "${trn.tournamentName}".`);
          }
          seen.add(norm);
        }
      }
    }
    return issues;
  }, [matches, tournaments]);

  if (!isOpen) return null;

  const handlePaymentDecision = (
    trn: TournamentRecord,
    slotNumber: number,
    decision: 'Paid' | 'Rejected'
  ) => {
    const nextSlots = trn.slots.map((s) =>
      s.slotNumber === slotNumber
        ? {
            ...s,
            paymentStatus: decision,
            registrationStatus: decision === 'Paid' ? ('approved' as const) : ('rejected' as const),
            verifiedBy: adminEmail,
            verifiedAt: new Date().toISOString(),
          }
        : s
    );
    onUpdateTournament({
      ...trn,
      slots: nextSlots,
      updatedAtIso: new Date().toISOString(),
    });
    onWriteAudit(
      `ADMIN_PAYMENT_${decision.toUpperCase()}`,
      `tournaments/${trn.tournamentId}/slots/${slotNumber}`,
      `Admin ${adminEmail} marked Slot #${slotNumber} in ${trn.tournamentName} as ${decision}`
    );
  };

  const toggleRosterLock = (trn: TournamentRecord) => {
    const nextLocked = !trn.rosterLocked;
    onUpdateTournament({
      ...trn,
      rosterLocked: nextLocked,
      status: nextLocked ? 'active' : 'registration',
      updatedAtIso: new Date().toISOString(),
    });
    onWriteAudit(
      nextLocked ? 'ADMIN_LOCK_ROSTER' : 'ADMIN_UNLOCK_ROSTER',
      `tournaments/${trn.tournamentId}`,
      `${nextLocked ? 'Locked' : 'Unlocked'} roster for ${trn.tournamentName}`
    );
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3.5 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-900 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {bn ? 'অ্যাডমিন কন্ট্রোল ড্যাশবোর্ড' : 'Super Admin Control Dashboard'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">{adminEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 shrink-0"
            aria-label="Close admin panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-6 pt-3 sm:pt-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 sm:gap-2 pb-3">
          {(
            [
              { id: 'payments', label: `Payment Queue (${paymentQueue.filter((p) => p.status === 'Pending').length} Pending)` },
              { id: 'tournaments', label: `Tournaments (${tournaments.length})` },
              { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
              { id: 'integrity', label: `Data Integrity (${integrityFindings.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-3.5 sm:p-6">
          {tab === 'payments' && (
            <div className="space-y-3">
              {paymentQueue.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  No UTR submissions or verified payments yet.
                </p>
              ) : (
                paymentQueue.map((item) => (
                  <div
                    key={`${item.tournament.tournamentId}_${item.slotNumber}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          Slot #{String(item.slotNumber).padStart(2, '0')} — {item.teamName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            item.status === 'Paid'
                              ? 'bg-emerald-600 text-white'
                              : item.status === 'Pending'
                              ? 'bg-amber-500 text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.tournament.tournamentName} · Players: {item.players} · Fee: ₹{item.feeAmount}
                      </p>
                      {item.utr && (
                        <p className="text-xs font-mono text-blue-700 dark:text-blue-400">UTR: {item.utr}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {item.screenshot && (
                        <img
                          src={item.screenshot}
                          alt="Payment proof"
                          className="w-12 h-12 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                        />
                      )}
                      {item.status !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => handlePaymentDecision(item.tournament, item.slotNumber, 'Paid')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify Paid
                        </button>
                      )}
                      {item.status !== 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => handlePaymentDecision(item.tournament, item.slotNumber, 'Rejected')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'tournaments' && (
            <div className="space-y-3">
              {tournaments.map((trn) => (
                <div
                  key={trn.tournamentId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{trn.tournamentName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {trn.totalTeams} Slots · Paid: {trn.slots.filter((s) => s.paymentStatus === 'Paid').length}/
                      {trn.totalTeams} · Completed Fixtures:{' '}
                      {trn.fixtures.filter((f) => f.status === 'completed').length}/{trn.fixtures.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleRosterLock(trn)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                      trn.rosterLocked
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400'
                        : 'bg-slate-800 text-white'
                    }`}
                  >
                    {trn.rosterLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    {trn.rosterLocked ? 'Roster Locked' : 'Lock Roster'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-slate-500 py-8 text-center">No audit events recorded yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.auditId}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{log.action}</span>
                      <span className="text-slate-400 tabular-nums">{log.timestamp}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{log.summary}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Actor: {log.actorEmail}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'integrity' && (
            <div className="space-y-3">
              {integrityFindings.length === 0 ? (
                <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  All matches, fixtures, and tournament slots passed integrity validation with zero issues.
                </div>
              ) : (
                integrityFindings.map((issue, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{issue}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
