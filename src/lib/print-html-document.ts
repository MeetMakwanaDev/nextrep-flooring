"use client";

export function printHtmlDocument(html: string, onError?: () => void) {
  document.querySelector("[data-print-preview-overlay='true']")?.remove();

  const overlay = document.createElement("div");
  overlay.setAttribute("data-print-preview-overlay", "true");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Printable preview");
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.zIndex = "9999";
  overlay.style.display = "flex";
  overlay.style.alignItems = "center";
  overlay.style.justifyContent = "center";
  overlay.style.background = "rgba(15, 23, 42, 0.55)";
  overlay.style.padding = "24px";

  const shell = document.createElement("section");
  shell.style.width = "min(1100px, 96vw)";
  shell.style.height = "min(820px, 92vh)";
  shell.style.display = "flex";
  shell.style.flexDirection = "column";
  shell.style.background = "#ffffff";
  shell.style.border = "1px solid #d7dde8";
  shell.style.boxShadow = "0 24px 70px rgba(15, 23, 42, 0.28)";

  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.alignItems = "center";
  header.style.justifyContent = "space-between";
  header.style.gap = "12px";
  header.style.borderBottom = "1px solid #d7dde8";
  header.style.padding = "12px 14px";

  const title = document.createElement("div");
  title.textContent = "Printable Preview";
  title.style.font = "600 14px Arial, sans-serif";
  title.style.color = "#101828";
  title.style.letterSpacing = "0.02em";

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.gap = "8px";

  const printButton = document.createElement("button");
  printButton.type = "button";
  printButton.textContent = "Print / Save PDF";
  printButton.disabled = true;
  printButton.style.border = "1px solid #101828";
  printButton.style.background = "#101828";
  printButton.style.color = "#ffffff";
  printButton.style.padding = "8px 12px";
  printButton.style.font = "600 12px Arial, sans-serif";
  printButton.style.cursor = "wait";
  printButton.style.opacity = "0.65";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close";
  closeButton.style.border = "1px solid #d7dde8";
  closeButton.style.background = "#ffffff";
  closeButton.style.color = "#344054";
  closeButton.style.padding = "8px 12px";
  closeButton.style.font = "600 12px Arial, sans-serif";
  closeButton.style.cursor = "pointer";

  const frame = document.createElement("iframe");
  frame.title = "Printable document preview";
  frame.style.flex = "1";
  frame.style.width = "100%";
  frame.style.border = "0";

  actions.append(printButton, closeButton);
  header.append(title, actions);
  shell.append(header, frame);
  overlay.append(shell);
  document.body.appendChild(overlay);

  const frameWindow = frame.contentWindow;

  if (!frameWindow) {
    overlay.remove();
    onError?.();
    return false;
  }

  try {
    closeButton.addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) overlay.remove();
    });
    frame.addEventListener("load", () => {
      printButton.disabled = false;
      printButton.style.opacity = "1";
      printButton.style.cursor = "pointer";
    });
    printButton.addEventListener("click", () => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        onError?.();
      }
    });

    frame.srcdoc = html;
    closeButton.focus();
    return true;
  } catch {
    overlay.remove();
    onError?.();
    return false;
  }
}
