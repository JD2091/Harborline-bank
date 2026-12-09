/// <reference types="vite/client" />
/* Runtime configuration. Build-time env vars (VITE_PFL_*) win, then a
   <meta name="uipath:..."> tag (uipath.json keys are injected as meta tags
   by @uipath/coded-apps-dev), then the default. `?backend=mock` forces the
   offline mock backend on any page. */

function meta(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.querySelector<HTMLMetaElement>(`meta[name="uipath:${name}"]`)?.content || undefined;
}
function param(name: string): string | undefined {
  if (typeof location === "undefined") return undefined;
  return new URLSearchParams(location.search).get(name) || undefined;
}
const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};

export type BackendKind = "datafabric" | "mock";

export interface PflConfig {
  backend: BackendKind;
  sessionId: string;
  /** Data Fabric folder that holds the three entities (folder-scoped entities are required for public apps). */
  folderKey?: string;
  entities: { session: string; vote: string; player: string };
  /** Public URL of the vote app, shown as link and QR on the presenter. */
  voteUrl: string;
  /** Public URL of the cheat sheet, shown at the close. */
  cheatsheetUrl: string;
  /** Polling intervals in ms. */
  poll: { stateVote: number; stateIdle: number; votes: number; players: number };
}

export function loadConfig(): PflConfig {
  const backend = (param("backend") ?? env.VITE_PFL_BACKEND ?? meta("pfl-backend") ?? "datafabric") as BackendKind;
  return {
    backend: backend === "mock" ? "mock" : "datafabric",
    sessionId: param("session") ?? env.VITE_PFL_SESSION_ID ?? meta("pfl-session-id") ?? "amer-2027",
    folderKey: env.VITE_PFL_FOLDER_KEY ?? meta("folder-key"),
    entities: {
      session: env.VITE_PFL_ENTITY_SESSION ?? "PflSession",
      vote: env.VITE_PFL_ENTITY_VOTE ?? "PflVote",
      player: env.VITE_PFL_ENTITY_PLAYER ?? "PflPlayer"
    },
    voteUrl: env.VITE_PFL_VOTE_URL ?? meta("pfl-vote-url") ?? "http://localhost:5174/",
    // The presenter build ships the cheat sheet next to itself (apps/presenter/vite.config.ts).
    cheatsheetUrl: env.VITE_PFL_CHEATSHEET_URL ?? meta("pfl-cheatsheet-url") ?? new URL("cheatsheet.html", location.href).href,
    poll: {
      stateVote: Number(env.VITE_PFL_POLL_STATE_VOTE_MS ?? 2000),
      stateIdle: Number(env.VITE_PFL_POLL_STATE_IDLE_MS ?? 5000),
      votes: Number(env.VITE_PFL_POLL_VOTES_MS ?? 1500),
      players: Number(env.VITE_PFL_POLL_PLAYERS_MS ?? 5000)
    }
  };
}
