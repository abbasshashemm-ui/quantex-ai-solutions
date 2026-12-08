import { Shape } from "three";

/**
 * The hook of a serif question mark, drawn for a mark one unit tall whose dot stands on
 * y = 0 under a stem on x = 0: a ball terminal, a hairline over the top that swells down
 * the right of the bowl, a neck, and a stem cut square. Strokes are never thinner than 0.045.
 */
export function questionGlyph(): Shape {
  /** How far a control point stands off to draw a quarter circle with one curve. */
  const K = 0.5523;
  const ball = { x: -0.108, y: 0.762, r: 0.064 };

  const hook = new Shape();
  // Up the right of the stem and out along the underside of the bowl.
  hook.moveTo(0.035, 0.262);
  hook.lineTo(0.033, 0.34);
  hook.bezierCurveTo(0.032, 0.39, 0.04, 0.42, 0.062, 0.452);
  hook.bezierCurveTo(0.092, 0.52, 0.236, 0.57, 0.236, 0.752);
  // Over the top, thinning, and down to the ball.
  hook.bezierCurveTo(0.236, 0.9, 0.15, 1, 0.022, 1);
  hook.bezierCurveTo(-0.08, 1, ball.x - ball.r, 0.92, ball.x - ball.r, ball.y);
  // Round the ball to where the hairline leaves it.
  hook.bezierCurveTo(ball.x - ball.r, ball.y - ball.r * K, ball.x - ball.r * K, ball.y - ball.r, ball.x, ball.y - ball.r);
  hook.bezierCurveTo(ball.x + ball.r * K, ball.y - ball.r, ball.x + ball.r, ball.y - ball.r * K, ball.x + ball.r, ball.y);
  hook.bezierCurveTo(ball.x + ball.r, ball.y + 0.028, ball.x + ball.r * 0.86, ball.y + 0.05, ball.x + ball.r * 0.62, ball.y + 0.064);
  // The inside of the bowl: up the hairline, down the thick of it, in to the neck.
  hook.bezierCurveTo(-0.052, 0.9, -0.024, 0.952, 0.022, 0.952);
  hook.bezierCurveTo(0.088, 0.952, 0.118, 0.87, 0.118, 0.76);
  hook.bezierCurveTo(0.118, 0.61, -0.036, 0.6, -0.036, 0.42);
  // Down the left of the stem, which widens a little to its foot.
  hook.bezierCurveTo(-0.036, 0.39, -0.035, 0.36, -0.035, 0.34);
  hook.lineTo(-0.037, 0.262);
  hook.closePath();
  return hook;
}
