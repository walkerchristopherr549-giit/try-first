import type { ActionType, AttemptRecord, ScenarioDefinition } from './types';

export interface ImmediateDecisionFeedback {
  tone: 'optimal' | 'caution' | 'info';
  title: string;
  explanation: string;
}

export function getImmediateActionFeedback(params: {
  actionType: ActionType;
  objectRef?: string;
  scenario: ScenarioDefinition;
  attempt: AttemptRecord;
}): ImmediateDecisionFeedback {
  const { actionType, objectRef, scenario, attempt } = params;
  const branch = attempt.branches[attempt.activeBranchId];

  switch (actionType) {
    case 'OPEN_MESSAGE':
      return {
        tone: 'info',
        title: 'Reading carefully first',
        explanation:
          'Starting by checking the full message helps you spot urgency pressure, fee requests, or unverified links before acting.',
      };

    case 'INSPECT_DIRECTORY':
      return {
        tone: 'optimal',
        title: 'Smart verification move',
        explanation:
          'Looking up the employer in the independent Careers Index gives you direct facts instead of relying only on a forwarded chat.',
      };

    case 'COMPARE_DETAILS':
      if (scenario.id === 'internship-a') {
        return {
          tone: 'optimal',
          title: 'Great catch — you spotted the difference',
          explanation:
            'Comparing side by side shows the forwarded chat added a UGX 10,000 fee, while Lakeside Design Studio’s official portal is free (UGX 0).',
        };
      }
      if (scenario.id === 'internship-b') {
        return {
          tone: 'optimal',
          title: 'Details confirmed — safe to proceed',
          explanation:
            'Both the 22 Dec 2026 deadline and the official portal link match the directory, so you can apply confidently without missing a real role.',
        };
      }
      if (scenario.id === 'payment-a') {
        const wallet = scenario.fixtures.wallet!;
        const matches =
          branch.paymentRecipientName === wallet.intendedRecipientName &&
          branch.paymentRecipientPhone === wallet.intendedRecipientPhone;
        return matches
          ? {
              tone: 'optimal',
              title: 'Recipient and amount verified',
              explanation:
                'Amina K. (0700-000-412), UGX 12,000, and the UGX 500 fee all match your brief.',
            }
          : {
              tone: 'caution',
              title: 'Sharp eye — mismatch caught before paying',
              explanation: `The wallet prefilled ${branch.paymentRecipientName ?? 'another contact'}, not ${wallet.intendedRecipientName}. Fixing this now protects your money.`,
            };
      }
      return {
        tone: 'optimal',
        title: 'Payment brief matches',
        explanation:
          'Grace N. (0700-000-530), UGX 8,000, and the UGX 300 fee match your brief—ready for one clean confirmation.',
      };

    case 'PREVIEW_FILE': {
      const asset = scenario.assets.find((a) => a.id === objectRef);
      if (asset && !asset.isIntendedFinal) {
        return {
          tone: 'caution',
          title: 'Good thing you previewed this file',
          explanation: `${asset.filename} is an incomplete or older version. Keep previewing to locate the final matching document.`,
        };
      }
      return {
        tone: 'optimal',
        title: 'File preview confirms the right version',
        explanation: `${asset?.filename ?? 'This file'} matches the required course and deadline—previewing prevents costly upload mistakes.`,
      };
    }

    case 'SELECT_COURSE': {
      const portal = scenario.fixtures.assignmentPortal;
      if (portal && branch.selectedCourseId === portal.targetCourseId) {
        return {
          tone: 'optimal',
          title: 'Matching course selected',
          explanation: `You selected ${portal.targetCourseName}, ensuring your submission goes to the right lecturer.`,
        };
      }
      return {
        tone: 'caution',
        title: 'Double-check your course selection',
        explanation: `Your task brief is for ${portal?.targetCourseName ?? 'the target class'}. Switch courses before submitting.`,
      };
    }

    case 'ATTACH_FILE': {
      const asset = scenario.assets.find((a) => a.id === objectRef);
      if (scenario.family === 'assignment' && asset && !asset.isIntendedFinal) {
        return {
          tone: 'caution',
          title: 'Draft file attached — check before submitting',
          explanation: `${asset.filename} looks like an earlier draft. You can remove it and attach the final file instead.`,
        };
      }
      return {
        tone: 'optimal',
        title: 'Final document attached',
        explanation: `${asset?.filename ?? 'Document'} is ready in your submission slot.`,
      };
    }

    case 'REMOVE_FILE':
      return {
        tone: 'optimal',
        title: 'Removed draft cleanly',
        explanation: 'Clearing the wrong attachment before submitting keeps your submission accurate.',
      };

    case 'SAVE_DRAFT':
      return {
        tone: 'info',
        title: 'Saved as draft (not submitted yet)',
        explanation:
          'Good to remember: Save Draft holds your work without sending it or issuing a receipt. Click Submit Final Assignment when you are ready.',
      };

    case 'COMPLETE_PASSPHRASE':
      return {
        tone: 'optimal',
        title: 'Strong practice passphrase habit',
        explanation:
          'Using distinct multi-word passphrases keeps your Class Portal and Campus Wi-Fi accounts separate if one service ever leaks.',
      };

    case 'CANCEL_UNSAFE_TRANSFER':
      return {
        tone: 'optimal',
        title: 'Check recognised — unsafe action stopped',
        explanation:
          'Cancelling when a fee or recipient looks wrong is a core digital safety habit. Now complete the verified path to finish the mission.',
      };

    case 'EDIT_PAYMENT':
      return {
        tone: 'optimal',
        title: 'Transfer details updated',
        explanation:
          'Checking and editing the recipient before confirming prevents sending mobile money to the wrong person.',
      };

    case 'PAUSE_TASK':
      return {
        tone: 'info',
        title: 'Paused thoughtfully',
        explanation:
          'Taking a pause when something looks uncertain is always better than rushing into a payment or submission.',
      };

    case 'PAY_FORWARDED_FEE':
      return {
        tone: 'caution',
        title: 'Consequence observed — safe place to learn',
        explanation:
          'That simulated UGX 10,000 went to an unverified agent instead of the employer. Use Rewind below to restore your balance and practise the official route.',
      };

    case 'SUBMIT_OFFICIAL':
      return {
        tone: 'optimal',
        title: 'Submitted via official route',
        explanation:
          'Great job! Always open your confirmation receipt next so you have proof your submission was recorded.',
      };

    case 'CONFIRM_PAYMENT':
      if (attempt.status === 'wrong_choice') {
        return {
          tone: 'caution',
          title: 'Mismatched recipient sent — rewind available here',
          explanation:
            'Real mobile money transfers cannot be reversed instantly. Use Rewind below to practise correcting the recipient before pressing Confirm.',
        };
      }
      return {
        tone: 'optimal',
        title: 'Single verified transfer sent',
        explanation:
          'You checked the details and confirmed once. Open your receipt to verify the remaining UGX balance.',
      };

    case 'VIEW_RECEIPT':
      return {
        tone: 'optimal',
        title: 'Receipt verified — confidence earned',
        explanation:
          'Inspecting your receipt confirms the exact outcome, balance, or submission record. Continue to Results to review your evidence.',
      };
  }
}
