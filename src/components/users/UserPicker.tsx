"use client";

import { useId, useRef, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { userInitials, userLabel, type User } from "@/types/user";

interface UserPickerProps {
    id?: string;
    name?: string;
    value: string;
    onValueChange: (value: string) => void;
    onSelectUser?: (user: User) => void;
    suggestions: User[];
    placeholder?: string;
    disabled?: boolean;
    "aria-describedby"?: string;
    "aria-invalid"?: boolean;
    "data-testid"?: string;
}

/** Searchable username picker: shows name, @username and avatar; supports keyboard and touch. */
export function UserPicker({
    id,
    name,
    value,
    onValueChange,
    onSelectUser,
    suggestions,
    placeholder,
    disabled,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    "data-testid": dataTestId,
}: UserPickerProps) {
    const listId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);

    const showList = open && suggestions.length > 0;

    const optionId = (index: number) => `${listId}-option-${index}`;

    function select(user: User) {
        onValueChange(user.username);
        onSelectUser?.(user);
        setOpen(false);
        setActiveIndex(-1);
        inputRef.current?.focus();
    }

    function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (!showList) {
            if (e.key === "ArrowDown" && suggestions.length > 0) {
                e.preventDefault();
                setOpen(true);
                setActiveIndex(0);
            }
            return;
        }
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex(i => (i + 1) % suggestions.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex(i => (i <= 0 ? suggestions.length - 1 : i - 1));
        } else if (e.key === "Enter") {
            if (activeIndex >= 0 && activeIndex < suggestions.length) {
                e.preventDefault();
                select(suggestions[activeIndex]);
            }
        } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
            setActiveIndex(-1);
        } else if (e.key === "Tab") {
            setOpen(false);
            setActiveIndex(-1);
        }
    }

    // Keep active index in range when suggestions change.
    const safeActiveIndex = activeIndex >= suggestions.length ? (suggestions.length ? 0 : -1) : activeIndex;

    return (
        <Popover open={showList} onOpenChange={(next) => { if (!next) setOpen(false); }}>
            <PopoverAnchor asChild>
                <div className="relative w-full">
                    <Input
                        ref={inputRef}
                        id={id}
                        name={name}
                        role="combobox"
                        autoComplete="off"
                        aria-expanded={showList}
                        aria-controls={listId}
                        aria-autocomplete="list"
                        aria-activedescendant={safeActiveIndex >= 0 ? optionId(safeActiveIndex) : undefined}
                        aria-describedby={ariaDescribedBy}
                        aria-invalid={ariaInvalid}
                        data-testid={dataTestId}
                        placeholder={placeholder}
                        disabled={disabled}
                        value={value}
                        onChange={e => {
                            onValueChange(e.target.value);
                            setOpen(true);
                            setActiveIndex(-1);
                        }}
                        onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
                        onKeyDown={onKeyDown}
                        className="pr-9"
                    />
                    <ChevronsUpDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                </div>
            </PopoverAnchor>
            <PopoverContent
                align="start"
                sideOffset={4}
                className="w-[var(--radix-popover-trigger-width)] p-1"
                onOpenAutoFocus={e => e.preventDefault()}
                onCloseAutoFocus={e => e.preventDefault()}
            >
                <ul id={listId} role="listbox" data-testid="invitee-suggestions" className="max-h-64 overflow-auto">
                    {suggestions.map((user, index) => {
                        const selected = user.username === value;
                        const active = index === safeActiveIndex;
                        const label = userLabel(user);
                        return (
                            <li
                                key={user.username}
                                id={optionId(index)}
                                role="option"
                                aria-selected={selected}
                                data-testid={`invitee-suggestion-${user.username}`}
                                className={cn(
                                    "flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm",
                                    active && "bg-accent text-accent-foreground",
                                    !active && "hover:bg-accent/60",
                                )}
                                onMouseEnter={() => setActiveIndex(index)}
                                onMouseDown={e => { e.preventDefault(); select(user); }}
                            >
                                <Avatar className="size-8 shrink-0">
                                    {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
                                    <AvatarFallback className="text-[11px]">{userInitials(user)}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium leading-tight">{label}</p>
                                    <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                                </div>
                                {selected && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                            </li>
                        );
                    })}
                </ul>
            </PopoverContent>
        </Popover>
    );
}
