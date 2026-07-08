import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";

export default function BackupLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-48" />
      </div>
      <Card>
        <CardContent className="p-4 space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-20 w-64" />
        </CardContent>
      </Card>
    </div>
  );
}
