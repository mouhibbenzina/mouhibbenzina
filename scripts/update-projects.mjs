#!/usr/bin/env node
/**
 * Regenerates the project tables in the profile README from the public GitHub API.
 * New repositories automatically land in the "More projects" group until they are
 * added to a curated group below.
 */
import { readFile, writeFile } from "node:fs/promises";

const USER = "mouhibbenzina";
const README = "README.md";
const START = "<!-- PROJECTS:START -->";
const END = "<!-- PROJECTS:END -->";

// Repositories that are not projects (the profile itself and the portfolio site).
const EXCLUDE = new Set(["mouhibbenzina", "portfolio", "mouhibbenzina.github.io"]);

const GROUPS = [
  {
    title: "#### 🇹🇳 Built for Tunisia",
    repos: ["clicktn", "cleantun", "hawma", "tounsidata"],
  },
  {
    title: "#### 🌍 Apps & Platforms",
    repos: [
      "club-africain-app",
      "ZribaIQ",
      "codereview-frontend",
      "codereview-backend",
      "islam-guide",
      "islam-guide-frontend",
    ],
  },
  {
    title: "#### 🎓 Academic & Practice",
    repos: ["app_orders", "gestion_des_clubs", "iset-restaurant", "Frontend-resto"],
  },
];

const EMOJI = {
  clicktn: "🛍️",
  cleantun: "♻️",
  hawma: "🏘️",
  tounsidata: "📊",
  "club-africain-app": "🏟️",
  ZribaIQ: "🧠",
  "codereview-frontend": "🔍",
  "codereview-backend": "🔍",
  "islam-guide": "📖",
  "islam-guide-frontend": "📖",
  app_orders: "🛒",
  gestion_des_clubs: "🏛️",
  "iset-restaurant": "🍽️",
  "Frontend-resto": "🍽️",
};

// Curated stacks for known projects; new projects derive theirs from GitHub.
const STACKS = {
  clicktn: "C# · .NET MAUI · Firebase",
  cleantun: "React · Leaflet · Express · SQLite",
  hawma: "React · Express · MongoDB · Docker",
  tounsidata: "Python 3.10+",
  "club-africain-app": "React Native (Expo) · TypeScript",
  ZribaIQ: "Symfony 6.4 · PHP · Docker",
  "codereview-frontend": "React · Express · MongoDB · Gemini",
  "codereview-backend": "Node.js · MongoDB · Socket.IO · Gemini",
  "islam-guide": "Express · MongoDB · Gemini",
  "islam-guide-frontend": "React · JavaScript",
  app_orders: "Node.js · Express · SQLite · React Native",
  gestion_des_clubs: "PHP · Symfony · MySQL · Twig",
  "iset-restaurant": "Node.js · Express · React",
  "Frontend-resto": "React · Vite",
};

const TOPIC_LABELS = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  nodejs: "Node.js",
  nextjs: "Next.js",
  "react-native": "React Native",
  "socket-io": "Socket.IO",
  "fly-io": "Fly.io",
  mysql: "MySQL",
  php: "PHP",
  sqlite: "SQLite",
  mongodb: "MongoDB",
  tailwindcss: "Tailwind CSS",
  "framer-motion": "Framer Motion",
  "open-data": "Open Data",
  "civic-tech": "Civic Tech",
  "waste-management": "Waste Management",
  "supplier-management": "Supplier Management",
};

const token = process.env.GITHUB_TOKEN;
const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "profile-readme-sync",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const label = (topic) =>
  TOPIC_LABELS[topic] ??
  topic
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const stackFor = (repo) => {
  if (STACKS[repo.name]) return STACKS[repo.name];
  const topics = (repo.topics ?? []).filter(
    (topic) => !["tunisia", "web-app", "fullstack", "frontend", "backend", "api"].includes(topic),
  );
  const parts = topics.slice(0, 3).map(label);
  if (!parts.length && repo.language) parts.push(repo.language);
  return parts.length ? parts.join(" · ") : "—";
};

const escapeCell = (value) =>
  (value ?? "No description yet.")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim();

const rowFor = (repo) => {
  const url = `https://github.com/${USER}/${repo.name}`;
  const emoji = EMOJI[repo.name] ?? "📦";
  const demo = repo.homepage
    ? ` — [${repo.homepage.includes("/releases") ? "📦 APK" : "🔗 Demo"}](${repo.homepage})`
    : "";
  return `| [${emoji} **${repo.name}**](${url})${demo} | ${escapeCell(
    repo.description,
  )} | ${stackFor(repo)} |`;
};

const table = (repos) => [
  "| Project | Description | Stack |",
  "|--------|-------------|-------|",
  ...repos.map(rowFor),
];

const res = await fetch(
  `https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`,
  { headers },
);

if (!res.ok) {
  throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
}

const repos = (await res.json()).filter(
  (repo) => !repo.fork && !repo.archived && !EXCLUDE.has(repo.name),
);
const byName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
const used = new Set();
const blocks = [];

for (const group of GROUPS) {
  const entries = group.repos
    .map((name) => byName.get(name.toLowerCase()))
    .filter(Boolean);
  if (!entries.length) continue;
  entries.forEach((repo) => used.add(repo.name.toLowerCase()));
  blocks.push([group.title, "", ...table(entries), ""].join("\n"));
}

const others = repos
  .filter((repo) => !used.has(repo.name.toLowerCase()))
  .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));

if (others.length) {
  blocks.push(["#### 📦 More projects", "", ...table(others), ""].join("\n"));
}

const block = blocks.join("\n").trim();
const readme = await readFile(README, "utf8");
const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
if (!pattern.test(readme)) {
  throw new Error(`Markers ${START} / ${END} not found in ${README}`);
}

const next = readme.replace(pattern, `${START}\n${block}\n${END}`);
if (next === readme) {
  console.log("Project list already up to date.");
} else {
  await writeFile(README, next, "utf8");
  console.log("Project list updated.");
}
