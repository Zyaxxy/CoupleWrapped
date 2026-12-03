import { handleOembedRequest } from "../../../shared/youtubeMusic";

export async function onRequestGet(context: { request: Request }): Promise<Response> {
  return handleOembedRequest(context.request);
}
