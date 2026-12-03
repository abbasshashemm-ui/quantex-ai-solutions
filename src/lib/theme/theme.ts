/**
 * The site has one look: charcoal, chrome and black. There is no light theme
 * and no toggle; the stylesheet's dark tokens are the only ones in use.
 */

/** The page colour, also used for the browser's address bar. */
export const THEME_COLOR = "#161616";

/**
 * Runs in the document head before first paint. It marks the page as having
 * JavaScript (the home page story pins its stage only then) and sets the
 * theme attribute the stylesheet keys on.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add("js");d.setAttribute("data-theme","dark")})();`;
