// A quick flash of the loading screen when the view switches (entering or leaving the Pet Store). It covers the
// scene swap straight away, holds for a moment, then fades out: callers switch scenes right after calling it.
let el: HTMLElement | null = null;
let timer = 0;

export function flashLoader(text: string, hold = 320) {
  // the first-load screen is still up: nothing to add
  if (!el && document.getElementById("loader")) return;
  clearTimeout(timer);
  if (!el) {
    el = document.createElement("div");
    el.id = "loader";
    el.setAttribute("aria-label", "Loading");
    el.innerHTML = `<span></span><div class="bubbles"><i></i><i></i><i></i></div>`;
    document.body.appendChild(el);
  }
  el.querySelector("span")!.textContent = text;
  el.style.transition = "none"; // opaque at once, so the swap underneath is never seen
  el.classList.remove("done");
  const mine = el;
  timer = window.setTimeout(() => {
    mine.style.transition = "opacity 0.35s ease";
    mine.classList.add("done");
    timer = window.setTimeout(() => {
      mine.remove();
      if (el === mine) el = null;
    }, 400);
  }, hold);
}
