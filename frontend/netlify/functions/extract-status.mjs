// Poll endpoint for background extraction jobs: returns {status: "pending"}
// until the background function writes the result blob.
import { getStore } from "@netlify/blobs";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  const store = getStore("extractions");
  const result = await store.get(id, { type: "json" });
  if (!result) return Response.json({ status: "pending" });
  return Response.json(result);
};

export const config = { path: "/api/extract-status" };
