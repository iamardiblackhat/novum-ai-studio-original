export const dynamic = "force-dynamic";
export async function POST() {
  return Response.json({ error: "Upload and combine footage in the studio video editor. Browser file URLs cannot be assembled by this server endpoint; no video has been rendered by this request." }, { status: 422 });
}
