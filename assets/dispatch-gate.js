/* A template keeps even image requests inert. The wrapper alone runs before consent. */
P.askFirst(async () => {
  const piece = P.data.dispatches.find((d) => d.id === document.body.dataset.piece);
  const template = document.getElementById("work");
  const h = P.limit();
  if (!piece || h < piece.opens) {
    template.remove();
    document.querySelector(".site-foot").insertAdjacentHTML(
      "beforebegin",
      `<main class="wrap page-head held"><p class="sec-kick">Through ${
        P.esc(P.units[h].label)
      }</p><h1>This piece is still sealed.</h1><p class="lede">Your bookmark hasn’t moved. You can keep reading at your own pace.</p><p><a class="cta" href="../../dispatches.html">Available dispatches</a> <a class="cta ghost" href="../../journal.html?mode=read&at=${
        P.units[h].id
      }">Read along</a></p></main>`,
    );
    P.carry(h);
    return;
  }
  // The film players reserve numeric ?at for seconds. Use chapter on all work links.
  const url = new URL(location.href);
  if (P.units.some((u) => u.id === url.searchParams.get("at"))) {
    url.searchParams.set("chapter", url.searchParams.get("at"));
    url.searchParams.delete("at");
    history.replaceState(history.state, "", url);
  }
  const through = P.units[Math.min(h, piece.h)];
  document.body.dataset.horizon = through.id;
  document.title = piece.title + " · The Wade of Kings";
  const content = template.content;
  const scripts = [...content.querySelectorAll("script")];
  scripts.forEach((s) => s.remove());
  template.replaceWith(content);
  document.querySelectorAll(".page-head .stamp").forEach((n) => n.textContent = through.short);
  P.carry(h);
  for (const source of scripts) {
    const script = document.createElement("script");
    for (const a of source.attributes) script.setAttribute(a.name, a.value);
    script.async = false;
    // The legacy player warms its audio through requestIdleCallback. On file URLs
    // wait for its own Play handler instead. Local audio decoding can block the UI.
    const localFilm = piece.id === "004" && location.protocol === "file:" && !script.src;
    script.textContent = localFilm
      ? "(function(requestIdleCallback){\n" + source.textContent + "\n})(()=>0);"
      : source.textContent;
    const loaded = script.src || script.type === "module"
      ? new Promise((resolve) => {
        script.onload = resolve;
        script.onerror = () => {
          document.querySelector("main")?.insertAdjacentHTML(
            "afterbegin",
            '<p role="alert">This piece could not load. <a href="../../dispatches.html">Return to Dispatches</a></p>',
          );
          resolve();
        };
      })
      : null;
    document.body.append(script);
    if (loaded) await loaded;
  }
  P.carry(h);
  const anchor = document.getElementById(location.hash.slice(1));
  if (anchor) anchor.scrollIntoView();
});
