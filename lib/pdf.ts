import { extractText, getDocumentProxy } from "unpdf";

export async function extractResumeText(bytes: Uint8Array): Promise<string> {
  const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: true });
  return text;
}
