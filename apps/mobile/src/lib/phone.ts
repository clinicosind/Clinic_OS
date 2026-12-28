import * as Crypto from "expo-crypto";
import Storage from "expo-sqlite/kv-store";

import type { SandboxStorage } from "@saarthi/core/store/sandbox-repository";
import { installDigest } from "./digest";

installDigest(globalThis, (data) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data));

/** Kept on this phone only. Used for the Preview Sandbox, never for live clinic data. */
export const phoneStorage: SandboxStorage & { removeItem(key: string): void } = {
  getItem: (key) => Storage.getItemSync(key),
  setItem: (key, value) => Storage.setItemSync(key, value),
  removeItem: (key) => void Storage.removeItemSync(key),
};
