import type { LucideIcon } from "lucide-react";
import { CircleCheck, Database } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";

interface PhasePlaceholderProps {
  title: string;
  description: string;
  phase: number;
  icon: LucideIcon;
  planned: string[];
}

export function PhasePlaceholder({
  title,
  description,
  phase,
  icon: Icon,
  planned,
}: PhasePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={<Badge variant="outline">Planned · Phase {phase}</Badge>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon className="size-4 text-emerald-600" aria-hidden="true" />
              What this section will include
            </CardTitle>
            <CardDescription>
              This route is part of the dashboard shell. The feature is scheduled for Phase{" "}
              {phase}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {planned.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm">
                  <CircleCheck
                    className="mt-0.5 size-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4 text-muted-foreground" aria-hidden="true" />
              Foundation ready
            </CardTitle>
            <CardDescription>
              The PostgreSQL tables, JPA entities, and repositories for this feature were
              created in Phase 2.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            The remaining work is the REST API, service rules, Server Actions, and this
            user interface.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
