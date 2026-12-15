import { shared } from "../shared-value";

/**
 * What the assistants page's live conversation tells its switchboard: how many
 * questions the visitor has sent, and whether an answer is on its way.
 */
export const talkAsked = shared(0);
export const talkBusy = shared(false);
