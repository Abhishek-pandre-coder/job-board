import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export async function loadSavedJobIds(path) {
  try {
    const ids = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(ids) || !ids.every(id => typeof id === "string")) {
      throw new Error("Expected an array of saved job IDs");
    }
    return [...new Set(ids)];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// The server serializes writes. Replace the file only after the full list is written.
export async function writeSavedJobIds(ids, path) {
  const file = path instanceof URL ? fileURLToPath(path) : path;
  const temp = file + ".tmp";
  try {
    await writeFile(temp, JSON.stringify(ids, null, 2) + "\n");
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true });
  }
}
