import { useEffect } from "react";
import css from "./ActionSheet.module.css";

export type ActionItem = {
  label: string;
  onClick: () => void;
  destructive?: boolean; // красный пункт
};

type Props = {
  open: boolean;
  onClose: () => void;
  items: ActionItem[];
};

export default function ActionSheet({ open, onClose, items }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={css.overlay} role="dialog" aria-modal="true" onClick={onClose}>
      <div className={css.sheet} onClick={(e) => e.stopPropagation()}>
        <ul className={css.list}>
          {items.map((it, i) => (
            <li key={i} className={css.item}>
              <button
                className={`${css.btn} ${it.destructive ? css.destructive : ""}`}
                type="button"
                onClick={() => {
                  it.onClick();
                  onClose();
                }}
              >
                {it.label}
              </button>
            </li>
          ))}
        </ul>

        <button className={css.cancel} type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
