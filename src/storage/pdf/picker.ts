type Picker = (options: {
  multiple: false;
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

export async function pickPdf(): Promise<FileSystemFileHandle | undefined> {
  const open = picker();
  if (!open) throw new Error("File picker unavailable");
  try {
    return (
      await open({
        multiple: false,
        types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
      })
    )[0];
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return undefined;
    throw error;
  }
}
