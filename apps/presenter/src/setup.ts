import { createPresenterBackend, loadConfig } from "@pfl/shared";

export const cfg = loadConfig();
export const BE = createPresenterBackend(cfg);
export const VOTE_SECS = Number(import.meta.env.VITE_PFL_VOTE_SECS ?? 45);
