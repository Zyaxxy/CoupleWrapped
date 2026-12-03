import { handleSearchRequest } from "../../../shared/youtubeMusic";

export async function onRequestGet(context: { request: Request }): Promise<Response> {
  return handleSearchRequest(context.request);
}
