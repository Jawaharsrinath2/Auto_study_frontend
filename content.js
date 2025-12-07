console.log("content.js loaded");

function extractFromWebpage() {
  const selectors = ["article", "main", "p", "h1", "h2", "h3"];
  let chunks = [];

  selectors.forEach(sel => {
    document.querySelectorAll(sel).forEach(el => {
      const t = (el.innerText || "").trim();
      if (t && t.split(" ").length > 5) {
        chunks.push(t);
      }
    });
  });

  let text = chunks.join("\n\n");
  if (!text || text.length < 100) {
    text = document.body.innerText || "";
  }
  return text;
}

function isProbablyPDF() {
  return (
    document.contentType === "application/pdf" ||
    window.location.href.toLowerCase().endsWith(".pdf")
  );
}

function extractFromPDF() {
  const text = document.body.innerText || "";
  return text;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "EXTRACT_CONTENT") {
    let title = document.title || "Untitled";
    let content = "";

    if (isProbablyPDF()) {
      console.log("Attempting PDF text extraction");
      content = extractFromPDF();
    } else {
      content = extractFromWebpage();
    }

    sendResponse({ title, content });
    return true;
  }
});
