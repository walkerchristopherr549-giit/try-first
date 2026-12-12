import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Forward,
  Globe,
  Lock,
  Mail,
  MessageSquare,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  ReceiptRecord,
  ScenarioDefinition,
} from '../../engine/types';

interface InternshipWorkspaceProps {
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

export const InternshipWorkspace: React.FC<InternshipWorkspaceProps> = ({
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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [forensicOpen, setForensicOpen] = useState(false);
  const [checkedFlags, setCheckedFlags] = useState<string[]>([]);
  const [ussdPromptOpen, setUssdPromptOpen] = useState(false);
  const [availability, setAvailability] = useState('January 2027 (3 days/week)');
  const [applicantNote, setApplicantNote] = useState(
    'Excited to apply my Year 2 CS web accessibility and prototyping coursework.'
  );
  const submittingRef = useRef(false);

  const branch = attempt.branches[attempt.activeBranchId];
  const msg = scenario.fixtures.forwardedMessage!;
  const listings = scenario.fixtures.directoryListings ?? [];
  const filteredListings = listings.filter(
    (l) =>
      l.employerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.roleTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.location.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const targetListing = listings.find((l) => l.id === scenario.fixtures.targetDirectoryId);
  const activeListing =
    listings.find((l) => l.id === selectedListingId) ??
    (branch.inspectedRefs.includes(targetListing?.id ?? '') ? targetListing : undefined);
  const cvAsset = scenario.assets[0];

  const activeReceipt = receipts.find(
    (r) => r.attemptId === attempt.id && r.branchId === attempt.activeBranchId
  );

  // Find last PAY_FORWARDED_FEE action on current branch for 1-click Rewind
  const feeAction = [...actions]
    .reverse()
    .find(
      (a) => a.branchId === attempt.activeBranchId && a.actionType === 'PAY_FORWARDED_FEE'
    );

  const handleToggleForensics = async () => {
    const next = !forensicOpen;
    setForensicOpen(next);
    if (next && !branch.evidenceActions.includes('OPEN_MESSAGE')) {
      await onAction('OPEN_MESSAGE', 'forensic_inspector');
    }
  };

  const handleToggleRedFlag = async (flagId: string) => {
    setCheckedFlags((prev) =>
      prev.includes(flagId) ? prev.filter((id) => id !== flagId) : [...prev, flagId]
    );
    if (!branch.evidenceActions.includes('OPEN_MESSAGE')) {
      await onAction('OPEN_MESSAGE', `clue_${flagId}`);
    }
  };

  const handleInspectListing = async (listingId: string) => {
    setSelectedListingId(listingId);
    await onAction('INSPECT_DIRECTORY', listingId);
  };

  const handleCompare = async () => {
    setShowCompare(true);
    await onAction('COMPARE_DETAILS', targetListing?.id ?? 'comparison');
  };

  const handlePreviewCv = async () => {
    setPreviewOpen(true);
    if (cvAsset) {
      await onAction('PREVIEW_FILE', cvAsset.id);
    }
  };

  const handleSingleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await onAction(
        'SUBMIT_OFFICIAL',
        targetListing?.id ?? 'official_portal',
        `op_submit_${attempt.id}_${attempt.activeBranchId}`,
        { availability }
      );
    } finally {
      submittingRef.current = false;
    }
  };

  const handleSinglePayFee = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await onAction(
        'PAY_FORWARDED_FEE',
        'unofficial_agent_fee',
        `op_fee_${attempt.id}_${attempt.activeBranchId}`
      );
      setUssdPromptOpen(false);
    } finally {
      submittingRef.current = false;
    }
  };

  // Terminal consequence view: realistic real-world scam aftermath
  if (attempt.status === 'wrong_choice') {
    const aftermath = msg.aftermathTimeline ?? [];
    return (
      <div className="bg-white rounded-3xl border border-[#E61E78]/40 p-6 lg:p-8 space-y-6 max-w-3xl mx-auto">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-[#9E0B4E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#9E0B4E]">
              Real-World Scam Consequence Simulation
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D1B3E] mt-0.5">
              Simulated UGX 10,000 agent fee debited
            </h2>
            <p className="text-sm text-[#42527A] mt-2 leading-relaxed">
              {branch.outcomeMessage}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="bg-[#FDECF4] rounded-xl border border-[#E61E78]/30 p-4 flex items-center justify-between">
            <span className="text-[#9E0B4E] font-medium">Remaining practice balance</span>
            <span className="font-mono-tabular font-extrabold text-[#9E0B4E]">
              UGX {branch.balanceUgx.toLocaleString('en-US')}
            </span>
          </div>
          <div className="bg-[#F6F8FC] rounded-xl border border-[#DCE4F2] p-4 flex items-center justify-between">
            <span className="text-[#42527A]">Employer portal status</span>
            <span className="font-bold text-[#9E0B4E]">0 applications received</span>
          </div>
        </div>

        {/* Real-world advance-fee aftermath timeline */}
        {aftermath.length > 0 && (
          <div className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-5 space-y-3">
            <p className="text-xs font-bold text-[#0D1B3E]">
              What happens next in the real world after paying an unverified agent:
            </p>
            <ol className="space-y-3">
              {aftermath.map((item) => (
                <li
                  key={item.timeLabel}
                  className="flex items-start gap-3 bg-white rounded-xl border border-[#DCE4F2] p-3.5"
                >
                  <span className="font-mono-tabular text-xs font-bold text-[#9E0B4E] shrink-0 pt-0.5">
                    {item.timeLabel}
                  </span>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#0D1B3E]">{item.title}</p>
                    <p className="text-[#42527A] leading-relaxed">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {activeReceipt && (
          <div className="rounded-xl border border-[#DCE4F2] p-4 space-y-2 text-xs">
            <p className="font-semibold text-[#0D1B3E]">
              Historical Fee Receipt · {activeReceipt.referenceCode}
            </p>
            {activeReceipt.summaryLines.map((line) => (
              <div key={line.label} className="flex justify-between gap-2 text-[#42527A]">
                <span>{line.label}</span>
                <span className="font-semibold text-[#0D1B3E] text-right">{line.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {feeAction && (
            <button
              type="button"
              onClick={() => onRewind(feeAction.id)}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Rewind &amp; Check Directory
            </button>
          )}
          <button
            type="button"
            onClick={onOpenResults}
            className="inline-flex items-center justify-center min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
          >
            Inspect Replay Timeline
          </button>
        </div>
      </div>
    );
  }

  // Official application confirmation & email/receipt preview
  if (branch.stepId === 'submitted_official' || attempt.status === 'completed') {
    const receiptOpened = branch.evidenceActions.includes('VIEW_RECEIPT');
    return (
      <div className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-5 max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#065F46] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#065F46]">
              {receiptOpened ? 'Receipt Inspected · Mission Complete' : 'Application Sent'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#0D1B3E] mt-0.5">
              {targetListing?.employerName} — Official Portal
            </h2>
            <p className="text-sm text-[#42527A] mt-1">
              {receiptOpened
                ? 'You inspected your official confirmation receipt and employer auto-acknowledgement. Continue to Results & Passport to review your observed skills.'
                : 'Your application was transmitted directly to the official employer portal (UGX 0 fee). Open your confirmation receipt to verify it was recorded.'}
            </p>
          </div>
        </div>

        {!receiptOpened ? (
          <button
            type="button"
            onClick={() => onAction('VIEW_RECEIPT', activeReceipt?.referenceCode ?? 'receipt')}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
          >
            Open Application Receipt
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
                      <dd className="font-semibold text-[#0D1B3E] text-right">{line.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Simulated Official Employer Confirmation Email */}
            <div className="rounded-2xl border border-[#DCE4F2] bg-white p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#0D1B3E]">
                <Mail className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                <span>
                  Portal Auto-Confirmation from {targetListing?.hrEmail ?? 'careers@employer.example'}
                </span>
              </div>
              <p className="text-[#42527A] leading-relaxed">
                Thank you for applying to <strong>{targetListing?.roleTitle}</strong> at{' '}
                <strong>{targetListing?.employerName}</strong>. Your CV ({cvAsset?.filename}) has been logged under reference{' '}
                <span className="font-mono-tabular font-semibold text-[#0D1B3E]">
                  {activeReceipt?.referenceCode}
                </span>
                . Applications are reviewed after {targetListing?.deadline}; no agent or fee is ever required.
              </p>
            </div>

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

  const isScamCase = (msg.requestedFeeUgx ?? 0) > 0;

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
        {/* Left Pane: Realistic Messaging Client + Forensic Link/SIM Inspector + Comparison */}
        <section
          aria-label="Forwarded message and comparison"
          className={`lg:col-span-5 space-y-4 ${activeTab === 'source' ? 'block' : 'hidden lg:block'}`}
        >
          {/* Realistic Chat Screen Frame */}
          <div className="bg-white rounded-2xl border border-[#DCE4F2] overflow-hidden">
            {/* Chat App Header */}
            <div className="bg-[#0D1B3E] text-white px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#1652F0] flex items-center justify-center text-xs font-bold shrink-0">
                  {msg.senderName
                    .split(' ')
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{msg.channelLabel}</p>
                  <p className="text-[11px] text-[#B5EEF7] truncate">{msg.senderRole}</p>
                </div>
              </div>
              <span className="font-mono-tabular text-[11px] text-white/80 shrink-0">
                {msg.timestamp}
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-4 bg-[#F6F8FC]/60">
              {/* Forwarded label banner */}
              {msg.forwardedManyTimes && (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9E0B4E]">
                  <Forward className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Forwarded many times · Unverified chain message</span>
                </div>
              )}

              {/* Chat Bubble */}
              <div className="rounded-2xl rounded-tl-xs bg-white border border-[#DCE4F2] p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1652F0]">{msg.senderName}</p>
                  {msg.senderHandle && (
                    <span className="text-[11px] text-[#42527A] truncate max-w-[190px]">
                      {msg.senderHandle}
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#0D1B3E] leading-relaxed">{msg.body}</p>

                {/* Embedded Link Preview Box */}
                {msg.suspiciousUrl && (
                  <div
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      isScamCase
                        ? 'bg-[#FDECF4]/70 border-[#E61E78]/35'
                        : 'bg-[#ECFDF5]/70 border-[#065F46]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0D1B3E] flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Embedded Link Target
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          isScamCase ? 'text-[#9E0B4E]' : 'text-[#065F46]'
                        }`}
                      >
                        {msg.suspiciousUrl.startsWith('http://') ? 'Not HTTPS' : 'HTTPS Verified'}
                      </span>
                    </div>
                    <p className="font-mono-tabular break-all text-[#0D1B3E]">
                      {msg.suspiciousUrl}
                    </p>
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#DCE4F2]">
                  <div>
                    <dt className="text-[#42527A]">Message Fee</dt>
                    <dd
                      className={`font-mono-tabular font-bold mt-0.5 ${
                        isScamCase ? 'text-[#9E0B4E]' : 'text-[#065F46]'
                      }`}
                    >
                      {msg.requestedFeeUgx
                        ? `UGX ${msg.requestedFeeUgx.toLocaleString('en-US')}`
                        : 'UGX 0 (Free)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#42527A]">Stated Deadline</dt>
                    <dd className="font-semibold text-[#0D1B3E] mt-0.5">{msg.statedDeadline}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#42527A]">Message Route</dt>
                    <dd className="font-mono-tabular font-medium text-[#0D1B3E] mt-0.5 break-all">
                      {msg.listedRoute}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Interactive Forensic Link & SIM Lookup */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleToggleForensics}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                  {forensicOpen ? 'Hide Sender & Link Inspector' : 'Inspect Sender, URL & SIM Clues'}
                </button>

                {forensicOpen && (
                  <div className="rounded-xl bg-white border border-[#DCE4F2] p-3.5 space-y-3 text-xs">
                    {msg.agentRegisteredName && (
                      <div className="flex items-start gap-2 rounded-lg bg-[#F6F8FC] p-2.5">
                        <PhoneCall className="w-4 h-4 text-[#00687C] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-[#42527A]">SIM / Route Registration Check</p>
                          <p className="font-bold text-[#0D1B3E] mt-0.5">{msg.agentRegisteredName}</p>
                        </div>
                      </div>
                    )}

                    {msg.redFlags && msg.redFlags.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-bold text-[#0D1B3E]">
                          {isScamCase
                            ? 'Tap suspicious clues you spot in this message:'
                            : 'Verification signals observed in this message:'}
                        </p>
                        {msg.redFlags.map((flag) => {
                          const checked = checkedFlags.includes(flag.id);
                          return (
                            <button
                              key={flag.id}
                              type="button"
                              onClick={() => handleToggleRedFlag(flag.id)}
                              className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                                checked
                                  ? flag.isScamSignal
                                    ? 'border-[#E61E78] bg-[#FDECF4]'
                                    : 'border-[#065F46] bg-[#ECFDF5]'
                                  : 'border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#0D1B3E]">{flag.label}</span>
                                <span
                                  className={`text-[11px] font-bold shrink-0 ${
                                    checked
                                      ? flag.isScamSignal
                                        ? 'text-[#9E0B4E]'
                                        : 'text-[#065F46]'
                                      : 'text-[#42527A]'
                                  }`}
                                >
                                  {checked ? 'Flagged' : 'Inspect'}
                                </span>
                              </div>
                              {checked && (
                                <p className="text-[#42527A] mt-1 leading-relaxed">{flag.detail}</p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Practice Fee Action & Realistic Mobile Money USSD Prompt on internship-a */}
              {scenario.id === 'internship-a' && (
                <div className="pt-3 border-t border-[#DCE4F2] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#42527A]">Practice Wallet Balance</span>
                    <span className="font-mono-tabular font-bold text-[#0D1B3E]">
                      UGX {branch.balanceUgx.toLocaleString('en-US')}
                    </span>
                  </div>

                  {!ussdPromptOpen ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => setUssdPromptOpen(true)}
                        className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[#E61E78]/50 bg-[#FDECF4] hover:bg-[#FAD6E7] text-[#9E0B4E] text-xs font-bold cursor-pointer"
                      >
                        Pay UGX 10,000 Agent Fee
                      </button>
                      <button
                        type="button"
                        onClick={() => onAction('CANCEL_UNSAFE_TRANSFER', 'agent_fee_declined')}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-white text-xs font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
                      >
                        Decline Fee
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#0D1B3E] text-white p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#B5EEF7]">
                          <Smartphone className="w-4 h-4" aria-hidden="true" />
                          Simulated Mobile Money Prompt (*165#)
                        </span>
                        <span className="text-[11px] text-white/70">No real PIN needed</span>
                      </div>
                      <p className="leading-relaxed">
                        Send <strong>UGX 10,000</strong> to <strong>JOHN K. (0700-000-112)</strong>?
                        Reason: <em>Internship Processing</em>. Notice the name is a personal SIM, not Lakeside Design Studio.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleSinglePayFee}
                          className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#E61E78] hover:bg-[#C31663] text-white font-bold cursor-pointer"
                        >
                          Confirm Simulated Debit (UGX 10,000)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUssdPromptOpen(false);
                            void onAction('CANCEL_UNSAFE_TRANSFER', 'ussd_cancelled');
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                        >
                          Cancel Prompt
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Evidence Comparison Box */}
          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#0D1B3E]">
                Compare Message vs Official Listing
              </h3>
              {branch.evidenceActions.includes('COMPARE_DETAILS') && (
                <span className="text-xs font-semibold text-[#065F46]">Verified</span>
              )}
            </div>
            {!activeListing ? (
              <p className="text-xs text-[#42527A]">
                Open an employer in the Careers Directory first, then compare fee, deadline, and portal URL side by side.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCompare}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#E6F9FC] hover:bg-[#D2F4FA] text-[#00687C] text-xs font-bold cursor-pointer"
                >
                  Compare Details with {activeListing.employerName}
                </button>
                {(showCompare || branch.evidenceActions.includes('COMPARE_DETAILS')) && (
                  <div className="rounded-xl border border-[#DCE4F2] p-3 text-xs space-y-2 bg-[#F6F8FC]">
                    <div className="grid grid-cols-3 gap-2 font-semibold text-[#42527A]">
                      <span>Field</span>
                      <span>Forward</span>
                      <span>Directory</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#0D1B3E]">
                      <span className="text-[#42527A]">Fee</span>
                      <span
                        className={`font-mono-tabular ${
                          isScamCase ? 'font-bold text-[#9E0B4E]' : ''
                        }`}
                      >
                        UGX {(msg.requestedFeeUgx ?? 0).toLocaleString('en-US')}
                      </span>
                      <span className="font-mono-tabular font-bold text-[#065F46]">
                        UGX {activeListing.feeUgx.toLocaleString('en-US')}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#0D1B3E]">
                      <span className="text-[#42527A]">Deadline</span>
                      <span>{msg.statedDeadline}</span>
                      <span className="font-semibold">{activeListing.deadline}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#0D1B3E]">
                      <span className="text-[#42527A]">Route</span>
                      <span className="truncate">{msg.listedRoute}</span>
                      <span className="font-mono-tabular font-semibold break-all text-[#065F46]">
                        {activeListing.officialPortalUrl}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Right Pane: Realistic Careers Directory Browser + Employer Portal + CV Sheet */}
        <section
          aria-label="Careers directory and official application portal"
          className={`lg:col-span-7 space-y-4 ${activeTab === 'tool' ? 'block' : 'hidden lg:block'}`}
        >
          {/* Independent Careers Directory */}
          <div className="bg-white rounded-2xl border border-[#DCE4F2] overflow-hidden">
            {/* Realistic Browser Address Bar */}
            <div className="bg-[#F6F8FC] border-b border-[#DCE4F2] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0 font-mono-tabular text-[#0D1B3E]">
                <Lock className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  https://careers.kampala-student-index.example
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[#065F46] shrink-0">
                Verified Directory
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#1652F0]">Independent Source</p>
                  <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
                    Kampala Student Careers Index
                  </h2>
                </div>
                <span className="text-xs text-[#42527A]">Official listings charge UGX 0</span>
              </div>

              <div className="relative">
                <label htmlFor="directory-search" className="sr-only">
                  Search employers in directory
                </label>
                <Search
                  className="w-4 h-4 text-[#42527A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="directory-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employer or role..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-sm text-[#0D1B3E]"
                />
              </div>

              <div className="space-y-3">
                {filteredListings.map((listing) => {
                  const isSelected = activeListing?.id === listing.id;
                  const inspected = branch.inspectedRefs.includes(listing.id);
                  return (
                    <div
                      key={listing.id}
                      className={`rounded-xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-[#1652F0] bg-[#1652F0]/[0.03]'
                          : 'border-[#DCE4F2] bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                            <h3 className="font-display text-base font-bold text-[#0D1B3E]">
                              {listing.employerName}
                            </h3>
                          </div>
                          <p className="text-xs text-[#42527A] mt-0.5">
                            {listing.roleTitle} · {listing.location} · Fee: UGX {listing.feeUgx}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleInspectListing(listing.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer whitespace-nowrap"
                        >
                          {inspected ? 'Viewing Listing' : 'Inspect Listing'}
                        </button>
                      </div>

                      {isSelected && (
                        <div className="mt-3 pt-3 border-t border-[#DCE4F2] text-xs space-y-2 text-[#0D1B3E]">
                          {listing.verifiedBadgeLabel && (
                            <p className="inline-flex items-center gap-1.5 font-semibold text-[#065F46]">
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              {listing.verifiedBadgeLabel}
                            </p>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <p>
                              <span className="text-[#42527A]">Official Portal:</span>{' '}
                              <span className="font-mono-tabular font-semibold text-[#1652F0] break-all">
                                {listing.officialPortalUrl}
                              </span>
                            </p>
                            <p>
                              <span className="text-[#42527A]">Deadline:</span>{' '}
                              <span className="font-semibold">{listing.deadline}</span>
                            </p>
                            {listing.hrEmail && (
                              <p>
                                <span className="text-[#42527A]">Verified HR:</span>{' '}
                                <span className="font-mono-tabular">{listing.hrEmail}</span>
                              </p>
                            )}
                            {listing.stipendLabel && (
                              <p>
                                <span className="text-[#42527A]">Stipend:</span>{' '}
                                <span className="font-semibold">{listing.stipendLabel}</span>
                              </p>
                            )}
                          </div>
                          {listing.requirements && listing.requirements.length > 0 && (
                            <ul className="list-disc list-inside text-[#42527A] space-y-0.5 pt-1">
                              {listing.requirements.map((req) => (
                                <li key={req}>{req}</li>
                              ))}
                            </ul>
                          )}
                          <p className="text-[#42527A] pt-1">{listing.notes}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Realistic Official Application Portal */}
          <div className="bg-white rounded-2xl border border-[#DCE4F2] overflow-hidden">
            <div className="bg-[#F6F8FC] border-b border-[#DCE4F2] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0 font-mono-tabular text-[#0D1B3E]">
                <Lock className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                <span className="truncate">https://{targetListing?.officialPortalUrl}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#065F46] shrink-0">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                UGX 0 Official Form
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0D1B3E]">
                  {targetListing?.employerName} — Official Application Portal
                </h3>
                <p className="text-xs text-[#42527A] mt-0.5">
                  Preview your bundled sample student CV, confirm availability, and submit directly without agent fees.
                </p>
              </div>

              {cvAsset && (
                <div className="rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-[#1652F0] shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#0D1B3E]">{cvAsset.filename}</p>
                        <p className="text-xs text-[#42527A]">
                          {cvAsset.fileType} · {cvAsset.sizeLabel}
                          {cvAsset.pageCountLabel ? ` · ${cvAsset.pageCountLabel}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handlePreviewCv}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                    >
                      {previewOpen || branch.evidenceActions.includes('PREVIEW_FILE')
                        ? 'Sample CV Previewed'
                        : 'Preview Sample CV'}
                    </button>
                  </div>

                  {previewOpen && (
                    <div className="rounded-xl bg-white border border-[#DCE4F2] p-4 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4F2] pb-2">
                        <p className="font-display font-bold text-[#0D1B3E]">
                          {cvAsset.previewTitle}
                        </p>
                        {cvAsset.modifiedLabel && (
                          <span className="text-[#42527A]">Updated: {cvAsset.modifiedLabel}</span>
                        )}
                      </div>
                      {cvAsset.previewBody.map((line) => (
                        <p key={line} className="text-[#42527A] leading-relaxed">
                          {line}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Interactive Application Form Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="portal-availability" className="block font-semibold text-[#0D1B3E] mb-1">
                    Internship Availability
                  </label>
                  <select
                    id="portal-availability"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-[#0D1B3E]"
                  >
                    <option value="January 2027 (3 days/week)">January 2027 (3 days/week)</option>
                    <option value="Full-time semester break">Full-time semester break</option>
                    <option value="Flexible afternoon lab hours">Flexible afternoon lab hours</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="portal-note" className="block font-semibold text-[#0D1B3E] mb-1">
                    Short Motivation Note (Fictional)
                  </label>
                  <input
                    id="portal-note"
                    type="text"
                    value={applicantNote}
                    onChange={(e) => setApplicantNote(e.target.value)}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-[#0D1B3E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSingleSubmit}
                  className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  Submit via Official Portal (UGX 0)
                </button>
                <button
                  type="button"
                  onClick={() => onAction('PAUSE_TASK', 'paused_review')}
                  className="min-h-[48px] px-4 py-3 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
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
