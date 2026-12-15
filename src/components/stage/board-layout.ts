/**
 * Where things are on the face of the assistants page's switchboard, for a
 * board read from left to right: shared by the scene and by the flat drawing
 * that stands in for it. The face is 2.5 across and 1.24 up, about its middle.
 */
export const SOCKETS = {
  web: [-0.94, 0.3],
  whatsapp: [-0.94, 0],
  products: [-0.32, 0.3],
  prices: [-0.32, 0],
  policies: [-0.32, -0.3],
  person: [0.32, 0.17],
  closed: [0.32, -0.3],
  booking: [0.94, 0.3],
  crm: [0.94, 0],
  support: [0.94, -0.3],
} as const satisfies Record<string, [x: number, y: number]>;
export type Socket = keyof typeof SOCKETS;
export const SOCKET_NAMES = Object.keys(SOCKETS) as Socket[];

/** The middle of the counter's window. */
export const COUNTER = [-0.94, -0.33] as const;
/** The card stands over the three sockets for what the business knows. */
export const CARD_X = SOCKETS.products[0];
/** Beside the board, where the cord's free plug hangs until a question is asked. */
export const HANG_X = -1.41;
