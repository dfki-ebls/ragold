import { Dexie } from "dexie";
import { db } from "@/lib/db";

/** Database of the files of format version 3. */
const V3_FILES_DB = "ragold-files";

/** Clear localStorage, delete the RAGold databases, and reload. */
export async function resetApp(): Promise<void> {
  localStorage.clear();
  await Promise.all([db.delete(), Dexie.delete(V3_FILES_DB)]);
  location.reload();
}
