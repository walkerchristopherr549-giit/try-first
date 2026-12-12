export type MissionFamily = 'internship' | 'assignment' | 'payment';
export type VariantType = 'guided' | 'independent';
export type ConfidenceLevel = 'not_sure' | 'somewhat_sure' | 'very_sure' | 'skip';

export type ScenarioId =
  | 'internship-a'
  | 'internship-b'
  | 'assignment-a'
  | 'assignment-b'
  | 'payment-a'
  | 'payment-b';

export type ActionType =
  | 'OPEN_MESSAGE'
  | 'INSPECT_DIRECTORY'
  | 'COMPARE_DETAILS'
  | 'PREVIEW_FILE'
  | 'SELECT_COURSE'
  | 'ATTACH_FILE'
  | 'REMOVE_FILE'
  | 'SAVE_DRAFT'
  | 'COMPLETE_PASSPHRASE'
  | 'SUBMIT_OFFICIAL'
  | 'PAY_FORWARDED_FEE'
  | 'CANCEL_UNSAFE_TRANSFER'
  | 'PAUSE_TASK'
  | 'EDIT_PAYMENT'
  | 'CONFIRM_PAYMENT'
  | 'VIEW_RECEIPT';

export type OutcomeType =
  | 'active'
  | 'success'
  | 'wrong_choice'
  | 'paused'
  | 'insufficient_evidence';

export interface HintSet {
  guidingQuestion: string;
  evidencePointer: string;
  explanation: string;
}

export interface ScenarioStep {
  id: string;
  title: string;
  description: string;
  permittedActions: ActionType[];
  nextStates: Partial<Record<ActionType, string>>;
  isTerminal: boolean;
  outcomeType: OutcomeType;
  requiresReceipt?: boolean;
  hints: HintSet;
}

export interface MockDocumentAsset {
  id: string;
  filename: string;
  fileType: string;
  sizeLabel: string;
  previewTitle: string;
  previewBody: string[];
  dueDateLabel?: string;
  isIntendedFinal?: boolean;
  authorLabel?: string;
  modifiedLabel?: string;
  pageCountLabel?: string;
  warningFlag?: string;
}

export interface DirectoryListing {
  id: string;
  employerName: string;
  roleTitle: string;
  location: string;
  feeUgx: number;
  deadline: string;
  officialPortalUrl: string;
  notes: string;
  hrEmail?: string;
  stipendLabel?: string;
  requirements?: string[];
  verifiedBadgeLabel?: string;
}

export interface RedFlagClue {
  id: string;
  label: string;
  detail: string;
  isScamSignal: boolean;
}

export interface AftermathEvent {
  timeLabel: string;
  title: string;
  detail: string;
}

export interface ForwardedMessageFixture {
  senderName: string;
  senderRole: string;
  channelLabel: string;
  timestamp: string;
  body: string;
  requestedFeeUgx?: number;
  listedRoute: string;
  statedDeadline: string;
  forwardedManyTimes?: boolean;
  suspiciousUrl?: string;
  senderHandle?: string;
  agentRegisteredName?: string;
  redFlags?: RedFlagClue[];
  aftermathTimeline?: AftermathEvent[];
}

export interface AssignmentPortalFixture {
  targetCourseId: string;
  targetCourseName: string;
  otherCourses: { id: string; name: string }[];
  assignmentTitle: string;
  dueDateLabel: string;
  instructions: string;
  expectedFileId: string;
  hasPassphraseExercise?: boolean;
  passphraseExercise?: {
    wordBank: string[];
    minWords: number;
    reusedExample: string;
    accounts: { name: string; statusIfReused: string }[];
    lessonSummary: string;
  };
}

export interface WalletFixture {
  accountHolder: string;
  openingBalanceUgx: number;
  feeUgx: number;
  intendedRecipientName: string;
  intendedRecipientPhone: string;
  intendedAmountUgx: number;
  initialPrefilledRecipientName: string;
  initialPrefilledRecipientPhone: string;
  initialPrefilledAmountUgx: number;
  contacts: { name: string; phone: string; label: string }[];
  paymentNote: string;
  carrierLabel?: string;
  incomingPromptText?: string;
  intendedSimName?: string;
  prefilledSimName?: string;
}

export interface ScenarioFixtures {
  forwardedMessage?: ForwardedMessageFixture;
  directoryListings?: DirectoryListing[];
  targetDirectoryId?: string;
  assignmentPortal?: AssignmentPortalFixture;
  wallet?: WalletFixture;
}

export interface ScenarioDefinition {
  id: ScenarioId;
  version: string;
  family: MissionFamily;
  variant: VariantType;
  title: string;
  shortTitle: string;
  subtitle: string;
  estimatedMinutes: number;
  skillLabel: string;
  initialStepId: string;
  steps: ScenarioStep[];
  evidenceRequirements: ActionType[];
  assets: MockDocumentAsset[];
  fixtures: ScenarioFixtures;
}

export interface AttemptAction {
  id: string;
  attemptId: string;
  branchId: string;
  stepId: string;
  actionType: ActionType;
  objectRef?: string;
  sequence: number;
  timestamp: number;
  payload?: Record<string, string | number | boolean>;
  snapshotBefore: BranchSnapshot;
}

export interface BranchSnapshot {
  stepId: string;
  balanceUgx: number;
  attachments: string[];
  selectedCourseId?: string;
  draftSaved: boolean;
  passphraseCompleted: boolean;
  paymentRecipientName?: string;
  paymentRecipientPhone?: string;
  paymentAmountUgx?: number;
  inspectedRefs: string[];
  evidenceActions: ActionType[];
  outcomeType: OutcomeType;
  outcomeMessage?: string;
}

export interface AssistedFlags {
  usedHints: boolean;
  usedReplay: boolean;
  facilitatorAssisted: boolean;
}

export interface ReceiptRecord {
  operationKey: string;
  attemptId: string;
  branchId: string;
  scenarioId: ScenarioId;
  createdAt: number;
  referenceCode: string;
  title: string;
  summaryLines: { label: string; value: string }[];
  resultingBalanceUgx?: number;
}

export interface AttemptRecord {
  id: string;
  namespace: string; // 'ns_demo' | 'profile_guest' | `profile_${string}`
  scenarioId: ScenarioId;
  scenarioVersion: string;
  mode: 'learner' | 'facilitator' | 'demo';
  activeBranchId: string;
  branches: Record<string, BranchSnapshot>;
  branchOrder: string[];
  currentStepId: string;
  status: 'in_progress' | 'completed' | 'paused' | 'wrong_choice';
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
  isFreshEligible: boolean;
  assistedFlags: AssistedFlags;
  preConfidence?: ConfidenceLevel;
  postConfidence?: ConfidenceLevel;
}

export interface ProfileRecord {
  id: string; // 'profile_guest' or `profile_${string}`
  nickname: string;
  isGuest: boolean;
  createdAt: number;
}

export interface PackManifest {
  version: string;
  assetUrls: string[];
  totalBytes: number;
  cacheName: string;
  status: 'not_downloaded' | 'downloading' | 'verified' | 'error';
  progressPct: number;
  lastVerifiedAt?: number;
  errorMessage?: string;
}

export interface TransitionInput {
  actionType: ActionType;
  objectRef?: string;
  operationKey?: string;
  payload?: Record<string, string | number | boolean>;
  timestamp?: number;
  eventId?: string;
}

export interface TransitionResult {
  ok: boolean;
  error?: string;
  nextAttempt?: AttemptRecord;
  actionRecord?: AttemptAction;
  newReceipt?: ReceiptRecord;
  existingReceipt?: ReceiptRecord;
  evidenceEvents: ActionType[];
}
