type Picker = (options: {
  multiple: false;
  excludeAcceptAllOption: true;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<FileSystemFileHandle[]>;

function picker(): Picker | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as Window & { showOpenFilePicker?: Picker }).showOpenFilePicker;
}

export function canPickPdf(): boolean {
  return typeof picker() === "function";
}

export async function pickPdf(): Promise<FileSystemFileHandle | "not-pdf" | undefined> {
  const open = picker();
  if (!open) throw new Error("File picker unavailable");
  try {
    const handle = (
      await open({
        multiple: false,
        excludeAcceptAllOption: true,
        types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
      })
    )[0];
    return handle && !/\.pdf$/i.test(handle.name) ? "not-pdf" : handle;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return undefined;
    throw error;
  }
}
