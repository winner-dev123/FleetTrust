"use client";

import { copy, plural } from "@fleettrust/copy";
import {
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Icon, type IconName } from "./icon";

export interface Suggestion {
  /** Unique within one list. */
  key: string;
  label: string;
  /** Small text after the label, for example the kind ("Service") or a town. */
  detail?: string;
  icon: IconName;
}

const MIN_CHARS = 2;
const DEBOUNCE_MS = 200;
const CLOSE_DELAY_MS = 200;

/**
 * Text input with a suggestion list (WAI-ARIA combobox, list autocomplete). Suggestions load
 * after a short pause in typing; arrow keys move through them, Enter picks one, Escape closes
 * the list. Without JavaScript it is a plain input, so the form still works.
 */
export function SuggestInput({
  value,
  onValueChange,
  load,
  onPick,
  idleOptions = [],
  className,
  listClassName,
  renderBefore,
  footer,
  ...input
}: {
  value: string;
  onValueChange: (value: string) => void;
  /** Suggestions for a query of at least two characters. Errors just show no list. */
  load: (query: string) => Promise<Suggestion[]>;
  onPick: (suggestion: Suggestion) => void;
  /** Shown while the field is focused and shorter than two characters. */
  idleOptions?: Suggestion[];
  className?: string;
  listClassName?: string;
  renderBefore?: ReactNode;
  /** Small print under the list while suggestions show (for example a data credit). */
  footer?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "className">) {
  const listId = useId();
  const [options, setOptions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const request = useRef(0);
  const closing = useRef<number | undefined>(undefined);
  const short = value.trim().length < MIN_CHARS;

  useEffect(() => {
    const timer = closing;
    return () => {
      window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    const query = value.trim();
    // Short input shows the idle options instead (see `shown`), so nothing to load.
    if (query.length < MIN_CHARS) return;
    const id = ++request.current;
    const timer = window.setTimeout(() => {
      load(query).then(
        (found) => {
          if (id === request.current) setOptions(found);
        },
        () => {
          if (id === request.current) setOptions([]);
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [value, load]);

  const shown = short ? idleOptions : options;
  const expanded = open && shown.length > 0;

  function pick(option: Suggestion) {
    request.current++;
    setOpen(false);
    setActive(-1);
    onPick(option);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (shown.length === 0) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + shown.length) % shown.length);
    } else if (event.key === "Enter" && expanded && active >= 0) {
      const option = shown[active];
      if (option) {
        event.preventDefault();
        pick(option);
      }
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <>
      {renderBefore}
      <input
        {...input}
        className={className}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${String(active)}` : undefined}
        autoComplete="off"
        onChange={(event) => {
          onValueChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => {
          window.clearTimeout(closing.current);
          setOpen(true);
        }}
        onBlur={() => {
          // Close a moment later: where the list sits in the page flow (narrow screens),
          // closing at once would move the button being tapped and swallow the tap.
          window.clearTimeout(closing.current);
          closing.current = window.setTimeout(() => {
            setOpen(false);
            setActive(-1);
          }, CLOSE_DELAY_MS);
        }}
        onKeyDown={onKeyDown}
      />
      <div
        className={["suggest-popover", listClassName].filter(Boolean).join(" ")}
        hidden={!expanded}
      >
        <ul
          id={listId}
          role="listbox"
          aria-label={typeof input["aria-label"] === "string" ? input["aria-label"] : undefined}
          className="suggest-list"
        >
          {shown.map((option, index) => (
            <li
              key={option.key}
              id={`${listId}-${String(index)}`}
              role="option"
              aria-selected={index === active}
              className="suggest-list__option"
              // Keep focus in the input so the list doesn't close before the click lands.
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => {
                pick(option);
              }}
              onMouseMove={() => {
                if (index !== active) setActive(index);
              }}
            >
              <span className="suggest-list__icon" aria-hidden="true">
                <Icon name={option.icon} size={16} />
              </span>
              <span className="suggest-list__label">{option.label}</span>
              {option.detail ? <span className="suggest-list__detail">{option.detail}</span> : null}
            </li>
          ))}
        </ul>
        {footer && !short ? <p className="suggest-popover__footer">{footer}</p> : null}
      </div>
      <span className="visually-hidden" role="status" aria-live="polite">
        {expanded && !short ? plural(shown.length, copy.web.home.suggestionsAvailable) : ""}
      </span>
    </>
  );
}
