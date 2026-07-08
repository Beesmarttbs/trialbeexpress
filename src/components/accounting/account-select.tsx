"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";

export interface AccountOption {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype?: string | null;
  parentCode?: string | null;
  isActive: boolean;
}

interface AccountSelectProps {
  value?: string; // account code
  onChange: (code: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Optional filter — only show accounts whose type is in this list */
  typeFilter?: string[];
}

const TYPE_BADGE_CLASS: Record<string, string> = {
  ASSET: "bg-blue-50 text-blue-700 border-blue-200",
  LIABILITY: "bg-amber-50 text-amber-700 border-amber-200",
  EQUITY: "bg-purple-50 text-purple-700 border-purple-200",
  REVENUE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXPENSE: "bg-red-50 text-red-700 border-red-200",
};

export function AccountSelect({
  value,
  onChange,
  placeholder = "Pilih akun...",
  disabled,
  className,
  typeFilter,
}: AccountSelectProps) {
  const [open, setOpen] = React.useState(false);

  const { data, isLoading } = useQuery<{ data: AccountOption[] }>({
    queryKey: ["accounts", "all"],
    queryFn: async () => {
      const res = await fetch("/api/accounting/coa");
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 60_000,
  });

  const accounts = (data?.data ?? []).filter(
    (a) => a.isActive && (!typeFilter || typeFilter.includes(a.type)),
  );
  const selected = accounts.find((a) => a.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled || isLoading}
          className={cn(
            "h-9 w-full justify-between font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          {selected ? (
            <span className="flex items-center gap-2 truncate">
              <span className="font-mono text-xs text-muted-foreground">
                {selected.code}
              </span>
              <span className="truncate">{selected.name}</span>
            </span>
          ) : isLoading ? (
            <span className="text-muted-foreground">Memuat akun...</span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
        <Command filter={(itemValue, search) => {
          // itemValue is the rendered text we pass to CommandItem via props? cmdk uses the textContent by default
          if (itemValue.toLowerCase().includes(search.toLowerCase())) return 1;
          return 0;
        }}>
          <CommandInput placeholder="Cari kode atau nama akun..." />
          <CommandList className="max-h-[260px]">
            <CommandEmpty>Tidak ada akun ditemukan.</CommandEmpty>
            <CommandGroup>
              {accounts.map((a) => (
                <CommandItem
                  key={a.id}
                  value={`${a.code} ${a.name}`}
                  onSelect={() => {
                    onChange(a.code === value ? "" : a.code);
                    setOpen(false);
                  }}
                  className="flex items-center gap-2"
                >
                  <Check
                    className={cn(
                      "size-4 shrink-0",
                      value === a.code ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="font-mono text-xs text-muted-foreground">
                    {a.code}
                  </span>
                  <span className="flex-1 truncate text-sm">{a.name}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 text-[10px] uppercase",
                      TYPE_BADGE_CLASS[a.type] ?? "",
                    )}
                  >
                    {a.type.slice(0, 3)}
                  </Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
