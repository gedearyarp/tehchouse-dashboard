"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, UserRound } from "lucide-react";
import { MemberBadge } from "@/components/MemberBadge";

export type PickerMember = { id: string; name: string; role: string | null; active: boolean; color: string | null };

/** Dropdown of team members with their colored initials. A native select can't show the badges. */
export function AssigneePicker({
  value,
  members,
  onChange,
  labelId,
  buttonLabel,
  placement = "down",
  className = "mt-1.5",
}: {
  /** Selected member id, "" for unassigned, or null when nothing is chosen yet (bulk edit). */
  value: string | null;
  members: PickerMember[];
  onChange: (id: string) => void;
  labelId?: string;
  /** Replaces the selected member on the button, e.g. "Assign". */
  buttonLabel?: React.ReactNode;
  placement?: "down" | "up";
  className?: string;
}) {
  const options: (PickerMember | null)[] = [null, ...members];
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = members.find((m) => m.id === value) ?? null;
  const selectedIndex = value === null ? -1 : options.findIndex((o) => (o?.id ?? "") === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, cursor]);

  const openList = () => {
    setCursor(Math.max(0, selectedIndex));
    setOpen(true);
  };
  const choose = (i: number) => {
    onChange(options[i]?.id ?? "");
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") setCursor((c) => Math.min(options.length - 1, c + 1));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(0, c - 1));
    else if (e.key === "Home") setCursor(0);
    else if (e.key === "End") setCursor(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") choose(cursor);
    else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.stopPropagation();
      setOpen(false);
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="input flex items-center gap-3 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={labelId}
        onClick={() => (open ? setOpen(false) : openList())}
      >
        {buttonLabel ?? <Row member={selected} />}
        <ChevronDown size={16} className={`ml-auto shrink-0 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          aria-activedescendant={`${listId}-${cursor}`}
          tabIndex={-1}
          className={`absolute z-50 max-h-72 min-w-[280px] overflow-y-auto border border-line-strong bg-surface py-1 shadow-xl shadow-black/40 ${
            placement === "up" ? "bottom-full left-0 mb-1" : "inset-x-0 top-full mt-1"
          }`} 
        >
          {options.map((m, i) => {
            const isSelected = i === selectedIndex;
            return (
              <li
                key={m?.id ?? "none"}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setCursor(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${i === cursor ? "bg-white/[0.06]" : ""}`}
              >
                <Row member={m} />
                {isSelected && <Check size={15} className="ml-auto shrink-0 text-orange" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Row({ member }: { member: PickerMember | null }) {
  if (!member) {
    return (
      <>
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border border-dashed border-line-strong text-ink-4">
          <UserRound size={13} aria-hidden="true" />
        </span>
        <span className="text-ink-2">Unassigned</span>
      </>
    );
  }
  return (
    <>
      <MemberBadge name={member.name} color={member.color} />
      <span className="min-w-0 truncate">
        <span className="text-ink">{member.name}</span>
        {member.role && <span className="ml-2 text-ink-3">{member.role}</span>}
        {!member.active && <span className="text-ink-4"> (inactive)</span>}
      </span>
    </>
  );
}

/** Multi-select version: the list stays open while you tick people. "Unassigned" clears everyone. */
export function AssigneesPicker({
  value,
  members,
  onChange,
  labelId,
}: {
  value: string[];
  members: PickerMember[];
  onChange: (ids: string[]) => void;
  labelId?: string;
}) {
  const options: (PickerMember | null)[] = [null, ...members];
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const chosen = value.map((id) => members.find((m) => m.id === id)).filter((m): m is PickerMember => !!m);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, cursor]);

  const toggle = (i: number) => {
    const m = options[i];
    if (!m) return onChange([]);
    onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        setCursor(0);
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") setCursor((c) => Math.min(options.length - 1, c + 1));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(0, c - 1));
    else if (e.key === "Home") setCursor(0);
    else if (e.key === "End") setCursor(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") toggle(cursor);
    else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.stopPropagation();
      setOpen(false);
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} className="relative mt-1.5" onKeyDown={onKeyDown}>
      <button
        type="button"
        className="input flex min-h-[42px] items-center gap-3 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={labelId}
        onClick={() => setOpen((o) => !o)}
      >
        {chosen.length === 0 ? (
          <Row member={null} />
        ) : chosen.length === 1 ? (
          <Row member={chosen[0]} />
        ) : (
          <>
            <span className="flex shrink-0 -space-x-1">
              {chosen.map((m) => (
                <MemberBadge key={m.id} name={m.name} color={m.color} />
              ))}
            </span>
            <span className="min-w-0 truncate text-ink">{chosen.map((m) => m.name.split(" ")[0]).join(", ")}</span>
          </>
        )}
        <ChevronDown size={16} className={`ml-auto shrink-0 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
          aria-activedescendant={`${listId}-${cursor}`}
          tabIndex={-1}
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto border border-line-strong bg-surface py-1 shadow-xl shadow-black/40"
        >
          {options.map((m, i) => {
            const isSelected = m ? value.includes(m.id) : value.length === 0;
            return (
              <li
                key={m?.id ?? "none"}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setCursor(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle(i)}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${i === cursor ? "bg-white/[0.06]" : ""}`}
              >
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border ${
                    isSelected ? "border-orange bg-orange text-bg" : "border-line-strong"
                  }`}
                  aria-hidden="true"
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </span>
                <Row member={m} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
