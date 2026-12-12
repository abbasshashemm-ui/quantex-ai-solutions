/**
 * The site has one look: charcoal, chrome and black. There is no light theme
 * and no toggle; the stylesheet's dark tokens are the only ones in use.
 */

/** The page colour, also used for the browser's address bar. */
export const THEME_COLOR = "#161616";

/** Local storage key: "1" once the guides tower has run in this browser. */
export const GL_MEMO = "qx-gl";

/**
 * Runs in the document head before first paint. It marks the page as having
 * JavaScript (the home page story pins its stage only then), sets the theme
 * attribute the stylesheet keys on, and marks a browser that ran the guides
 * tower on its last visit (`gl`), so the tower's place is held from the start.
 * The hold lasts four seconds unless the tower confirms it is coming
 * (`data-tower`): a late or lost bundle gets the plain guides list back.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add("js");d.setAttribute("data-theme","dark");try{localStorage.getItem("${GL_MEMO}")==="1"&&(d.classList.add("gl"),setTimeout(function(){d.dataset.tower!=="1"&&d.classList.remove("gl")},4000))}catch(e){}})();`;
