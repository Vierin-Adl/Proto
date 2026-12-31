"use client";

import { DownloadIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SendRecord } from "@/lib/history/history";
import { loadPdf } from "@/lib/history/pdf-files";
import { downloadBlob } from "./download";

function statusOf(record: SendRecord) {
  if (record.status === "sent") return { label: "Sent", variant: "secondary" as const };
  if (record.status === "failed") return { label: "Failed", variant: "destructive" as const };
  return { label: record.status === "sending" ? "Sending / unconfirmed" : "Unconfirmed", variant: "outline" as const };
}

export function HistoryCard({ records, profileNames }: { records: SendRecord[]; profileNames: Map<string, string> }) {
  async function download(record: SendRecord) {
    const pdf = await loadPdf(record.id).catch(() => undefined);
    if (pdf) downloadBlob(pdf, record.filename);
    else toast.error("The PDF is no longer stored in this browser.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sending history</CardTitle>
        <CardDescription>
          Kept only in this browser. Other devices and browsers don&apos;t see it, and clearing site data deletes it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing sent yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {["Period", "Profile", "File", "Recipient", "Sent at", "Status", "Gmail message ID", ""].map((head, i) => (
                  <TableHead key={i}>{head || <span className="sr-only">Download</span>}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => {
                const status = statusOf(record);
                return (
                  <TableRow key={record.id}>
                    <TableCell>{String(record.month).padStart(2, "0")}.{record.year}</TableCell>
                    <TableCell>{profileNames.get(record.profileId) ?? `${record.profileName} (deleted)`}</TableCell>
                    <TableCell>{record.filename}</TableCell>
                    <TableCell>{record.recipient}</TableCell>
                    <TableCell>{new Date(record.sentAt).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={status.variant} title={record.error}>{status.label}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{record.messageId ?? "—"}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" aria-label={`Download ${record.filename}`} onClick={() => download(record)}>
                        <DownloadIcon />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
