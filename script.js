const siteMarks = {
  Reddit: `<svg class="mark" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="5.6" cy="8" r="1" fill="currentColor"/><circle cx="10.4" cy="8" r="1" fill="currentColor"/><path d="M5.6 10.4 Q8 12 10.4 10.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>`,
  YouTube: `<svg class="mark" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3.5" width="13" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 6.2 L10.2 8 L7 9.8 Z" fill="currentColor"/></svg>`,
};

// "field" is the column name in ideas.csv. "on" columns show by default.
const columns = [
  { field: "Idea Name", label: "Idea", width: 240, on: true, locked: true },
  { field: "Category", label: "Category", width: 130, on: true },
  { field: "Core Concept", label: "Description", width: 340, on: true },
  { field: "Reported Revenue", label: "Revenue", width: 170, on: true },
  { field: "Revenue Period", label: "Period", width: 100, on: true },
  { field: "Startup Cost", label: "Startup cost", width: 130, on: true },
  { field: "First-Sale Barrier", label: "First sale", width: 110, on: true },
  { field: "All Source URLs", label: "Source", width: 200, on: true },
  { field: "First-Sale Friction", label: "What it takes", width: 300 },
  { field: "Validation & Warnings", label: "Warnings", width: 300 },
  { field: "Evidence", label: "Evidence", width: 130 },
  { field: "Source Count", label: "Sources", width: 90 },
  { field: "Mention Count", label: "Mentions", width: 100 },
  { field: "Engagement", label: "Engagement", width: 120 },
];
const columnsKey = "santrez_columns";
const libraryKey = "santrez_library";

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const categories = {
  services: { color: "#2f6fd0", icon: icon("M4 8.5h16v10H4zM9 8.5V6h6v2.5M4 13h16") },
  "digital product": { color: "#6b4fc0", icon: icon("M12 4v10M8 10.5l4 4 4-4M5 19h14") },
  local: { color: "#1f855a", icon: icon("M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.900 6.500 10.500 6.500 10.500zM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z") },
  ecommerce: { color: "#c2620c", icon: icon("M5.500 8.500h13l-1 11h-11zM9 8.500V7.500a3 3 0 0 1 6 0v1") },
  flipping: { color: "#0f7f96", icon: icon("M5 9h13M14.500 5.500L18 9M19 15H6M9.500 18.500L6 15") },
  content: { color: "#c43d4b", icon: icon("M8.500 5.500l10 6.500-10 6.500z") },
  freelance: { color: "#96700a", icon: icon("M5 19l1-4L16 5l3 3L9 18zM14 7l3 3") },
  other: { color: "#667080", icon: icon("M6 12h.01M12 12h.01M18 12h.01") },
};

const notReported = "Not reported";
const periods = { month: "Per month", year: "Per year", "one-time": "One-time" };

// Startup cost is free text, so ideas are grouped by the highest amount mentioned.
function costGroup(text) {
  if (!text) return notReported;
  const units = { k: 1e3, m: 1e6, million: 1e6, billion: 1e9 };
  const amounts = [...text.matchAll(/[$£€]\s?(\d[\d,]*(?:\.\d+)?)(?:\s*[-–‑]\s*[$£€]?(\d[\d,]*(?:\.\d+)?))?\s*(k\b|m\b|million|billion)?/gi)]
    .flatMap(([, low, high, unit]) => [low, high].filter(Boolean).map((n) => Number(n.replace(/,/g, "")) * (units[unit?.toLowerCase()] || 1)));
  if (text === "0") amounts.push(0);
  if (!amounts.length) return "No amount given";
  const top = Math.max(...amounts);
  if (top < 100) return "Under $100";
  if (top < 1000) return "$100–$999";
  if (top < 10000) return "$1,000–$9,999";
  return "$10,000 or more";
}

// Each filter turns an idea into one or more of its options.
const filters = [
  { key: "category", label: "Category", options: Object.keys(categories).map((name) => capital(name)), read: (idea) => [capital(idea.Category)] },
  { key: "first", label: "First sale", options: ["Days", "Weeks", "Months", "Slow", "Unknown"], read: (idea) => [capital(idea["First-Sale Barrier"])] },
  { key: "revenue", label: "Revenue", options: [...Object.values(periods), "Period not given", notReported], read: (idea) => {
    if (!idea["Reported Revenue"]) return [notReported];
    const found = split(idea["Revenue Period"], " · ").map((name) => periods[name]).filter(Boolean);
    return found.length ? found : ["Period not given"];
  } },
  { key: "cost", label: "Startup cost", options: ["Under $100", "$100–$999", "$1,000–$9,999", "$10,000 or more", "No amount given", notReported], read: (idea) => [costGroup(idea["Startup Cost"])] },
  { key: "evidence", label: "Evidence", options: ["Firsthand", "Promotional", "Not stated"], read: (idea) => (idea.Evidence ? split(idea.Evidence, " · ").map(capital) : ["Not stated"]) },
  { key: "source", label: "Source", options: ["Reddit", "YouTube"], read: (idea) => [...new Set(links(idea).map(siteName))] },
  { key: "posts", label: "Posts", options: ["1 post", "2 or more"], read: (idea) => [Number(idea["Source Count"]) > 1 ? "2 or more" : "1 post"] },
];

const byId = (id) => document.getElementById(id);
const scroller = byId("scroller");
const panel = byId("panel");
let ideas = [];
let loaded = false;
let selected = null;
let visible = loadColumns();
let library = loadLibrary();

// What the sheet shows, and what the search popup shows.
const emptySearch = () => ({ query: "", picks: Object.fromEntries(filters.map(({ key }) => [key, new Set()])) });
let sheetSearch = emptySearch();
let finderSearch = emptySearch();

function loadLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(libraryKey));
    if (Array.isArray(saved)) return new Set(saved);
  } catch (e) {}
  return new Set();
}

// Words match from their start, so "car" finds "cars" but not "discarded".
const searchable = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
function matcher(query) {
  const words = searchable(query).split(" ").filter(Boolean);
  return ({ text }) => words.every((word) => text.includes(` ${word}`));
}

function findIdeas({ query, picks }, skip) {
  const hasWords = matcher(query);
  return ideas.filter((idea) => hasWords(idea)
    && filters.every(({ key }) => key === skip || !picks[key].size || idea.facets[key].some((value) => picks[key].has(value))));
}

const isFiltered = ({ query, picks }) => Boolean(query.trim()) || filters.some(({ key }) => picks[key].size);
const number = (value) => value.toLocaleString("en-US");

function loadColumns() {
  try {
    const saved = JSON.parse(localStorage.getItem(columnsKey));
    if (Array.isArray(saved)) return new Set(saved);
  } catch (e) {}
  return new Set(columns.filter((column) => column.on).map((column) => column.field));
}

function saveColumns() {
  try {
    localStorage.setItem(columnsKey, JSON.stringify([...visible]));
  } catch (e) {}
}

function parseCsv(text) {
  const table = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const endCell = () => { row.push(cell); cell = ""; };
  const endRow = () => { endCell(); if (row.length > 1 || row[0]) table.push(row); row = []; };

  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  if (cell || row.length) endRow();

  const [header, ...body] = table;
  return body.map((values) => Object.fromEntries(header.map((name, i) => [name.trim(), (values[i] || "").trim()])));
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Leaves names such as "eBay" alone.
function capital(text) {
  return /^[a-z][A-Z]/.test(text) ? text : text.charAt(0).toUpperCase() + text.slice(1);
}
const split = (text, mark) => text.split(mark).map((part) => part.trim()).filter(Boolean);
const links = (idea) => split(idea["All Source URLs"], " | ").filter((url) => /^https?:\/\//.test(url));

function siteName(url) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (host.endsWith("reddit.com")) return "Reddit";
  if (host.endsWith("youtube.com") || host === "youtu.be") return "YouTube";
  return host;
}

// Reddit addresses contain the post's title. YouTube ones don't.
function postTitle(url) {
  const slug = new URL(url).pathname.match(/\/comments\/[^/]+\/([^/]+)/);
  return slug ? capital(decodeURIComponent(slug[1]).replace(/_/g, " ")) : "";
}

function siteLabel(name) {
  const node = make("span", "site");
  if (siteMarks[name]) node.innerHTML = siteMarks[name];
  node.append(name);
  return node;
}

function display(idea, field) {
  const value = idea[field] || "";
  if (field === "Reported Revenue") return split(value, " | ").join(", ");
  if (field === "Engagement" && value) return Number(value).toLocaleString("en-US");
  if (["Idea Name", "Category", "Core Concept", "Revenue Period", "First-Sale Barrier", "Evidence"].includes(field)) return capital(value);
  return value;
}

function renderRow(idea, shown) {
  const row = make("tr");
  row.dataset.id = idea.id;
  row.classList.toggle("is-on", idea === selected);
  for (const { field } of shown) {
    const cell = make("td");
    if (field === "Idea Name") {
      const button = make("button", "open", display(idea, field));
      button.type = "button";
      cell.append(button);
    } else if (field === "All Source URLs") {
      const sites = make("span", "sites");
      for (const name of new Set(links(idea).map(siteName))) sites.append(siteLabel(name));
      cell.append(sites);
    } else {
      cell.textContent = display(idea, field);
    }
    row.append(cell);
  }
  return row;
}

function render() {
  const shown = columns.filter((column) => column.locked || visible.has(column.field));
  const matches = findIdeas(sheetSearch);

  byId("grid").style.width = `${shown.reduce((sum, column) => sum + column.width, 0)}px`;
  byId("grid-cols").replaceChildren(...shown.map((column) => {
    const col = make("col");
    col.style.width = `${column.width}px`;
    return col;
  }));
  byId("grid-head").replaceChildren(...shown.map((column) => {
    const cell = make("th", "", column.label);
    cell.scope = "col";
    return cell;
  }));
  byId("grid-rows").replaceChildren(...matches.map((idea) => renderRow(idea, shown)));

  if (!loaded) return;
  byId("count").textContent = isFiltered(sheetSearch) ? `${number(matches.length)} of ${number(ideas.length)} ideas` : `${number(ideas.length)} ideas`;
  byId("empty").hidden = matches.length > 0;
  byId("empty").textContent = "No ideas match these filters.";
  renderFilters();
}

function mark(idea, on) {
  if (idea) byId("grid-rows").querySelector(`[data-id="${idea.id}"]`)?.classList.toggle("is-on", on);
}

function fact(label, content) {
  const node = make("div", "fact");
  node.append(make("dt", "", label));
  const value = make("dd");
  value.append(content || "Not reported");
  if (!content) value.className = "none";
  node.append(value);
  return node;
}

function section(title, items) {
  const node = make("section");
  node.append(make("h3", "", title));
  const list = make("ul");
  for (const item of items) {
    const entry = make("li");
    entry.append(item);
    list.append(entry);
  }
  node.append(list);
  return node;
}

function openPanel(idea, fromChat = false) {
  mark(selected, false);
  selected = idea;
  mark(idea, true);

  const title = make("h2", "", display(idea, "Idea Name"));
  title.id = "panel-title";
  const facts = make("dl");
  for (const { field, label } of columns) {
    if (["Idea Name", "Category", "Core Concept", "First-Sale Friction", "Validation & Warnings", "All Source URLs"].includes(field)) continue;
    facts.append(fact(label, display(idea, field)));
  }

  const body = [make("p", "panel-category", display(idea, "Category")), title, make("p", "panel-text", display(idea, "Core Concept")), facts];
  const friction = split(idea["First-Sale Friction"], " · ").map(capital);
  const warnings = split(idea["Validation & Warnings"], " · ").map(capital);
  if (friction.length) body.push(section("What it takes", friction));
  if (warnings.length) body.push(section("Warnings", warnings));
  const sources = links(idea).map((url) => {
    const link = make("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(siteLabel(siteName(url)), make("span", "post", postTitle(url) || "Watch video"));
    return link;
  });
  if (sources.length) {
    const node = section("Sources", sources);
    node.className = "sources";
    body.push(node);
  }

  if (fromChat) {
    const back = make("button", "back", "Back to answer");
    back.type = "button";
    back.addEventListener("click", showChat);
    body.unshift(back);
  }
  byId("panel-body").replaceChildren(...body);
  byId("panel-save").hidden = false;
  showSaved();
  panel.hidden = false;
  panel.scrollTop = 0;
  document.body.classList.add("has-panel");
}

function closePanel() {
  if (panel.hidden) return;
  const row = selected && byId("grid-rows").querySelector(`[data-id="${selected.id}"]`);
  const hadFocus = panel.contains(document.activeElement);
  mark(selected, false);
  selected = null;
  panel.hidden = true;
  document.body.classList.remove("has-panel");
  if (hadFocus) row?.querySelector(".open").focus({ preventScroll: true });
}

byId("grid-rows").addEventListener("click", (event) => {
  const row = event.target.closest("tr");
  if (!row) return;
  openPanel(ideas[row.dataset.id]);
  // A click made with the keyboard has no detail count.
  if (event.detail === 0) byId("panel-close").focus();
});
byId("panel-close").addEventListener("click", closePanel);

function showSaved() {
  const saved = library.has(selected.key);
  byId("panel-save").textContent = saved ? "Saved" : "Save";
  byId("panel-save").setAttribute("aria-pressed", String(saved));
}

byId("panel-save").addEventListener("click", () => {
  if (!library.delete(selected.key)) library.add(selected.key);
  try {
    localStorage.setItem(libraryKey, JSON.stringify([...library]));
  } catch (e) {}
  showSaved();
});

function checkbox(text, checked, onChange, count) {
  const label = make("label");
  const box = make("input");
  box.type = "checkbox";
  box.checked = checked;
  box.addEventListener("change", () => onChange(box.checked));
  label.append(box, make("span", "", text));
  if (count !== undefined) label.append(make("span", "tally", number(count)));
  return label;
}

for (const column of columns) {
  const label = checkbox(column.label, column.locked || visible.has(column.field), (on) => {
    if (on) visible.add(column.field);
    else visible.delete(column.field);
    saveColumns();
    render();
  });
  label.querySelector("input").disabled = Boolean(column.locked);
  byId("columns-menu").append(label);
}

// Menus are native popovers, so they close on Escape or an outside click.
function placeMenu(menu, button) {
  menu.addEventListener("toggle", (event) => {
    if (event.newState !== "open") return;
    const box = button.getBoundingClientRect();
    const left = Math.min(box.left, innerWidth - menu.offsetWidth - 12);
    const below = innerHeight - box.bottom - 18;
    const above = box.top - 18;
    const up = below < 240 && above > below;
    menu.style.maxHeight = `${Math.min(460, up ? above : below)}px`;
    menu.style.left = `${Math.max(12, left)}px`;
    menu.style.top = up ? `${box.top - 6 - menu.offsetHeight}px` : `${box.bottom + 6}px`;
  });
}
placeMenu(byId("columns-menu"), byId("columns-button"));

function closeMenus() {
  for (const menu of document.querySelectorAll(".menu:popover-open")) menu.hidePopover();
}
addEventListener("scroll", closeMenus, { passive: true });
addEventListener("resize", closeMenus);

function optionList(filter, search, onChange) {
  const pool = findIdeas(search, filter.key);
  return filter.options.map((option) => checkbox(option, search.picks[filter.key].has(option), (on) => {
    if (on) search.picks[filter.key].add(option);
    else search.picks[filter.key].delete(option);
    onChange();
  }, pool.filter((idea) => idea.facets[filter.key].includes(option)).length));
}

// Redraws a menu's options without losing the keyboard position.
function fillMenu(menu, nodes) {
  const at = [...menu.querySelectorAll("input")].indexOf(document.activeElement);
  menu.replaceChildren(...nodes);
  if (at >= 0) menu.querySelectorAll("input")[at]?.focus({ preventScroll: true });
}

const queryButton = make("button", "pill is-set");
const clearButton = make("button", "pill is-plain", "Clear");
queryButton.type = clearButton.type = "button";
queryButton.addEventListener("click", () => {
  sheetSearch.query = "";
  refreshSheet();
});
clearButton.addEventListener("click", () => {
  sheetSearch = emptySearch();
  refreshSheet();
});

for (const filter of filters) {
  filter.button = make("button", "pill has-arrow");
  filter.button.type = "button";
  filter.menu = make("div", "menu");
  filter.menu.id = `filter-${filter.key}`;
  filter.menu.popover = "auto";
  filter.menu.setAttribute("role", "group");
  filter.menu.setAttribute("aria-label", filter.label);
  filter.button.setAttribute("popovertarget", filter.menu.id);
  document.body.append(filter.menu);
  placeMenu(filter.menu, filter.button);
}
byId("filters").append(queryButton, ...filters.map((filter) => filter.button), clearButton);

function renderFilters() {
  const query = sheetSearch.query.trim();
  queryButton.hidden = !query;
  queryButton.textContent = `“${query}” ×`;
  queryButton.setAttribute("aria-label", `Remove search “${query}”`);
  clearButton.hidden = !isFiltered(sheetSearch);
  for (const filter of filters) {
    const picked = filter.options.filter((option) => sheetSearch.picks[filter.key].has(option));
    filter.button.textContent = picked.length ? `${filter.label}: ${picked[0]}${picked.length > 1 ? ` +${picked.length - 1}` : ""}` : filter.label;
    filter.button.classList.toggle("is-set", picked.length > 0);
    fillMenu(filter.menu, optionList(filter, sheetSearch, refreshSheet));
  }
}

function refreshSheet() {
  scroller.scrollTop = 0;
  render();
}

// ---- Search popup and library

const finder = byId("finder");
const finderInput = byId("finder-input");
const finderResults = byId("finder-results");
const finderMenu = byId("finder-menu");
const finderMore = byId("finder-more");
const tabs = { ideas: "Ideas", posts: "Source posts", library: "Library" };
const pageSize = 50;
let tab = "ideas";
let postSite = "All";
let posts = [];
let results = [];
let drawn = 0;
placeMenu(finderMenu, finderMore);

for (const [name, label] of Object.entries(tabs)) {
  const button = make("button", "tab", label);
  button.type = "button";
  button.dataset.tab = name;
  button.addEventListener("click", () => {
    tab = name;
    renderFinder();
  });
  byId("finder-tabs").append(button);
}

function openFinder(name) {
  tab = name;
  closeMenus();
  finder.showModal();
  renderFinder();
}

function siteBadge(name, extra) {
  const node = make("span", "result-site", name);
  if (extra > 0) node.append(make("span", "result-extra", `+${extra}`));
  const badge = make("span", `site-badge is-${name.toLowerCase()}`);
  if (siteMarks[name]) badge.innerHTML = siteMarks[name];
  node.append(badge);
  return node;
}

function resultText(title, detail, tag) {
  const text = make("span", "result-text");
  const line = make("span", "result-line");
  line.append(make("span", "result-detail", detail));
  if (tag) line.append(make("span", "tag", tag));
  text.append(make("span", "result-title", title), line);
  return text;
}

function categoryBadge(idea) {
  const style = categories[idea.Category] || categories.other;
  const badge = make("span", "category-badge");
  badge.style.background = style.color;
  badge.innerHTML = style.icon;
  return badge;
}

function ideaResult(idea) {
  const node = make("button", "result");
  node.type = "button";
  const urls = links(idea);
  node.append(categoryBadge(idea), resultText(display(idea, "Idea Name"), display(idea, "Core Concept"), idea.Category));
  if (urls.length) node.append(siteBadge(siteName(urls[0]), urls.length - 1));
  node.addEventListener("click", () => {
    finder.close();
    openPanel(idea);
    const row = byId("grid-rows").querySelector(`[data-id="${idea.id}"]`);
    if (row) scroller.scrollTop = row.offsetTop - scroller.clientHeight / 2;
    byId("panel-close").focus();
  });
  return node;
}

function postResult(post) {
  const node = make("a", "result");
  node.href = post.url;
  node.target = "_blank";
  node.rel = "noopener noreferrer";
  const count = `${post.ideas.length} ${post.ideas.length === 1 ? "idea" : "ideas"}`;
  node.append(categoryBadge(post.ideas[0]), resultText(post.title, post.names, count), siteBadge(post.site, 0));
  return node;
}

function buildPosts() {
  const byUrl = new Map();
  for (const idea of ideas) {
    for (const url of links(idea)) {
      if (!byUrl.has(url)) byUrl.set(url, { url, site: siteName(url), ideas: [] });
      byUrl.get(url).ideas.push(idea);
    }
  }
  posts = [...byUrl.values()].map((post) => {
    post.names = post.ideas.map((idea) => display(idea, "Idea Name")).join(", ");
    post.title = postTitle(post.url) || `Video on ${display(post.ideas[0], "Idea Name")}`;
    post.text = searchable(`${post.title} ${post.names}`);
    return post;
  }).sort((a, b) => b.ideas.length - a.ideas.length);
}

function chip(label, on, onClick) {
  const node = make("button", "chip", label);
  node.type = "button";
  node.setAttribute("aria-pressed", String(on));
  node.addEventListener("click", () => {
    onClick();
    renderFinder();
    [...byId("finder-chips").children].find((other) => other.textContent === label)?.focus({ preventScroll: true });
  });
  return node;
}

function renderFinder() {
  const { picks } = finderSearch;
  const query = finderSearch.query.trim().toLowerCase();
  const inPosts = tab === "posts";
  for (const button of byId("finder-tabs").children) button.setAttribute("aria-pressed", String(button.dataset.tab === tab));

  if (inPosts) {
    byId("finder-chips").replaceChildren(...["All", "Reddit", "YouTube"].map((name) => chip(name, postSite === name, () => { postSite = name; })));
    const hasWords = matcher(query);
    results = posts.filter((post) => (postSite === "All" || post.site === postSite) && hasWords(post));
  } else {
    const [category, ...others] = filters;
    byId("finder-chips").replaceChildren(
      chip("All", !picks.category.size, () => picks.category.clear()),
      ...category.options.map((name) => chip(name, picks.category.has(name), () => { picks.category = new Set([name]); })),
    );
    const more = others.reduce((sum, { key }) => sum + picks[key].size, 0);
    finderMore.textContent = more ? `More (${more})` : "More";
    finderMore.setAttribute("aria-pressed", String(more > 0));
    fillMenu(finderMenu, others.flatMap((filter) => [make("h3", "", filter.label), ...optionList(filter, finderSearch, renderFinder)]));

    // Ideas with the words in their name come first.
    const rank = (idea) => {
      const at = searchable(idea["Idea Name"]).indexOf(searchable(query));
      return at === 0 ? 0 : at > 0 ? 1 : 2;
    };
    results = findIdeas(finderSearch).filter((idea) => tab === "ideas" || library.has(idea.key));
    if (query) results.sort((a, b) => rank(a) - rank(b));
  }

  finderMore.hidden = inPosts;
  byId("finder-clear").hidden = !(inPosts ? query || postSite !== "All" : isFiltered(finderSearch));
  byId("finder-apply").hidden = tab !== "ideas" || !results.length;
  byId("finder-count").textContent = `${number(results.length)} ${inPosts ? "post" : "idea"}${results.length === 1 ? "" : "s"}`;
  drawn = 0;
  finderResults.replaceChildren();
  finderResults.scrollTop = 0;
  if (results.length) drawMore();
  else finderResults.append(make("p", "empty", emptyText()));
}

function emptyText() {
  if (!loaded) return "Ideas aren’t loaded.";
  if (tab === "library" && !library.size) return "Your library is empty. Open an idea and choose Save to keep it here.";
  return "Nothing matches. Try another word or clear the filters.";
}

function drawMore() {
  const next = results.slice(drawn, drawn + pageSize);
  drawn += next.length;
  finderResults.append(...next.map(tab === "posts" ? postResult : ideaResult));
}

finderResults.addEventListener("scroll", () => {
  if (drawn < results.length && finderResults.scrollTop + finderResults.clientHeight > finderResults.scrollHeight - 600) drawMore();
}, { passive: true });
finderInput.addEventListener("input", () => {
  finderSearch.query = finderInput.value;
  renderFinder();
});
byId("finder-clear").addEventListener("click", () => {
  finderSearch = emptySearch();
  postSite = "All";
  finderInput.value = "";
  renderFinder();
  finderInput.focus();
});
byId("finder-close").addEventListener("click", () => finder.close());
finder.addEventListener("click", (event) => {
  if (event.target === finder) finder.close();
});
byId("finder-apply").addEventListener("click", () => {
  sheetSearch = {
    query: finderSearch.query,
    picks: Object.fromEntries(filters.map(({ key }) => [key, new Set(finderSearch.picks[key])])),
  };
  finder.close();
  closePanel();
  refreshSheet();
  scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
});

// ---- Ask AI

const askBars = [byId("hero-ask"), byId("nav-ask")];
const fileInput = byId("ask-files");
let askFiles = [];

let chat = [];
let asking = false;
const readable = /\.(txt|md|csv|tsv|json|html?|xml|ya?ml|log|rtf)$/i;
const maxFileText = 20000;
const noServer = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "Ask AI couldn’t be reached. Check that server.py is running."
  : "Ask AI isn’t available here yet.";

// Sends one question to server.py, which holds the key and calls the AI.
async function sendTurn(turn) {
  turn.error = "";
  asking = true;
  showChat();
  renderAsk(askBars[0].querySelector(".ask-input").value);
  try {
    const response = await fetch("api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: turn.question,
        files: turn.files,
        history: chat.filter((item) => item.answer).map(({ question, answer }) => ({ question, answer })),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) turn.answer = data.answer;
    else turn.error = data.error || noServer;
  } catch (error) {
    turn.error = noServer;
  }
  asking = false;
  renderAsk(askBars[0].querySelector(".ask-input").value);
  // Leave the panel alone if the person has closed it or opened an idea.
  if (chat.includes(turn) && !panel.hidden && !selected) showChat();
}

// Turns **bold** and [#12] idea references into elements.
function richText(text) {
  return text.split(/(\*\*.+?\*\*|\[#\d+\])/).filter(Boolean).map((part) => {
    const reference = part.match(/^\[#(\d+)\]$/);
    if (reference) {
      const idea = ideas[reference[1]];
      if (!idea) return "";
      const link = make("button", "idea-link", display(idea, "Idea Name"));
      link.type = "button";
      link.addEventListener("click", () => {
        openPanel(idea, true);
        byId("panel-body").querySelector(".back").focus();
      });
      return link;
    }
    if (/^\*\*.+\*\*$/.test(part)) {
      const bold = make("strong");
      bold.append(...richText(part.slice(2, -2)));
      return bold;
    }
    return part;
  });
}

function answerNodes(answer) {
  const nodes = [];
  for (const line of answer.split("\n").map((text) => text.trim()).filter(Boolean)) {
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)/);
    if (!bullet) {
      const text = make("p");
      text.append(...richText(line));
      nodes.push(text);
      continue;
    }
    if (nodes.at(-1)?.tagName !== "UL") nodes.push(make("ul"));
    const item = make("li");
    item.append(...richText(bullet[1]));
    nodes.at(-1).append(item);
  }
  return nodes;
}

function showChat() {
  mark(selected, false);
  selected = null;
  const title = make("h2", "", "Ask AI");
  title.id = "panel-title";
  const reset = make("button", "back", "New chat");
  reset.type = "button";
  reset.addEventListener("click", () => {
    chat = [];
    closePanel();
  });

  const turns = chat.map((turn) => {
    const node = make("section", "turn");
    node.append(make("p", "turn-question", turn.question || "About the attached files"));
    if (turn.files.length) node.append(make("p", "turn-files", turn.files.map((file) => file.name).join(", ")));
    const reply = make("div", "turn-answer");
    reply.setAttribute("role", "status");
    if (turn.answer) reply.append(...answerNodes(turn.answer));
    else if (turn.error) {
      const retry = make("button", "pill", "Try again");
      retry.type = "button";
      retry.disabled = asking;
      retry.addEventListener("click", () => { if (!asking) sendTurn(turn); });
      reply.append(make("p", "", turn.error), retry);
    } else reply.append(make("p", "thinking", "Looking through the ideas…"));
    node.append(reply);
    return node;
  });

  byId("panel-save").hidden = true;
  byId("panel-body").replaceChildren(reset, title, ...turns);
  panel.hidden = false;
  document.body.classList.add("has-panel");
  turns.at(-1)?.scrollIntoView({ block: "nearest" });
}

// Reads attachments as text. Returns an error message if one can't be used.
async function readFiles() {
  const files = [];
  for (const file of askFiles) {
    if (!readable.test(file.name)) return { error: `“${file.name}” can’t be read yet. Attach a text file such as TXT, MD, CSV or JSON.` };
    files.push({ name: file.name, text: (await file.slice(0, maxFileText * 4).text()).slice(0, maxFileText) });
  }
  return { files };
}

function renderAsk(text, from) {
  for (const bar of askBars) {
    const input = bar.querySelector(".ask-input");
    if (input !== from) input.value = text;
    bar.querySelector(".ask-send").disabled = asking || (!text.trim() && !askFiles.length);
    const file = bar.querySelector(".ask-file");
    file.hidden = !askFiles.length;
    if (askFiles.length) {
      const name = askFiles.length === 1 ? askFiles[0].name : `${askFiles.length} files`;
      file.replaceChildren(make("span", "", name), "×");
      file.setAttribute("aria-label", `Remove ${name}`);
      file.title = askFiles.map((item) => item.name).join("\n");
    }
    bar.querySelector(".ask-note").hidden = true;
  }
}

for (const bar of askBars) {
  bar.append(byId("ask-template").content.cloneNode(true));
  const input = bar.querySelector(".ask-input");
  const note = bar.querySelector(".ask-note");
  input.addEventListener("input", () => renderAsk(input.value, input));
  bar.querySelector(".ask-attach").addEventListener("click", () => fileInput.click());
  bar.querySelector(".ask-file").addEventListener("click", () => {
    askFiles = [];
    renderAsk(input.value);
    input.focus();
  });
  bar.querySelector(".ask-box").addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (asking || (!question && !askFiles.length)) return;
    asking = true;
    const { files, error } = await readFiles();
    asking = false;
    if (error) {
      note.textContent = error;
      note.hidden = false;
      return;
    }
    askFiles = [];
    const turn = { question, files, answer: "", error: "" };
    chat.push(turn);
    renderAsk("");
    sendTurn(turn);
  });
  for (const button of bar.querySelectorAll("[data-open]")) {
    button.addEventListener("click", () => openFinder(button.dataset.open));
  }
}

fileInput.addEventListener("change", () => {
  askFiles.push(...fileInput.files);
  fileInput.value = "";
  renderAsk(askBars[0].querySelector(".ask-input").value);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !finder.open && !document.querySelector(":popover-open")) closePanel();
});

async function loadIdeas() {
  try {
    const response = await fetch("ideas.csv");
    if (!response.ok) throw new Error(`ideas.csv returned ${response.status}`);
    ideas = parseCsv(await response.text());
    ideas.forEach((idea, id) => {
      idea.text = columns.filter(({ field }) => field !== "All Source URLs").map(({ field }) => idea[field]).join(" ");
      idea.text = searchable(idea.text);
      idea.facets = Object.fromEntries(filters.map(({ key, read }) => [key, read(idea)]));
      idea.key = `${idea["Idea Name"]}|${idea["Core Concept"]}`;
      idea.id = id;
    });
    buildPosts();
    loaded = true;
    render();
    if (finder.open) renderFinder();
  } catch (error) {
    console.error(error);
    byId("count").textContent = "Couldn’t load ideas";
    byId("empty").hidden = false;
    byId("empty").textContent = location.protocol === "file:"
      ? "Browsers block ideas.csv when this page is opened as a file. Run python3 server.py and open http://localhost:8000 instead."
      : "ideas.csv couldn’t be loaded. Refresh to try again.";
  }
}

render();
loadIdeas();

const stage = byId("stage");
const sheet = document.getElementById("sheet");
const spacer = document.getElementById("spacer");
const nav = document.getElementById("nav");
const shade = document.getElementById("shade");

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const navH = parseInt(token("--nav-h"), 10);
const sheetScale = Number(token("--sheet-scale"));
const shadeMax = Number(token("--shade"));
const shadeEnd = Number(token("--shade-end"));

const stiffness = 550;
const damping = 45;
const mass = 0.7;

const grow = matchMedia("(min-width: 640px)");
let resting = true;
let scale = 1;
let velocity = 0;
let target = 1;
let last = 0;
let running = false;

function frame(now) {
  const dt = Math.min(0.032, (now - last) / 1000) || 0.016;
  last = now;

  const steps = 4;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const force = -stiffness * (scale - target) - damping * velocity;
    velocity += (force / mass) * h;
    scale += velocity * h;
  }

  sheet.style.transform = `scaleX(${scale})`;

  if (Math.abs(scale - target) < 0.0004 && Math.abs(velocity) < 0.004) {
    scale = target;
    velocity = 0;
    sheet.style.transform = `scaleX(${scale})`;
    running = false;
    return;
  }

  requestAnimationFrame(frame);
}

function start() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function darken() {
  const el = document.documentElement;
  const dark = el.classList.contains("dark") || (!el.classList.contains("light") && matchMedia("(prefers-color-scheme: dark)").matches);
  const max = el.scrollHeight - innerHeight;
  const progress = max > 0 ? scrollY / max : 0;
  shade.style.opacity = dark ? Math.min(progress / shadeEnd, 1) * shadeMax : 0;
}

addEventListener("scroll", darken, { passive: true });
darken();

function apply(open) {
  resting = open;
  target = open || !grow.matches ? 1 : sheetScale;
  nav.classList.toggle("is-active", !open);
  stage.classList.toggle("is-docked", !open);
  askBars[0].inert = !open;
  askBars[1].inert = open;
  start();
}

grow.addEventListener("change", () => apply(resting));

new IntersectionObserver(([entry]) => {
  apply(entry.isIntersecting);
}, { rootMargin: `-${navH + 8}px 0px 0px 0px` }).observe(spacer);

const root = document.documentElement;

function isDark() {
  if (root.classList.contains("dark")) return true;
  if (root.classList.contains("light")) return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}

document.querySelector(".theme").addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  root.classList.remove("light", "dark");
  root.classList.add(next);
  localStorage.setItem("santrez_theme", next);
  Sky?.setTheme(next);
  darken();
});

Sky?.init(isDark() ? "dark" : "light");
Sky?.playCloudReveal(1800);
Sky?.setLoadingMotion("idle");
