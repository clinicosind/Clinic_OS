// What the batch job has already done, kept in work/research (git-ignored) so a rerun never pays twice.
import fs from "node:fs";
import path from "node:path";
import type { ReadingMinutes, ResearchBlock } from "@saarthi/core/domain/research";

export type VersionState = {
  pmcid: string;
  minutes: ReadingMinutes;
  stage: "write" | "check" | "passed" | "failed";
  attempts: number;
  blocks: ResearchBlock[];
  /** Why the last try was turned down. Sent with the next try. */
  problems: string[];
  model: string;
  promptVersion: string;
  madeAt: string;
};

/** A batch sent to the AI and not yet read back. id is null only while it is being sent. */
export type OpenBatch = { id: string | null; sentAt: string; requestIds: string[] };

export type State = ReturnType<typeof fileState>;

export function fileState(folder: string) {
  const file = (name: string) => path.join(folder, name);
  const read = <T>(name: string): T | null => (fs.existsSync(file(name)) ? (JSON.parse(fs.readFileSync(file(name), "utf8")) as T) : null);
  const write = (name: string, value: unknown) => {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    // Written beside it and then renamed, so stopping halfway can't leave half a file.
    fs.writeFileSync(file(`${name}.part`), JSON.stringify(value, null, 2));
    fs.renameSync(file(`${name}.part`), file(name));
  };
  const versionFile = (pmcid: string, minutes: number) => `versions/${pmcid}-${minutes}.json`;
  return {
    folder,
    version: (pmcid: string, minutes: number) => read<VersionState>(versionFile(pmcid, minutes)),
    saveVersion: (version: VersionState) => write(versionFile(version.pmcid, version.minutes), version),
    openBatch: () => read<OpenBatch>("open-batch.json"),
    saveOpenBatch: (batch: OpenBatch) => write("open-batch.json", batch),
    clearOpenBatch: () => fs.rmSync(file("open-batch.json"), { force: true }),
    paper: <T>(pmcid: string) => read<T>(`papers/${pmcid}.json`),
    savePaper: (pmcid: string, paper: unknown) => write(`papers/${pmcid}.json`, paper),
  };
}
