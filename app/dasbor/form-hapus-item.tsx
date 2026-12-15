"use client";

import { useActionState } from "react";
import { hapusItem, type DasborActionState } from "./actions";

export function FormHapusItem({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<
    DasborActionState,
    FormData
  >(hapusItem, null);

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        {pending ? "Menghapus..." : "Hapus"}
      </button>
      {state?.error && (
        <span className="text-xs text-red-600">{state.error}</span>
      )}
    </form>
  );
}
