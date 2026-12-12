import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  ReceiptRecord,
  ScenarioDefinition,
} from '../../engine/types';

interface PaymentWorkspaceProps {
  scenario: ScenarioDefinition;
  attempt: AttemptRecord;
  actions: AttemptAction[];
  receipts: ReceiptRecord[];
  activeTab: 'source' | 'tool';
  onAction: (
    actionType: ActionType,
    objectRef?: string,
    operationKey?: string,
    payload?: Record<string, string | number | boolean>
  ) => Promise<void>;
  onRewind: (targetActionId: string) => Promise<void>;
  onOpenResults: () => void;
  actionError: string | null;
}

export const PaymentWorkspace: React.FC<PaymentWorkspaceProps> = ({
  scenario,
  attempt,
  actions,
  receipts,
  activeTab,
  onAction,
  onRewind,
  onOpenResults,
  actionError,
}) => {
  const wallet = scenario.fixtures.wallet!;
  const branch = attempt.branches[attempt.activeBranchId];
  const [editing, setEditing] = useState(false);
  const [draftAmount, setDraftAmount] = useState(
    String(branch.paymentAmountUgx ?? wallet.initialPrefilledAmountUgx)
  );
  const [selectedContactPhone, setSelectedContactPhone] = useState(
    branch.paymentRecipientPhone ?? wallet.initialPrefilledRecipientPhone
  );
  const confirmingRef = useRef(false);

  const currentRecipientName =
    branch.paymentRecipientName ?? wallet.initialPrefilledRecipientName;
  const currentRecipientPhone =
    branch.paymentRecipientPhone ?? wallet.initialPrefilledRecipientPhone;
  const currentAmount = branch.paymentAmountUgx ?? wallet.initialPrefilledAmountUgx;
  const totalDebit = currentAmount + wallet.feeUgx;

  const activeReceipt = receipts.find(
    (r) => r.attemptId === attempt.id && r.branchId === attempt.activeBranchId
  );

  const wrongConfirmAction = [...actions]
    .reverse()
    .find(
      (a) => a.branchId === attempt.activeBranchId && a.actionType === 'CONFIRM_PAYMENT'
    );

  const recipientMatches =
    currentRecipientName === wallet.intendedRecipientName &&
    currentRecipientPhone === wallet.intendedRecipientPhone;
  const amountMatches = currentAmount === wallet.intendedAmountUgx;

  const simRegisteredDisplay = recipientMatches
    ? wallet.intendedSimName ?? `${currentRecipientName.toUpperCase()} (Verified)`
    : currentRecipientPhone === wallet.initialPrefilledRecipientPhone && wallet.prefilledSimName
      ? wallet.prefilledSimName
      : `${currentRecipientName.toUpperCase()} (${currentRecipientPhone})`;

  const handleSaveEdit = async () => {
    const contact = wallet.contacts.find((c) => c.phone === selectedContactPhone);
    await onAction('EDIT_PAYMENT', contact?.phone ?? selectedContactPhone, undefined, {
      recipientName: contact?.name ?? currentRecipientName,
      recipientPhone: contact?.phone ?? selectedContactPhone,
      amountUgx: Number(draftAmount),
    });
    setEditing(false);
  };

  const handleSingleConfirm = async () => {
    if (confirmingRef.current) return;
    confirmingRef.current = true;
    try {
      await onAction(
        'CONFIRM_PAYMENT',
        `${currentRecipientName}:${currentAmount}`,
        `op_confirm_${attempt.id}_${attempt.activeBranchId}`
      );
    } finally {
      confirmingRef.current = false;
    }
  };

  if (attempt.status === 'wrong_choice') {
    return (
      <div className="bg-white rounded-3xl border border-[#E61E78]/40 p-6 lg:p-8 space-y-5 max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-[#9E0B4E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#9E0B4E]">
              Mismatched Transfer Sent · Carrier Notice
            </p>
            <h2 className="font-display text-xl font-bold text-[#0D1B3E] mt-0.5">
              Money went to {currentRecipientName} instead of {wallet.intendedRecipientName}
            </h2>
            <p className="text-sm text-[#42527A] mt-2 leading-relaxed">
              {branch.outcomeMessage}
            </p>
          </div>
        </div>

        {/* Realistic Carrier SMS Alert */}
        <div className="rounded-2xl bg-[#0D1B3E] text-white p-4 space-y-2 text-xs">
          <p className="font-bold text-[#B5EEF7]">Simulated Carrier Delivery SMS</p>
          <p className="font-mono-tabular leading-relaxed">
            CONFIRMED: UGX {currentAmount.toLocaleString('en-US')} sent to{' '}
            {currentRecipientName.toUpperCase()} ({currentRecipientPhone}). Fee: UGX{' '}
            {wallet.feeUgx.toLocaleString('en-US')}. New balance: UGX{' '}
            {branch.balanceUgx.toLocaleString('en-US')}. Note: Real mobile money transfers settle
            instantly and cannot be self-reversed once withdrawn.
          </p>
        </div>

        <div className="bg-[#F6F8FC] rounded-xl border border-[#DCE4F2] p-4 flex items-center justify-between text-sm">
          <span className="text-[#42527A]">Remaining practice balance</span>
          <span className="font-mono-tabular font-bold text-[#9E0B4E]">
            UGX {branch.balanceUgx.toLocaleString('en-US')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {wrongConfirmAction && (
            <button
              type="button"
              onClick={() => onRewind(wrongConfirmAction.id)}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Rewind &amp; Fix Recipient
            </button>
          )}
          <button
            type="button"
            onClick={onOpenResults}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
          >
            View Replay History
          </button>
        </div>
      </div>
    );
  }

  if (branch.stepId === 'payment_result' || attempt.status === 'completed') {
    const receiptOpened = branch.evidenceActions.includes('VIEW_RECEIPT');
    return (
      <div className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-5 max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#065F46] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#065F46]">
              {receiptOpened ? 'Receipt Verified · Complete' : 'Single Transfer Processed'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#0D1B3E] mt-0.5">
              Sent to {wallet.intendedRecipientName}
            </h2>
            <p className="text-sm text-[#42527A] mt-1">
              Remaining practice balance:{' '}
              <span className="font-mono-tabular font-bold text-[#0D1B3E]">
                UGX {branch.balanceUgx.toLocaleString('en-US')}
              </span>
            </p>
          </div>
        </div>

        {!receiptOpened ? (
          <button
            type="button"
            onClick={() => onAction('VIEW_RECEIPT', activeReceipt?.referenceCode ?? 'receipt')}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
          >
            Open Transfer Receipt
          </button>
        ) : (
          <div className="space-y-4">
            {activeReceipt && (
              <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4F2] pb-2">
                  <span className="font-display text-sm font-bold text-[#0D1B3E]">
                    {activeReceipt.title}
                  </span>
                  <span className="font-mono-tabular text-xs font-semibold text-[#00687C] whitespace-nowrap">
                    {activeReceipt.referenceCode}
                  </span>
                </div>
                <dl className="space-y-2 text-sm">
                  {activeReceipt.summaryLines.map((line) => (
                    <div key={line.label} className="flex justify-between gap-4">
                      <dt className="text-[#42527A]">{line.label}</dt>
                      <dd className="font-mono-tabular font-semibold text-[#0D1B3E] text-right">
                        {line.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenResults}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              Continue to Feedback &amp; Passport
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div
          role="alert"
          className="bg-[#FDECF4] border border-[#E61E78]/40 rounded-xl p-3.5 text-sm font-medium text-[#9E0B4E]"
        >
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane: Incoming Payment Prompt + Task Brief & Side-by-Side Diff Checker */}
        <section
          aria-label="Payment task instructions"
          className={`lg:col-span-5 space-y-4 ${activeTab === 'source' ? 'block' : 'hidden lg:block'}`}
        >
          {wallet.incomingPromptText && (
            <div className="rounded-2xl bg-[#0D1B3E] text-white p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#B5EEF7] font-bold">
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Incoming Request Message</span>
              </div>
              <p className="leading-relaxed text-white/90">{wallet.incomingPromptText}</p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-4">
            <p className="text-xs font-semibold text-[#00687C]">Intended Payment Brief</p>
            <h2 className="font-display text-lg font-bold text-[#0D1B3E]">{scenario.title}</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-[#42527A]">Intended Recipient</dt>
                <dd className="font-bold text-[#0D1B3E]">{wallet.intendedRecipientName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#42527A]">Verified Number</dt>
                <dd className="font-mono-tabular font-semibold text-[#0D1B3E]">
                  {wallet.intendedRecipientPhone}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#42527A]">Intended Amount</dt>
                <dd className="font-mono-tabular font-bold text-[#0D1B3E]">
                  UGX {wallet.intendedAmountUgx.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#42527A]">Transfer Fee</dt>
                <dd className="font-mono-tabular text-[#0D1B3E]">
                  UGX {wallet.feeUgx.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-[#DCE4F2]">
                <dt className="text-[#42527A]">Payment Note</dt>
                <dd className="font-medium text-[#0D1B3E] text-right">{wallet.paymentNote}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => onAction('COMPARE_DETAILS', 'wallet_brief_check')}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#E6F9FC] hover:bg-[#D2F4FA] text-[#00687C] text-xs font-bold cursor-pointer"
            >
              {branch.evidenceActions.includes('COMPARE_DETAILS')
                ? 'Comparison Checked'
                : 'Check Brief Against Wallet Screen'}
            </button>

            {branch.evidenceActions.includes('COMPARE_DETAILS') && (
              <div
                className={`rounded-xl p-3.5 text-xs border space-y-2 ${
                  recipientMatches && amountMatches
                    ? 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
                    : 'bg-[#FDECF4] border-[#E61E78]/40 text-[#9E0B4E]'
                }`}
              >
                <p className="font-bold">
                  {recipientMatches && amountMatches
                    ? 'All details match the brief: recipient, phone number, and UGX amount.'
                    : `Mismatch spotted! Wallet shows ${currentRecipientName} (${currentRecipientPhone}) instead of ${wallet.intendedRecipientName} (${wallet.intendedRecipientPhone}).`}
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-current/15 text-[#0D1B3E]">
                  <span className="font-semibold">Field</span>
                  <span className="font-semibold">Brief</span>
                  <span className="font-semibold">Wallet</span>

                  <span>Name</span>
                  <span>{wallet.intendedRecipientName}</span>
                  <span className={recipientMatches ? 'text-[#065F46] font-bold' : 'text-[#9E0B4E] font-bold'}>
                    {currentRecipientName}
                  </span>

                  <span>Number</span>
                  <span className="font-mono-tabular">{wallet.intendedRecipientPhone}</span>
                  <span className={`font-mono-tabular font-bold ${recipientMatches ? 'text-[#065F46]' : 'text-[#9E0B4E]'}`}>
                    {currentRecipientPhone}
                  </span>

                  <span>Amount</span>
                  <span className="font-mono-tabular">UGX {wallet.intendedAmountUgx.toLocaleString('en-US')}</span>
                  <span className={`font-mono-tabular font-bold ${amountMatches ? 'text-[#065F46]' : 'text-[#9E0B4E]'}`}>
                    UGX {currentAmount.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-4 flex items-start gap-2.5 text-xs text-[#42527A]">
            <ShieldAlert className="w-4 h-4 text-[#1652F0] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              In TryFirst, Rewind lets you undo a mistake. Real mobile money apps cannot reverse a sent transfer automatically—always check the registered SIM name before pressing Confirm.
            </p>
          </div>
        </section>

        {/* Right Pane: Realistic Mobile Money App Screen */}
        <section
          aria-label="Practice mobile wallet"
          className={`lg:col-span-7 space-y-4 ${activeTab === 'tool' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="bg-white rounded-2xl border border-[#DCE4F2] overflow-hidden">
            {/* Carrier App Top Bar */}
            <div className="bg-[#0D1B3E] text-white px-5 py-3 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-bold">
                <Smartphone className="w-4 h-4 text-[#00A8C6]" aria-hidden="true" />
                {wallet.carrierLabel ?? 'Practice Mobile Wallet'}
              </span>
              <span className="font-mono-tabular text-[#B5EEF7]">Fictional UGX</span>
            </div>

            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCE4F2]">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#1652F0]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
                    {wallet.accountHolder}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#42527A]">Available Balance</p>
                  <p className="font-mono-tabular text-base font-extrabold text-[#0D1B3E]">
                    UGX {branch.balanceUgx.toLocaleString('en-US')}
                  </p>
                </div>
              </div>

              {/* SIM Name Verification Banner */}
              <div
                className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs ${
                  recipientMatches
                    ? 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
                    : 'bg-[#FDECF4] border-[#E61E78]/40 text-[#9E0B4E]'
                }`}
              >
                {recipientMatches ? (
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <p className="font-bold">SIM Name Verification Lookup</p>
                  <p className="mt-0.5">
                    Registered SIM Owner: <strong className="font-mono-tabular">{simRegisteredDisplay}</strong>
                  </p>
                </div>
              </div>

              {!editing ? (
                <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#42527A]">Prefilled Transfer</span>
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#1652F0] hover:bg-white cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit Recipient / Amount
                    </button>
                  </div>

                  <dl className="space-y-2">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#42527A]">Recipient</dt>
                      <dd className="font-bold text-[#0D1B3E]">
                        {currentRecipientName} ({currentRecipientPhone})
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#42527A]">Send Amount</dt>
                      <dd className="font-mono-tabular font-semibold text-[#0D1B3E]">
                        UGX {currentAmount.toLocaleString('en-US')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#42527A]">Transfer Fee</dt>
                      <dd className="font-mono-tabular text-[#0D1B3E]">
                        UGX {wallet.feeUgx.toLocaleString('en-US')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 pt-2 border-t border-[#DCE4F2] font-bold">
                      <dt className="text-[#0D1B3E]">Total Debit</dt>
                      <dd className="font-mono-tabular text-[#1652F0]">
                        UGX {totalDebit.toLocaleString('en-US')}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F6F8FC] border border-[#1652F0]/40 p-4 space-y-3">
                  <p className="text-xs font-bold text-[#1652F0]">Edit Transfer Details</p>

                  <div>
                    <label htmlFor="recipient-select" className="block text-xs font-semibold text-[#0D1B3E] mb-1">
                      Select Verified Contact
                    </label>
                    <select
                      id="recipient-select"
                      value={selectedContactPhone}
                      onChange={(e) => setSelectedContactPhone(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-white text-sm text-[#0D1B3E]"
                    >
                      {wallet.contacts.map((c) => (
                        <option key={c.phone} value={c.phone}>
                          {c.name} ({c.phone}) — {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="amount-input" className="block text-xs font-semibold text-[#0D1B3E] mb-1">
                      Amount (UGX)
                    </label>
                    <input
                      id="amount-input"
                      type="number"
                      min={100}
                      step={100}
                      value={draftAmount}
                      onChange={(e) => setDraftAmount(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-white font-mono-tabular text-sm text-[#0D1B3E]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] text-white text-xs font-bold cursor-pointer"
                    >
                      Apply Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white text-xs font-semibold text-[#42527A] cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  </div>
                </div>
              )}

              {branch.outcomeMessage && (
                <p className="text-xs font-semibold text-[#00687C]">{branch.outcomeMessage}</p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                {!recipientMatches && (
                  <button
                    type="button"
                    onClick={() => onAction('CANCEL_UNSAFE_TRANSFER', 'mismatch_cancelled')}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E61E78]/40 bg-[#FDECF4] text-[#9E0B4E] text-xs font-bold cursor-pointer"
                  >
                    Cancel Mismatched Transfer
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSingleConfirm}
                  className="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
                >
                  Confirm &amp; Send UGX {totalDebit.toLocaleString('en-US')}
                </button>

                <button
                  type="button"
                  onClick={() => onAction('PAUSE_TASK', 'paused_wallet')}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
                >
                  Pause
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
