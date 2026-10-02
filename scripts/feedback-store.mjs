// Vite dev/preview middleware that mirrors prototype feedback notes to ./feedback/ on disk.
// feedback/notes.json  — every note with its screen reference (screenshots stored as files)
// feedback/FEEDBACK.md — numbered list to work through one at a time
// feedback/screens/    — one JPEG per note
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const dir = join(process.cwd(), "feedback");
const screens = join(dir, "screens");
const notesFile = join(dir, "notes.json");

async function readNotes() {
  try {
    return JSON.parse(await readFile(notesFile, "utf8"));
  } catch {
    return [];
  }
}

async function writeNotes(notes) {
  await mkdir(screens, { recursive: true });
  await writeFile(notesFile, JSON.stringify(notes, null, 2));
  const md = [
    "# Prototype feedback",
    "",
    `${notes.length} note${notes.length === 1 ? "" : "s"}. Each entry links the exact screen and its screenshot.`,
    "",
    ...notes.map((n, i) =>
      [
        `## ${i + 1}. ${n.screen.screenId}`,
        "",
        `- **Note:** ${n.note.replace(/\n/g, " ")}`,
        `- **Screen:** ${n.screen.heading} (${n.screen.url})`,
        `- **Context:** platform ${n.screen.platform} · role ${n.screen.role || "-"} · step ${n.screen.step || "-"} · viewport ${n.screen.viewport}`,
        `- **Screenshot:** ${n.screenshot ? `screens/${n.id}.jpg` : "not captured"}`,
        `- **Captured:** ${n.createdAt} · id \`${n.id}\``,
        "",
      ].join("\n")
    ),
  ].join("\n");
  await writeFile(join(dir, "FEEDBACK.md"), md);
}

const body = (req) =>
  new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });

const safeId = (id) => String(id || "").replace(/[^a-z0-9-]/gi, "");

async function handle(req, res) {
  const url = new URL(req.url, "http://local");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "GET") {
    res.end(JSON.stringify(await readNotes()));
    return;
  }
  if (req.method === "POST") {
    const note = JSON.parse(await body(req));
    const id = safeId(note.id);
    const notes = (await readNotes()).filter((n) => n.id !== id);
    let screenshot = "";
    const match = /^data:image\/jpeg;base64,(.+)$/.exec(note.screenshot || "");
    if (match) {
      await mkdir(screens, { recursive: true });
      await writeFile(join(screens, `${id}.jpg`), Buffer.from(match[1], "base64"));
      screenshot = `screens/${id}.jpg`;
    }
    notes.push({ id, createdAt: note.createdAt, note: note.note, screen: note.screen, screenshot });
    await writeNotes(notes);
    res.end(JSON.stringify({ saved: true, file: "feedback/notes.json" }));
    return;
  }
  if (req.method === "DELETE") {
    const id = safeId(url.searchParams.get("id"));
    await writeNotes((await readNotes()).filter((n) => n.id !== id));
    await rm(join(screens, `${id}.jpg`), { force: true });
    res.end(JSON.stringify({ deleted: true }));
    return;
  }
  res.statusCode = 405;
  res.end("{}");
}

export function feedbackStore() {
  // Must not return the middleware app: Vite treats a returned function as a post-setup hook.
  const mount = (server) => {
    server.middlewares.use("/__feedback", (req, res) =>
      handle(req, res).catch((error) => {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: String(error) }));
      })
    );
  };
  return { name: "chinstrap-feedback-store", configureServer: mount, configurePreviewServer: mount };
}
