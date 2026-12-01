// Nearly all spam on the submit-event form is invitations to academic
// conferences (20 of 20 spam entries in the review queue, 7 Sep to 26 Nov
// 2026). Only the title is checked: notes for a real parent event could
// mention a conference in passing.
const CONFERENCE_TITLE = /\b(conference|congress|summit)(e?s)?\b/i;

export function isConferenceTitle(title: string): boolean {
  return CONFERENCE_TITLE.test(title ?? "");
}
