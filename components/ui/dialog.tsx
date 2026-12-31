"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Sheet({
  title,
  description,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  description: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil">
          <Dialog.Content
            className="panel"
            onOpenAutoFocus={(e) => {
              // Never open a phone keyboard over the bank picker.
              e.preventDefault();
              document.querySelector<HTMLElement>(".panel h2")?.focus();
            }}
          >
            <Dialog.Close aria-label="Đóng" className="close" disabled={busy}>
              <X size={20} />
            </Dialog.Close>
            <Dialog.Title tabIndex={-1}>{title}</Dialog.Title>
            <Dialog.Description className="desc">{description}</Dialog.Description>
            {children}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
