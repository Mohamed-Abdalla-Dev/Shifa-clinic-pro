import { notFound } from "next/navigation";

export default function CatchAllPage() {
  // Triggers not-found.tsx with a real HTTP 404 status code (not HTTP 200!)
  notFound();
}
