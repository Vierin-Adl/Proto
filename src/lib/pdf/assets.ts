import type { CompanyId } from "@/lib/companies";
import type { ProtocolAssets } from "./generate";

const cache = new Map<string, Promise<ArrayBuffer>>();

function fetchBytes(url: string): Promise<ArrayBuffer> {
  let request = cache.get(url);
  if (!request) {
    request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${url} (${response.status}).`);
      return response.arrayBuffer();
    });
    request.catch(() => cache.delete(url));
    cache.set(url, request);
  }
  return request;
}

export async function loadAssets(company: CompanyId): Promise<ProtocolAssets> {
  const [template, font] = await Promise.all([
    fetchBytes(`/template/${company}.pdf`),
    fetchBytes("/fonts/LiberationSans-Regular.ttf"),
  ]);
  return { template, font };
}
