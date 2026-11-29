// Print: choose "with my answers" or "blank", then print a clean Letter-size page
// (gold headings, pink lines, no glitter). Works on iPhone/iPad Safari and desktop.
let ctx = { openModal: () => {}, closeModal: () => {} };

export function mountPrint(context) {
  ctx = { ...ctx, ...context };
  window.addEventListener("afterprint", () => {
    const root = document.getElementById("print-root");
    if (root) root.innerHTML = "";
    document.body.classList.remove("printing");
  });
}

// opts: { title, parts: [["plan","Plan"],...] | null, build(blank, part) -> html }
export function openPrint(opts) {
  const fields = [
    { name: "mode", label: "What to print", type: "select", options: ["With my answers", "Blank, to fill in by hand"], value: "With my answers" }
  ];
  if (opts.parts) fields.push({ name: "part", label: "Which part", type: "select", options: opts.parts.map(p => p[1]), value: opts.defaultPart ? (opts.parts.find(p => p[0] === opts.defaultPart) || opts.parts[0])[1] : opts.parts[0][1] });
  if (opts.choices) fields.push({ name: "choice", label: opts.choices.label, type: "select", options: opts.choices.options.map(o => o[1]), value: opts.choices.options[0][1] });
  fields.push({ type: "note", label: "Prints on Letter paper with gold headings and pink lines. On iPhone/iPad, tap Print, or pinch out on the preview to save it as a PDF." });
  ctx.openModal({
    title: `Print ${opts.title}`,
    kicker: "PRINT",
    submitLabel: "Print",
    fields,
    onSubmit: values => {
      const blank = String(values.mode || "").startsWith("Blank");
      const part = opts.parts ? (opts.parts.find(p => p[1] === values.part) || opts.parts[0])[0] : null;
      const choice = opts.choices ? (opts.choices.options.find(o => o[1] === values.choice) || opts.choices.options[0])[0] : null;
      const html = opts.build(blank, part, choice);
      ctx.closeModal();
      printHtml(html);
    }
  });
}

export function printHtml(html) {
  let root = document.getElementById("print-root");
  if (!root) { root = document.createElement("div"); root.id = "print-root"; document.body.appendChild(root); }
  root.innerHTML = `<div class="pr-doc"><div class="pr-brand">✦ Mina HQ</div>${html}<footer class="pr-foot">Printed from Mina HQ · ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</footer></div>`;
  document.body.classList.add("printing");
  const imgs = [...root.querySelectorAll("img")];
  const ready = Promise.all(imgs.map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; setTimeout(r, 2500); })));
  ready.then(() => setTimeout(() => window.print(), 80));
}
