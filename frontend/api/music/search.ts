import { handleSearchRequest } from "../../shared/youtubeMusic";

export async function GET(request: Request): Promise<Response> {
  return handleSearchRequest(request);
}
