import { handleOembedRequest } from "../../shared/youtubeMusic";

export async function GET(request: Request): Promise<Response> {
  return handleOembedRequest(request);
}
