const STORAGE_KEY = "markdown-editor-content";
const THEME_KEY = "markdown-editor-theme";
const STATUS_DELAY = 800;

const editor = document.getElementById("editor");
const preview = document.getElementById("preview");
const wordCount = document.getElementById("wordCount");
const charCount = document.getElementById("charCount");
const statusText = document.getElementById("statusText");
const themeToggle = document.getElementById("themeToggle");
const downloadBtn = document.getElementById("downloadBtn");
const copyHtmlBtn = document.getElementById("copyHtmlBtn");
const clearBtn = document.getElementById("clearBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const splitToggle = document.getElementById("splitToggle");
const app = document.getElementById("app");

let statusTimeout = null;

const defaultMarkdown = `# Modern Markdown Editor

Welcome to your new Markdown workspace. Try:

- **Bold** and *italic*
- \`Inline code\`
- > Blockquotes
- \`\`\`js\nconsole.log("Hello");\n\`\`\`

| Feature | Status |
| --- | --- |
| Live preview | Ready |
| Auto-save | Ready |
`;

function setStatus(message) {
  statusText.textContent = message;
  if (statusTimeout) {
    clearTimeout(statusTimeout);
  }
  statusTimeout = setTimeout(() => {
    statusText.textContent = "All changes saved";
  }, STATUS_DELAY);
}

function renderMarkdown() {
  const html = editor.innerHTML;
  preview.innerHTML = html;
  updateCounts(editor.textContent || "");
  localStorage.setItem(STORAGE_KEY, html);
  setStatus("Saved");
}

function updateCounts(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  wordCount.textContent = words.length.toString();
  charCount.textContent = text.length.toString();
}

function insertHtmlAtCursor(html) {
  editor.focus();
  document.execCommand("insertHTML", false, html);
  renderMarkdown();
}

function runCommand(command, value = null) {
  editor.focus();
  document.execCommand(command, false, value);
  renderMarkdown();
}

function escapeTableCell(text) {
  return text.replace(/\|/g, "\\|").trim();
}

function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");

  function walkChildren(node) {
    return Array.from(node.childNodes)
      .map((child) => walk(child))
      .join("");
  }

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }
    const tag = node.tagName.toLowerCase();
    switch (tag) {
      case "strong":
      case "b":
        return `**${walkChildren(node)}**`;
      case "em":
      case "i":
        return `*${walkChildren(node)}*`;
      case "del":
      case "s":
      case "strike":
        return `~~${walkChildren(node)}~~`;
      case "code":
        return node.parentElement?.tagName.toLowerCase() === "pre"
          ? node.textContent || ""
          : `\`${node.textContent || ""}\``;
      case "pre":
        return `\n\n\`\`\`\n${node.textContent || ""}\n\`\`\`\n\n`;
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6": {
        const level = Number(tag[1]);
        return `\n\n${"#".repeat(level)} ${walkChildren(node).trim()}\n\n`;
      }
      case "p":
      case "div":
        return `\n\n${walkChildren(node).trim()}\n\n`;
      case "blockquote": {
        const text = walkChildren(node).trim().split("\n").map((line) => `> ${line}`).join("\n");
        return `\n\n${text}\n\n`;
      }
      case "ul": {
        const items = Array.from(node.children)
          .filter((child) => child.tagName.toLowerCase() === "li")
          .map((li) => `- ${walkChildren(li).trim()}`)
          .join("\n");
        return `\n\n${items}\n\n`;
      }
      case "ol": {
        let index = 1;
        const items = Array.from(node.children)
          .filter((child) => child.tagName.toLowerCase() === "li")
          .map((li) => `${index++}. ${walkChildren(li).trim()}`)
          .join("\n");
        return `\n\n${items}\n\n`;
      }
      case "a": {
        const text = walkChildren(node).trim() || "link";
        const href = node.getAttribute("href") || "";
        return `[${text}](${href})`;
      }
      case "img": {
        const alt = node.getAttribute("alt") || "image";
        const src = node.getAttribute("src") || "";
        return `![${alt}](${src})`;
      }
      case "hr":
        return "\n\n---\n\n";
      case "br":
        return "  \n";
      case "table": {
        const rows = Array.from(node.querySelectorAll("tr"));
        if (rows.length === 0) {
          return "";
        }
        const cellText = (cell) => escapeTableCell(cell.textContent || "");
        const headerCells = Array.from(rows[0].querySelectorAll("th,td")).map(cellText);
        const header = `| ${headerCells.join(" | ")} |`;
        const separator = `| ${headerCells.map(() => "---").join(" | ")} |`;
        const body = rows
          .slice(1)
          .map((row) => {
            const cells = Array.from(row.querySelectorAll("td,th")).map(cellText);
            return `| ${cells.join(" | ")} |`;
          })
          .join("\n");
        return `\n\n${[header, separator, body].filter(Boolean).join("\n")}\n\n`;
      }
      default:
        return walkChildren(node);
    }
  }

  return walkChildren(doc.body).replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function downloadMarkdown() {
  const markdown = htmlToMarkdown(editor.innerHTML);
  const blob = new Blob([markdown], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "document.md";
  anchor.click();
  URL.revokeObjectURL(url);
}

async function copyHtml() {
  try {
    await navigator.clipboard.writeText(preview.innerHTML);
    setStatus("HTML copied");
  } catch (error) {
    setStatus("Copy failed");
  }
}

function toggleTheme() {
  const isDark = document.body.getAttribute("data-theme") === "dark";
  const next = isDark ? "light" : "dark";
  document.body.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
}

function toggleFullscreen() {
  app.classList.toggle("fullscreen");
}

function toggleSplit() {
  document.body.classList.toggle("single-pane");
}

function clearEditor() {
  editor.innerHTML = "";
  renderMarkdown();
}

function applyToolbar() {
  document.getElementById("boldBtn").addEventListener("click", () => runCommand("bold"));
  document.getElementById("italicBtn").addEventListener("click", () => runCommand("italic"));
  document.getElementById("headingBtn").addEventListener("click", () => runCommand("formatBlock", "H2"));
  document.getElementById("linkBtn").addEventListener("click", () => {
    const url = window.prompt("Enter URL", "https://");
    if (url) {
      runCommand("createLink", url);
    }
  });
  document.getElementById("imageBtn").addEventListener("click", () => {
    const url = window.prompt("Enter image URL", "https://");
    if (url) {
      runCommand("insertImage", url);
    }
  });
  document.getElementById("codeBtn").addEventListener("click", () => insertHtmlAtCursor("<pre><code>code</code></pre>"));
  document.getElementById("quoteBtn").addEventListener("click", () => runCommand("formatBlock", "BLOCKQUOTE"));
  document.getElementById("listBtn").addEventListener("click", () => runCommand("insertUnorderedList"));
  document.getElementById("tableBtn").addEventListener("click", () =>
    insertHtmlAtCursor(
      "<table><tr><th>Header</th><th>Header</th></tr><tr><td>Cell</td><td>Cell</td></tr></table>"
    )
  );
}

function setupShortcuts() {
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey)) {
      return;
    }
    if (event.key.toLowerCase() === "b") {
      event.preventDefault();
      runCommand("bold");
    }
    if (event.key.toLowerCase() === "i") {
      event.preventDefault();
      runCommand("italic");
    }
  });
}

function loadTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  document.body.setAttribute("data-theme", stored || "light");
}

function loadContent() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    editor.innerHTML = stored.startsWith("<") ? stored : marked.parse(stored);
  } else {
    editor.innerHTML = marked.parse(defaultMarkdown);
  }
  renderMarkdown();
}

editor.addEventListener("input", renderMarkdown);

themeToggle.addEventListener("click", toggleTheme);
downloadBtn.addEventListener("click", downloadMarkdown);
copyHtmlBtn.addEventListener("click", copyHtml);
clearBtn.addEventListener("click", clearEditor);
fullscreenBtn.addEventListener("click", toggleFullscreen);
splitToggle.addEventListener("click", toggleSplit);

applyToolbar();
setupShortcuts();
loadTheme();
loadContent();
