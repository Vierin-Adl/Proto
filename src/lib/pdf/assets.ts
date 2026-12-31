import type { ProtocolAssets } from "./generate";

let cached: Promise<ProtocolAssets> | null = null;

async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status}).`);
  return response.arrayBuffer();
}

export function loadAssets(): Promise<ProtocolAssets> {
  cached ??= Promise.all([
    fetchBytes("/template/protocol-template.pdf"),
    fetchBytes("/fonts/LiberationSans-Regular.ttf"),
  ])
    .then(([template, font]) => ({ template, font }))
    .catch((error) => {
      cached = null;
      throw error;
    });
  return cached;
}
