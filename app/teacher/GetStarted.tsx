"use client";
import { ArrowRight, CheckCircle2, Circle, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui";

/** Onboarding checklist for a class that has no students yet. */
export function GetStarted({ joinCode, steps }: { joinCode: string; steps: { materials: boolean; assignments: boolean; questions: boolean; skills: number } }) {
  const [copied, setCopied] = useState(false);
  const items = [
    {
      done: steps.materials,
      title: "Upload your course material",
      text: steps.skills ? "The tutor answers from it with page citations, and its topics are added to the class skill map." : "Your class has no skills yet. Upload material and its topics become the skill map.",
      href: "/teacher/content?tab=materials",
      cta: "Content",
    },
    { done: steps.assignments, title: "Create a coding assignment", text: "Describe it in a sentence; AI drafts the task and tests, verified before you publish.", href: "/teacher/assignments", cta: "Assignments" },
    { done: steps.questions, title: "Generate practice questions", text: "AI questions wait in your review queue until you approve them.", href: "/teacher/content?tab=queue", cta: "Review queue" },
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-5 animate-rise">
      <Card className="p-6 text-center">
        <div className="text-[13px] text-muted">Students join with this code</div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(joinCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="mx-auto mt-3 flex items-center gap-3 rounded-xl px-4 py-2 font-mono text-4xl font-semibold tracking-[0.25em] text-accent-strong hover:bg-surface-2"
          title="Copy"
        >
          {joinCode}
          <Copy className="h-5 w-5 text-faint" />
        </button>
        <div className="mt-2 text-[12px] text-faint">{copied ? "Copied!" : "They enter it on their Today page, or via “Join another class” in the sidebar."}</div>
      </Card>
      <Card className="divide-y divide-line-soft">
        <div className="px-5 py-4 text-[14.5px] font-medium">Get your class ready</div>
        {items.map((it) => (
          <Link key={it.title} href={it.href} className="group flex items-center gap-4 px-5 py-4 last:rounded-b-2xl hover:bg-surface-2">
            {it.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-good" /> : <Circle className="h-5 w-5 shrink-0 text-faint" />}
            <div className="min-w-0 flex-1">
              <div className={`text-[14px] font-medium ${it.done ? "text-muted line-through" : ""}`}>{it.title}</div>
              <div className="text-[12.5px] text-muted">{it.text}</div>
            </div>
            <span className="hidden text-[12.5px] text-faint group-hover:text-fg sm:block">{it.cta}</span>
            <ArrowRight className="h-4 w-4 text-faint group-hover:text-fg" />
          </Link>
        ))}
      </Card>
      <p className="text-center text-[12.5px] text-faint">Once students join and start practising, this page turns into your class dashboard: skill mastery, misconceptions, and who needs help.</p>
    </div>
  );
}
