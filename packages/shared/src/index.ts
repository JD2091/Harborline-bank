export * from "./types";
export * from "./story";
export * from "./engine";
export * from "./tally";
export * from "./nick";
export * from "./backend";
export * from "./config";
export { MockPresenter, MockVoter } from "./mock";
export { DataFabricPresenter, DataFabricVoter, serverTime } from "./datafabric";

import { loadConfig, type PflConfig } from "./config";
import { MockPresenter, MockVoter } from "./mock";
import { DataFabricPresenter, DataFabricVoter } from "./datafabric";
import type { PresenterBackend, VoterBackend } from "./backend";

export function createPresenterBackend(cfg: PflConfig = loadConfig()): PresenterBackend {
  return cfg.backend === "mock" ? new MockPresenter(cfg.sessionId) : new DataFabricPresenter(cfg);
}
export function createVoterBackend(cfg: PflConfig = loadConfig()): VoterBackend {
  return cfg.backend === "mock" ? new MockVoter(cfg.sessionId) : new DataFabricVoter(cfg);
}
