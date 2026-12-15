"use client";

import { useState } from "react";
import type { Category } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface EditCategoryModalProps {
  category: Category | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditCategoryModal({
  category,
  onClose,
  onSaved,
}: EditCategoryModalProps) {
  return (
    <Dialog
      open={category !== null}
      onOpenChange={(next) => !next && onClose()}
    >
      <DialogContent>
        {category && (
          <EditCategoryForm
            key={category.id}
            category={category}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditCategoryForm({
  category,
  onClose,
  onSaved,
}: {
  category: Category;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(category.name);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Nama kategori wajib diisi.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal memperbarui kategori.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit Kategori</DialogTitle>
        <DialogDescription>
          Ubah nama kategori{" "}
          {category.type === "income" ? "pemasukan" : "pengeluaran"}.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="edit-cat-name"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Nama Kategori
          </label>
          <Input
            id="edit-cat-name"
            type="text"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
          >
            {error}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
