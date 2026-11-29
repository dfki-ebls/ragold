import { Dexie } from "dexie";
import { db } from "@/lib/db";

/** Keys of localStorage, such as the language and the data of format version 3, share this prefix. */
const KEY_PREFIX = "ragold";

/** Database of the files of format version 3, which is ignored but deleted with everything else. */
const V3_FILES_DB = "ragold-files";

/** Delete everything RAGold keeps in this browser and start over, which works without the rest of the app. */
export async function resetApp(): Promise<void> {
  for (const key of Object.keys(localStorage).filter((key) => key.startsWith(KEY_PREFIX))) {
    localStorage.removeItem(key);
  }

  await Promise.all([db.delete(), Dexie.delete(V3_FILES_DB)]);
  location.reload();
}
