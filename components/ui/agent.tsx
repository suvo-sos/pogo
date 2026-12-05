"use client";

// shadcn Agent card — describes an agent before it runs: its name and
// model, the system prompt it follows, the tools it may call (each opening
// into its input schema), and the shape of what it returns.
//
// This follows the shadcn.io Agent API (Agent, AgentHeader, AgentContent,
// AgentInstructions, AgentTools, AgentTool, AgentOutput). The registry
// install needs a free shadcn.io account token, so the component is
// vendored here instead, built on this project's shadcn Card + Badge.
// Tool rows are a lightweight collapsible (no Accordion dep); schemas
// render as plain JSON in a scrollable block (no syntax highlighter dep).

import * as React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function Agent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <Card data-slot="agent" className={cn("w-full", className)} {...props} />;
}

export function AgentHeader({
  name,
  model,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { name: string; model?: string }) {
  return (
    <div
      data-slot="agent-header"
      className={cn("flex items-center gap-3 border-b px-5 py-4", className)}
      {...props}
    >
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ffb703] text-base font-bold text-[#14101f]"
      >
        ✦
      </span>
      <span data-slot="agent-name" className="min-w-0 flex-1 truncate text-base font-semibold">
        {name}
      </span>
      {model ? (
        <Badge data-slot="agent-model" variant="secondary" className="shrink-0">
          {model}
        </Badge>
      ) : null}
      {children}
    </div>
  );
}

export function AgentContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="agent-content" className={cn("space-y-5 px-5 py-4", className)} {...props} />;
}

function AgentLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </div>
  );
}

export function AgentInstructions({
  label = "Instructions",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { label?: string }) {
  return (
    <div data-slot="agent-instructions" className={className} {...props}>
      <AgentLabel>{label}</AgentLabel>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{children}</p>
    </div>
  );
}

type AgentToolsContextValue = {
  open: string[];
  toggle: (value: string) => void;
};

const AgentToolsContext = React.createContext<AgentToolsContextValue | null>(null);

export function AgentTools({
  label = "Tools",
  value,
  defaultValue = [],
  onValueChange,
  multiple = true,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  label?: string;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
}) {
  const [inner, setInner] = React.useState<string[]>(defaultValue);
  const open = value ?? inner;
  const toggle = React.useCallback(
    (v: string) => {
      const next = open.includes(v)
        ? open.filter((x) => x !== v)
        : multiple
          ? [...open, v]
          : [v];
      if (value === undefined) setInner(next);
      onValueChange?.(next);
    },
    [open, multiple, value, onValueChange],
  );
  return (
    <div data-slot="agent-tools" className={className} {...props}>
      <AgentLabel>{label}</AgentLabel>
      <AgentToolsContext.Provider value={{ open, toggle }}>
        <div className="overflow-hidden rounded-lg border">{children}</div>
      </AgentToolsContext.Provider>
    </div>
  );
}

export type AgentToolDef = {
  description?: string;
  jsonSchema?: Record<string, unknown>;
  inputSchema?: Record<string, unknown>;
};

function schemaToJson(schema: Record<string, unknown> | undefined): string {
  if (!schema) return "{}";
  try {
    return JSON.stringify(schema, null, 2);
  } catch {
    return "{}";
  }
}

export function AgentTool({
  tool,
  value,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tool: AgentToolDef; value: string }) {
  const ctx = React.useContext(AgentToolsContext);
  const isOpen = ctx ? ctx.open.includes(value) : false;
  const schema = tool.jsonSchema ?? tool.inputSchema;
  return (
    <div data-slot="accordion-item" className={cn("border-b last:border-b-0", className)} {...props}>
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => ctx?.toggle(value)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-muted/50"
        >
          <span className="truncate">{tool.description ?? "No description"}</span>
          <span aria-hidden className={cn("shrink-0 transition-transform", isOpen && "rotate-180")}>
            ▾
          </span>
        </button>
      </h3>
      {isOpen ? (
        <div className="border-t px-4 py-3">
          <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 font-mono text-xs leading-relaxed">
            {schemaToJson(schema)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

export function AgentOutput({
  schema,
  label = "Output",
  language: _language = "typescript",
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { schema: string; label?: string; language?: string }) {
  return (
    <div data-slot="agent-output" className={className} {...props}>
      <AgentLabel>{label}</AgentLabel>
      <pre className="max-h-72 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed">
        {schema}
      </pre>
    </div>
  );
}
