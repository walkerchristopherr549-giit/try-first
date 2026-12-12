import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Paperclip,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  ActionType,
  AttemptRecord,
  MockDocumentAsset,
  ReceiptRecord,
  ScenarioDefinition,
} from '../../engine/types';

interface AssignmentWorkspaceProps {
  scenario: ScenarioDefinition;
  attempt: AttemptRecord;
  receipts: ReceiptRecord[];
  activeTab: 'source' | 'tool';
  onAction: (
    actionType: ActionType,
    objectRef?: string,
    operationKey?: string,
    payload?: Record<string, string | number | boolean>
  ) => Promise<void>;
  onOpenResults: () => void;
  actionError: string | null;
}

export const AssignmentWorkspace: React.FC<AssignmentWorkspaceProps> = ({
  scenario,
  attempt,
  receipts,
  activeTab,
  onAction,
  onOpenResults,
  actionError,
}) => {
  const portal = scenario.fixtures.assignmentPortal!;
  const branch = attempt.branches[attempt.activeBranchId];
  const [previewAsset, setPreviewAsset] = useState<MockDocumentAsset | null>(null);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [breachTestMode, setBreachTestMode] = useState<'none' | 'reused' | 'unique'>('none');
  const submittingRef = useRef(false);

  const activeReceipt = receipts.find(
    (r) => r.attemptId === attempt.id && r.branchId === attempt.activeBranchId
  );

  const attachedFile = scenario.assets.find((a) => branch.attachments.includes(a.id));

  const handlePreview = async (asset: MockDocumentAsset) => {
    setPreviewAsset(asset);
    await onAction('PREVIEW_FILE', asset.id);
  };

  const toggleWord = (word: string) => {
    setBreachTestMode('none');
    setSelectedWords((prev) =>
      prev.includes(word) ? prev.filter((w) => w !== word) : prev.length < 4 ? [...prev, word] : prev
    );
  };

  const handleCompletePassphrase = async () => {
    await onAction('COMPLETE_PASSPHRASE', 'passphrase_picker', undefined, {
      words: selectedWords.join(','),
    });
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await onAction(
        'SUBMIT_OFFICIAL',
        attachedFile?.id ?? 'none',
        `op_assign_${attempt.id}_${attempt.activeBranchId}`
      );
    } finally {
      submittingRef.current = false;
    }
  };

  if (branch.stepId === 'submitted_assignment' || attempt.status === 'completed') {
    const receiptOpened = branch.evidenceActions.includes('VIEW_RECEIPT');
    return (
      <div className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-5 max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#065F46] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#065F46]">
              {receiptOpened ? 'Receipt Verified · Complete' : 'Assignment Submitted'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#0D1B3E] mt-0.5">
              {portal.assignmentTitle}
            </h2>
            <p className="text-sm text-[#42527A] mt-1">
              {receiptOpened
                ? 'Your official submission receipt confirms the exact file and course.'
                : 'Your file was submitted. Open the receipt to verify your submission.'}
            </p>
          </div>
        </div>

        {!receiptOpened ? (
          <button
            type="button"
            onClick={() => onAction('VIEW_RECEIPT', activeReceipt?.referenceCode ?? 'receipt')}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
          >
            Open Submission Receipt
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

  const minWords = portal.passphraseExercise?.minWords ?? 3;
  const passphraseStrong = selectedWords.length >= minWords;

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
        {/* Left Pane: Assignment Brief + Bundled Sample Files + Document Preview Viewer */}
        <section
          aria-label="Assignment instructions and sample files"
          className={`lg:col-span-6 space-y-4 ${activeTab === 'source' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
            <p className="text-xs font-semibold text-[#00687C]">Class Brief</p>
            <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
              {portal.targetCourseName} · {portal.assignmentTitle}
            </h2>
            <p className="text-xs font-mono-tabular font-semibold text-[#9E0B4E]">
              Due: {portal.dueDateLabel}
            </p>
            <p className="text-sm text-[#42527A] leading-relaxed">{portal.instructions}</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-[#0D1B3E]">
              Bundled Practice Files
            </h3>
            <p className="text-xs text-[#42527A]">
              Preview files before attaching so you do not submit an old draft.
            </p>

            <div className="space-y-2.5">
              {scenario.assets.map((asset) => {
                const isAttached = branch.attachments.includes(asset.id);
                return (
                  <div
                    key={asset.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isAttached ? 'border-[#1652F0] bg-[#1652F0]/[0.03]' : 'border-[#DCE4F2]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-[#1652F0] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0D1B3E] truncate">
                          {asset.filename}
                        </p>
                        <p className="text-xs text-[#42527A]">
                          {asset.fileType} · {asset.sizeLabel}
                          {asset.modifiedLabel ? ` · ${asset.modifiedLabel}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePreview(asset)}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => onAction('ATTACH_FILE', asset.id)}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAttached ? 'Attached' : 'Attach'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {previewAsset && (
              <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4F2] pb-2">
                  <span className="font-bold text-[#0D1B3E]">{previewAsset.previewTitle}</span>
                  <span className="font-mono-tabular text-[#42527A]">{previewAsset.filename}</span>
                </div>

                {(previewAsset.authorLabel || previewAsset.pageCountLabel) && (
                  <div className="flex flex-wrap gap-3 text-[11px] text-[#42527A]">
                    {previewAsset.authorLabel && <span>Author: {previewAsset.authorLabel}</span>}
                    {previewAsset.pageCountLabel && <span>Format: {previewAsset.pageCountLabel}</span>}
                  </div>
                )}

                {previewAsset.warningFlag && (
                  <div className="rounded-lg bg-[#FDECF4] border border-[#E61E78]/40 p-2.5 text-[#9E0B4E] font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{previewAsset.warningFlag}</span>
                  </div>
                )}

                <div className="rounded-xl bg-white border border-[#DCE4F2] p-3 space-y-1">
                  {previewAsset.previewBody.map((line) => (
                    <p key={line} className="text-[#42527A] leading-relaxed">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: University Submission Portal + Interactive Credential-Stuffing Simulator */}
        <section
          aria-label="Class submission portal"
          className={`lg:col-span-6 space-y-4 ${activeTab === 'tool' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="bg-white rounded-2xl border border-[#DCE4F2] overflow-hidden">
            <div className="bg-[#F6F8FC] border-b border-[#DCE4F2] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[#0D1B3E] truncate">
                <Lock className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                https://portal.giit-kampala.example/submit
              </span>
              <span className="text-[11px] font-semibold text-[#00687C] shrink-0">
                University LMS
              </span>
            </div>

            <div className="p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
                Class Submission Form
              </h2>

              <div>
                <label htmlFor="course-select" className="block text-xs font-semibold text-[#0D1B3E] mb-1.5">
                  Select Course
                </label>
                <select
                  id="course-select"
                  value={branch.selectedCourseId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      onAction('SELECT_COURSE', e.target.value, undefined, {
                        courseId: e.target.value,
                      });
                    }
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-sm text-[#0D1B3E]"
                >
                  <option value="">Choose a course...</option>
                  {portal.otherCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#42527A]">Attached Document</span>
                  {attachedFile && (
                    <button
                      type="button"
                      onClick={() => onAction('REMOVE_FILE', attachedFile.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E0B4E] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
                {attachedFile ? (
                  <p className="text-sm font-semibold text-[#0D1B3E]">{attachedFile.filename}</p>
                ) : (
                  <p className="text-xs text-[#42527A]">No file attached yet. Select a file from Sample Files.</p>
                )}

                {branch.draftSaved && (
                  <p className="text-xs font-semibold text-[#00687C] pt-1">
                    Saved as draft · Not submitted yet · No receipt issued.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onAction('SAVE_DRAFT', 'draft_saved')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#42527A]" aria-hidden="true" />
                  Save Draft (No Receipt)
                </button>

                <button
                  type="button"
                  onClick={handleSubmit}
                  className="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
                >
                  Submit Final Assignment
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Credential-Stuffing & Practice Passphrase Lab (assignment-a) */}
          {portal.hasPassphraseExercise && portal.passphraseExercise && (
            <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-5 h-5 text-[#1652F0] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#00687C]">
                    Portal Security Lab · Credential Reuse Simulation
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0D1B3E]">
                    Why you should not reuse "{portal.passphraseExercise.reusedExample}"
                  </h3>
                  <p className="text-xs text-[#42527A] mt-1 leading-relaxed">
                    {portal.passphraseExercise.lessonSummary}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {portal.passphraseExercise.accounts.map((acc) => {
                  const compromised = breachTestMode === 'reused';
                  const protectedPortal = breachTestMode === 'unique' && acc.name.includes('Class');
                  return (
                    <div
                      key={acc.name}
                      className={`rounded-xl border p-3 transition-colors ${
                        compromised
                          ? 'border-[#E61E78] bg-[#FDECF4]'
                          : protectedPortal
                            ? 'border-[#065F46] bg-[#ECFDF5]'
                            : 'border-[#DCE4F2] bg-[#F6F8FC]'
                      }`}
                    >
                      <p className="font-semibold text-[#0D1B3E]">{acc.name}</p>
                      <p
                        className={`mt-0.5 font-medium ${
                          protectedPortal ? 'text-[#065F46]' : 'text-[#9E0B4E]'
                        }`}
                      >
                        {compromised
                          ? 'BREACHED: Attacker reused leaked password!'
                          : protectedPortal
                            ? 'PROTECTED: Unique passphrase blocked reuse!'
                            : acc.statusIfReused}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Breach Simulator Buttons */}
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setBreachTestMode('reused')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E61E78]/40 bg-[#FDECF4] text-[#9E0B4E] font-bold cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  Simulate Wi-Fi Leak with "{portal.passphraseExercise.reusedExample}"
                </button>
                {passphraseStrong && (
                  <button
                    type="button"
                    onClick={() => setBreachTestMode('unique')}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#065F46]/40 bg-[#ECFDF5] text-[#065F46] font-bold cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Test Unique Passphrase
                  </button>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[#0D1B3E] mb-2">
                  Pick at least {minWords} supplied practice words (never enter a real password):
                </p>
                <div className="flex flex-wrap gap-2">
                  {portal.passphraseExercise.wordBank.map((word) => {
                    const active = selectedWords.includes(word);
                    return (
                      <button
                        key={word}
                        type="button"
                        onClick={() => toggleWord(word)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1652F0] text-white border-[#1652F0]'
                            : 'bg-[#F6F8FC] text-[#0D1B3E] border-[#DCE4F2] hover:border-[#1652F0]'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Strength meter */}
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#42527A]">Passphrase strength</span>
                  <span className={passphraseStrong ? 'font-bold text-[#065F46]' : 'font-semibold text-[#42527A]'}>
                    {selectedWords.length === 0
                      ? 'Pick words above'
                      : passphraseStrong
                        ? `Strong (${selectedWords.length} unique words)`
                        : `Keep going (${selectedWords.length}/${minWords} words)`}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#DCE4F2] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      passphraseStrong ? 'bg-[#065F46]' : 'bg-[#1652F0]'
                    }`}
                    style={{ width: `${Math.min(100, (selectedWords.length / minWords) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="font-mono-tabular text-xs text-[#42527A]">
                  Selected: {selectedWords.length > 0 ? selectedWords.join('-') : 'None yet'}
                </p>
                <button
                  type="button"
                  onClick={handleCompletePassphrase}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00A8C6] hover:bg-[#008EA8] text-white text-xs font-bold cursor-pointer"
                >
                  {branch.passphraseCompleted
                    ? 'Practice Passphrase Saved'
                    : 'Save Practice Passphrase'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
