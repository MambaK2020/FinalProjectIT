import { useEffect, useCallback, useRef } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import css from "./Modal.module.css";

type Props = {
  children: ReactNode;
  //Если не передан — закроется history.back()
  onClose?: () => void;
  // Можно запретить закрытие по клику на подложку (по умолчанию true)
  dismissOnOverlayClick?: boolean;
};

export default function Modal({
  children,
  onClose,
  dismissOnOverlayClick = true,
}: Props) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    if (onClose) onClose();
    else navigate(-1);
  }, [onClose, navigate]);

  // Закрытие по Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [handleClose]);

  // Блокируем прокрутку body, пока открыта модалка
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Небольшая доступность: сфокусировать диалог
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  return (
    <div
      className={css.overlay}
      role="dialog"
      aria-modal="true"
      onClick={dismissOnOverlayClick ? handleClose : undefined}
    >
      <div
        ref={dialogRef}
        className={css.dialog}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button className={css.close} onClick={handleClose} aria-label="Close">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}
