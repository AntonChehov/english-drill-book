import { ref } from "vue";
import { getStore, noteStorageFailure } from "./storage";

export const persistenceNotice = ref(false);
let pending: Promise<void> | undefined;

async function requestOnce() {
  const store = await getStore();
  if (await store.getSetting("storagePersistence")) return;
  let granted = false;
  try {
    granted =
      (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
  } catch {
    granted = false;
  }
  if (!granted) persistenceNotice.value = true;
  await store.putSetting("storagePersistence", granted ? "granted" : "not-granted");
}

export function requestPersistence() {
  if (pending) return;
  const locks = navigator.locks;
  pending = (locks ? locks.request("english-drill-book-persistence", requestOnce) : requestOnce())
    .catch(noteStorageFailure)
    .finally(() => {
      pending = undefined;
    });
}

export async function isStorageProtected(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    return false;
  }
}
