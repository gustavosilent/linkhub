import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { deleteAccount } from "./actions";

export const metadata = { title: "Account · LinkHub" };

export default async function Account({ searchParams }: PageProps<"/dashboard/account">) {
  const sp = await searchParams;
  const { user } = await requireUser();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Account</h1>
        <p className="text-sm text-zinc-500">Signed in as {user.email}</p>
      </div>
      <form action={deleteAccount} className="flex max-w-sm flex-col gap-3">
        <h2 className="text-lg font-semibold">Delete account</h2>
        <p className="text-sm">This permanently removes your pages, links, images and click counts. It cannot be undone.</p>
        <label htmlFor="confirm" className="text-sm font-medium">Type DELETE to confirm</label>
        <input id="confirm" name="confirm" required autoComplete="off" className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
        {sp.error && <p role="alert" className="text-sm text-red-600">Type DELETE exactly, in capitals.</p>}
        <SubmitButton className="self-start rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white" pendingText="Deleting…">Delete my account</SubmitButton>
      </form>
    </div>
  );
}
