// Optional admin-only drag-and-text homepage editor. Normal visitors receive read-only saved settings.
(async function () {
  const isEditor = new URLSearchParams(window.location.search).get("ui-editor") === "1";
  const settingsResponse = await fetch("/api/site-settings", { headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
  const config = settingsResponse?.uiEditor && typeof settingsResponse.uiEditor === "object" ? settingsResponse.uiEditor : null;

  function sectionKey(element) {
    if (element.matches(".welcome-banner")) return "welcome-banner";
    if (element.matches(".mtn-picks")) return "mtn-picks";
    if (element.matches("#homepage-more")) return "homepage-more";
    if (element.matches("footer")) return "footer";
    if (element.matches(".dashboard-header")) return "header";
    return "";
  }

  function keyForElement(element) {
    if (element.dataset.uiKey) return element.dataset.uiKey;
    const tag = element.tagName.toLowerCase();
    const className = typeof element.className === "string" ? element.className.trim().replace(/[^a-zA-Z0-9_-]+/g, "-") : "";
    const key = `${tag}-${className || "element"}-${Array.from(document.querySelectorAll(tag)).indexOf(element)}`;
    element.dataset.uiKey = key;
    return key;
  }

  document.querySelectorAll("h1,h2,h3,p,small,strong,em,summary,.network-name,.section-kicker,.category-bar__text,.mtn-pick__label,.mtn-pick__detail,.mtn-pick__cta,.welcome-foot,.trust-strip li,img").forEach((element) => {
    if (!element.closest("script,style")) keyForElement(element);
  });

  function applySavedSettings() {
    if (!config) return;
    const elements = config.elements || {};
    Object.entries(elements).forEach(([key, value]) => {
      const node = document.querySelector(`[data-ui-key="${CSS.escape(key)}"]`);
      if (!node) return;
      if (value.hidden) node.hidden = true;
      if (typeof value.text === "string") node.textContent = value.text;
      if (value.imageUrl && node.matches("img")) node.src = value.imageUrl;
    });

    const order = Array.isArray(config.sectionOrder) ? config.sectionOrder : [];
    const main = document.querySelector("main.dashboard-shell");
    if (main && order.length) {
      order.forEach((key) => {
        const section = Array.from(main.children).find((child) => sectionKey(child) === key);
        if (section) main.appendChild(section);
      });
    }
  }

  applySavedSettings();
  if (!isEditor) return;

  const style = document.createElement("style");
  style.textContent = `
    body.ui-editor-active [data-ui-key]{outline:1px dashed rgba(79,70,229,.55)!important;outline-offset:3px}
    body.ui-editor-active [data-ui-key]:hover{outline:2px solid #4f46e5!important}
    body.ui-editor-active [data-ui-section]{cursor:grab}
    body.ui-editor-active [data-ui-section].is-dragging{opacity:.55}
    .ui-editor-toolbar{position:fixed;z-index:9999;left:12px;right:12px;bottom:12px;display:flex;gap:8px;align-items:center;max-width:920px;margin:auto;padding:10px;border:1px solid #dfe5ec;border-radius:10px;background:#fff;color:#182840;box-shadow:0 12px 34px rgba(24,40,64,.24);font-family:Arial,sans-serif}
    .ui-editor-toolbar button,.ui-editor-toolbar input{min-height:38px;border:1px solid #dfe5ec;border-radius:6px;font-family:inherit}
    .ui-editor-toolbar button{padding:0 12px;background:#182840;color:#fff;font-weight:800;cursor:pointer}
    .ui-editor-toolbar button.secondary{background:#edf1f5;color:#182840}
    .ui-editor-toolbar span{flex:1;font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @media(max-width:720px){.ui-editor-toolbar{flex-wrap:wrap}.ui-editor-toolbar span{width:100%}}
  `;
  document.head.appendChild(style);
  document.body.classList.add("ui-editor-active");

  const toolbar = document.createElement("div");
  toolbar.className = "ui-editor-toolbar";
  toolbar.innerHTML = `
    <span id="ui-editor-selected">Click text or an image to edit</span>
    <button type="button" class="secondary" id="ui-editor-hide">Hide</button>
    <button type="button" class="secondary" id="ui-editor-image">Change image</button>
    <input id="ui-editor-file" type="file" accept="image/*" hidden>
    <button type="button" class="secondary" id="ui-editor-reset">Reset</button>
    <button type="button" id="ui-editor-save">Save &amp; publish</button>`;
  document.body.appendChild(toolbar);

  let selected = null;
  const hiddenKeys = new Set();

  const textSelector = "h1,h2,h3,p,small,strong,em,summary,.network-name,.section-kicker,.category-bar__text,.mtn-pick__label,.mtn-pick__detail,.mtn-pick__cta,.welcome-foot,.trust-strip li";
  document.querySelectorAll(textSelector).forEach((element) => {
    if (element.closest("script,style")) return;
    const key = keyForElement(element);
    element.contentEditable = "true";
    element.spellcheck = true;
    if (config?.elements?.[key]?.hidden) {
      hiddenKeys.add(key);
      element.hidden = true;
    }
  });

  document.querySelectorAll("img").forEach((element) => {
    keyForElement(element);
  });

  const sections = [];
  const sectionElements = [
    document.querySelector(".dashboard-header"),
    document.querySelector(".welcome-banner"),
    document.querySelector(".mtn-picks"),
    document.querySelector("#homepage-more"),
    document.querySelector("footer")
  ].filter(Boolean);

  sectionElements.forEach((element) => {
    const key = sectionKey(element);
    if (!key) return;
    element.dataset.uiSection = key;
    element.draggable = true;
    sections.push(element);
  });

  document.addEventListener("pointerdown", (event) => {
    const node = event.target.closest("[data-ui-key]");
    if (!node) return;
    selected = node;
    document.getElementById("ui-editor-selected").textContent = node.matches("img") ? `Selected image: ${keyForElement(node)}` : `Selected text: ${node.textContent.trim().slice(0,70) || keyForElement(node)}`;
  });

  let dragged = null;
  sections.forEach((section) => {
    section.addEventListener("dragstart", () => { dragged = section; section.classList.add("is-dragging"); });
    section.addEventListener("dragend", () => { dragged = null; section.classList.remove("is-dragging"); });
  });

  document.querySelector("main.dashboard-shell")?.addEventListener("dragover", (event) => {
    if (!dragged) return;
    event.preventDefault();
    const main = event.currentTarget;
    const after = Array.from(main.children).filter((child) => child !== dragged).find((child) => event.clientY <= child.getBoundingClientRect().top + child.offsetHeight / 2);
    if (after) main.insertBefore(dragged, after);
    else main.appendChild(dragged);
  });

  document.getElementById("ui-editor-hide").addEventListener("click", () => {
    if (!selected) return;
    const key = keyForElement(selected);
    if (selected.hidden) {
      selected.hidden = false;
      hiddenKeys.delete(key);
    } else {
      selected.hidden = true;
      hiddenKeys.add(key);
    }
  });

  const fileInput = document.getElementById("ui-editor-file");
  document.getElementById("ui-editor-image").addEventListener("click", () => {
    if (!selected?.matches("img")) {
      document.getElementById("ui-editor-selected").textContent = "Select an image first";
      return;
    }
    fileInput.click();
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file || !selected?.matches("img")) return;
    if (file.size > 2.5 * 1024 * 1024) {
      alert("Choose an image smaller than 2.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { selected.src = reader.result; };
    reader.readAsDataURL(file);
  });

  document.getElementById("ui-editor-reset").addEventListener("click", () => {
    if (!confirm("Reset every saved homepage interface edit?")) return;
    saveConfig(null);
  });

  async function saveConfig(editorConfig) {
    try {
      const current = await fetch("/api/admin/settings", { headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
      if (!editorConfig) {
        editorConfig = null;
      } else {
        const elements = {};
        document.querySelectorAll("[data-ui-key]").forEach((element) => {
          const key = keyForElement(element);
          const value = {};
          if (hiddenKeys.has(key) || element.hidden) value.hidden = true;
          if (element.matches("img") && element.src.startsWith("data:")) value.imageUrl = element.src;
          if (!element.matches("img") && !element.hidden) value.text = element.textContent;
          if (value.hidden || value.imageUrl || value.text !== undefined) elements[key] = value;
        });
        editorConfig.elements = elements;
      }
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...current, uiEditor: editorConfig })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not save interface edits.");
      alert(editorConfig ? "Homepage interface saved and published." : "Homepage interface reset.");
      if (!editorConfig) window.location.reload();
    } catch (error) {
      alert(error.message);
    }
  }

  document.getElementById("ui-editor-save").addEventListener("click", () => {
    const main = document.querySelector("main.dashboard-shell");
    const sectionOrder = main ? Array.from(main.children).map(sectionKey).filter(Boolean) : [];
    saveConfig({ sectionOrder });
  });
})();
