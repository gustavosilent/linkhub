"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import { slugify } from "@/lib/slug";

/** A blank page: just a title and an address. Links are added in the editor. */
export function NewPageForm({ parentId, prefix }: { parentId: string | null; prefix: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState<string | null>(null); // null = follow the title
  const [error, setError] = useState<string | null>(null);
  const address = slug ?? slugify(title);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await createPage({ parentId, mbid: null, title, slug: address, artworkUrl: null, imageUrl: null, links: [] });
      if (res.ok) {
        setTitle(""); setSlug(null); // Next keeps this screen around; come back to an empty form
        router.push(`/dashboard/pages/${res.id}`);
      }
      else setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-4 p-5">
      <label className="label">Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} placeholder="Your name, group or project" className="input" />
      </label>
      <label className="label">Address
        <input value={address} onChange={(e) => setSlug(e.target.value.toLowerCase())} required maxLength={40} autoCapitalize="none" className="input" />
        <span className="muted font-normal">{prefix}{address || "your-address"}</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="btn btn-primary self-start">{pending ? "Creating…" : "Create page"}</button>
    </form>
  );
}
