"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ActionBadge } from "@/components/audit/action-badge";
import { formatDateTime } from "@/lib/api-utils";

interface AuditMetadataDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  log: {
    id?: string;
    action?: string;
    entity?: string | null;
    entityId?: string | null;
    ipAddress?: string | null;
    createdAt?: string;
    user?: { name?: string | null; email?: string | null } | null;
    metadata?: any;
  } | null;
}

export function AuditMetadataDialog({
  open,
  onOpenChange,
  log,
}: AuditMetadataDialogProps) {
  const pretty =
    log?.metadata !== undefined && log?.metadata !== null
      ? (() => {
          try {
            if (typeof log.metadata === "string") {
              return JSON.stringify(JSON.parse(log.metadata), null, 2);
            }
            return JSON.stringify(log.metadata, null, 2);
          } catch {
            return String(log.metadata);
          }
        })()
      : "// no metadata";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {log?.action ? <ActionBadge action={log.action} /> : null}
            <span>Detail Audit Log</span>
          </DialogTitle>
          <DialogDescription>
            Informasi lengkap peristiwa audit untuk kepatuhan & investigasi.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <Field label="Timestamp">
            {log?.createdAt ? formatDateTime(log.createdAt) : "—"}
          </Field>
          <Field label="User">
            {log?.user?.name || "—"}
            {log?.user?.email ? (
              <div className="text-[11px] text-muted-foreground">
                {log.user.email}
              </div>
            ) : null}
          </Field>
          <Field label="Entity">
            {log?.entity || "—"}
            {log?.entityId ? (
              <div className="truncate text-[11px] font-mono text-muted-foreground">
                {log.entityId}
              </div>
            ) : null}
          </Field>
          <Field label="IP Address">
            {log?.ipAddress ? (
              <code className="font-mono text-xs">{log.ipAddress}</code>
            ) : (
              "—"
            )}
          </Field>
          <Field label="Log ID">
            {log?.id ? (
              <code className="font-mono text-[11px] text-muted-foreground">
                {log.id}
              </code>
            ) : (
              "—"
            )}
          </Field>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Metadata
          </p>
          <ScrollArea className="max-h-72 rounded-md border bg-muted/40">
            <pre className="overflow-x-auto p-3 text-[11px] leading-relaxed font-mono">
              {pretty}
            </pre>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="text-sm">{children}</div>
    </div>
  );
}
