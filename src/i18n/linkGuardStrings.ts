/**
 * Draft student-facing strings for Link Guard V2.
 *
 * These translations are prepared for review but are NOT wired into the UI yet.
 * A native Luganda and Swahili reviewer must confirm tone, spelling and safety
 * wording before release. English remains the source of truth.
 *
 * The keys mirror the four verdict/action states in ProtectedLinkView and the
 * public checker. Keep sentences short enough for a 320 px screen.
 */

export interface LinkGuardStudentStrings {
  checkerTitle: string;
  greenKicker: string;
  greenHeading: string;
  greenMessage: string;
  continueAction: string;
  blockedKicker: string;
  blockedHeading: string;
  blockedMessage: string;
  goBackAction: string;
  reportAction: string;
  uncertainKicker: string;
  uncertainHeading: string;
  uncertainMessage: string;
  tryAgainAction: string;
  expiredHeading: string;
  expiredMessage: string;
  privacyLine: string;
}

export const LINK_GUARD_STRINGS: Record<'en' | 'lg' | 'sw', LinkGuardStudentStrings> = {
  en: {
    checkerTitle: 'Check a link before you open it',
    greenKicker: 'Approved school link',
    greenHeading: 'Safe to proceed',
    greenMessage: 'This link matches the destination your school approved.',
    continueAction: 'Continue to class',
    blockedKicker: 'Blocked by TryFirst',
    blockedHeading: 'Not safe to proceed',
    blockedMessage: 'This link goes somewhere else. Do not pay or enter your password.',
    goBackAction: 'Go back',
    reportAction: 'Report link',
    uncertainKicker: 'Insufficient evidence',
    uncertainHeading: 'We couldn’t confirm this link',
    uncertainMessage: 'Ask your teacher for a new link before sharing any details.',
    tryAgainAction: 'Try again',
    expiredHeading: 'This link has expired',
    expiredMessage: 'Ask your teacher to share a new link.',
    privacyLine: 'TryFirst checks the address only. It does not open the page for you.',
  },
  // DRAFT — requires human review before release.
  lg: {
    checkerTitle: 'Kebera olulango nga tonnalukuggula',
    greenKicker: 'Olulango lw’essomero olukkiriziddwa',
    greenHeading: 'Kirungi okweyongerayo',
    greenMessage: 'Olulango luno lukwatagana n’ekifo ky’essomero lyo kye lyakkiriza.',
    continueAction: 'Weeyongere mu kibiina',
    blockedKicker: 'Kiziyiziddwa TryFirst',
    blockedHeading: 'Tekirungi kweyongerayo',
    blockedMessage: 'Olulango luno ludda wala. Tosasula ssente wadde okuyingiza password yo.',
    goBackAction: 'Ddayo',
    reportAction: 'Ripoota olulango',
    uncertainKicker: 'Obukakafu tebumala',
    uncertainHeading: 'Tetukakasa lulango luno',
    uncertainMessage: 'Buuza omusomesa wo olulango olupya nga tonnawa bufumbo bwonna.',
    tryAgainAction: 'Ddamu ogezeeko',
    expiredHeading: 'Olulango luno luwedde',
    expiredMessage: 'Buuza omusomesa wo akuwe olulango olupya.',
    privacyLine: 'TryFirst kebera adiresi yokka. Teyaggula mukutu gwa weebusayiti ku lulwo.',
  },
  // DRAFT — requires human review before release.
  sw: {
    checkerTitle: 'Angalia kiungo kabla ya kukifungua',
    greenKicker: 'Kiungo cha shule kilichoidhinishwa',
    greenHeading: 'Salama kuendelea',
    greenMessage: 'Kiungo hiki kinalingana na mahali shule yako ilikubali.',
    continueAction: 'Endelea darasani',
    blockedKicker: 'Kimezuiwa na TryFirst',
    blockedHeading: 'Si salama kuendelea',
    blockedMessage: 'Kiungo hiki kinaenda mahali pengine. Usilipe au kuweka nenosiri lako.',
    goBackAction: 'Rudi',
    reportAction: 'Ripoti kiungo',
    uncertainKicker: 'Ushahidi hautoshi',
    uncertainHeading: 'Hatukuweza kuthibitisha kiungo hiki',
    uncertainMessage: 'Omba mwalimu wako kiungo kipya kabla ya kushiriki taarifa zozote.',
    tryAgainAction: 'Jaribu tena',
    expiredHeading: 'Kiungo hiki kimeisha muda',
    expiredMessage: 'Omba mwalimu wako ashiriki kiungo kipya.',
    privacyLine: 'TryFirst hukagua anwani pekee. Haikufungulii ukurasa.',
  },
};

export type LinkGuardLocale = keyof typeof LINK_GUARD_STRINGS;

export function linkGuardStrings(locale: string): LinkGuardStudentStrings {
  return LINK_GUARD_STRINGS[locale as LinkGuardLocale] ?? LINK_GUARD_STRINGS.en;
}
