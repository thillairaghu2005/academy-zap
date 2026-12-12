"use client";

import * as React from "react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import {
  ArrowRight,
  Award,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";

import type { Course, CourseLesson } from "@/lib/contracts/content";
import { useAnnounce } from "@/components/providers/live-region-provider";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { feedback } from "@/lib/feedback";
import {
  getLabScenario,
  getKnowledgeCheckQuestions,
} from "@/lib/courses/skillbuild-helpers";
import { getLessonContent } from "@/lib/courses/lesson-content";

function CodeBlock({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [copied, setCopied] = React.useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const lang = match ? match[1] : "";
  const codeText = String(children).replace(/\n$/, "");

  const onCopy = () => {
    navigator.clipboard.writeText(codeText);
    setCopied(true);
    toast.success("Code copied to clipboard", { position: "top-center" });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-border bg-zinc-950 text-xs shadow-xs">
      <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-900 text-[11px]">
        <span className="font-semibold uppercase tracking-wider font-mono text-zinc-300">
          {lang || "CODE"}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-sans font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Copy code snippet"
        >
          {copied ? <CheckCheck className="size-3.5 text-white" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div className="p-4 overflow-x-auto bg-zinc-950 text-zinc-100 font-mono text-xs leading-relaxed whitespace-pre select-text selection:bg-primary/35 selection:text-white">
        {codeText}
      </div>
    </div>
  );
}

/** Zapsters Enterprise Article Lesson Viewer with Architecture Callouts & Key Takeaways */
export function SkillBuildArticleBody({ lesson, course }: { lesson: CourseLesson; course: Course }) {
  const content = React.useMemo(() => {
    return getLessonContent(course.title, course.category, lesson.title, lesson.id);
  }, [course.title, course.category, lesson.title, lesson.id]);

  const body = content.body || lesson.preview_body?.trim();

  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-10 shadow-xs space-y-6">
      {/* Lesson Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
          {lesson.title}
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Part of {course.title} · Curriculum standard v2.4
        </p>
      </div>

      {/* Markdown Body */}
      <div className="max-w-none text-sm leading-7 text-muted-foreground [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_p]:my-3 [&_li]:my-1.5 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-foreground [&_hr]:my-6 [&_hr]:border-border [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:text-foreground [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_th]:border [&_th]:border-border [&_th]:bg-surface-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-foreground [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSanitize]}
          components={{
            pre({ children }) {
              return <>{children}</>;
            },
            code({ className, children, ...props }) {
              const isInline = !className && !String(children).includes("\n");
              if (isInline) {
                return (
                  <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-foreground border border-border/50" {...props}>
                    {children}
                  </code>
                );
              }
              return <CodeBlock className={className}>{children}</CodeBlock>;
            },
          }}
        >
          {body}
        </ReactMarkdown>
      </div>

      {/* Architecture Best Practice Callout Box */}
      <div className="rounded-xl border border-border bg-secondary/20 p-4 sm:p-5 text-sm space-y-2">
        <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
          <Lightbulb className="size-4 text-foreground" aria-hidden="true" />
          <span>{content.bestPractice.title}</span>
        </div>
        <p className="text-xs sm:text-sm text-foreground leading-relaxed">
          {content.bestPractice.description}
        </p>
      </div>

      {/* Key Takeaways Card */}
      {content.keyTakeaways && content.keyTakeaways.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-1 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-foreground font-semibold text-xs uppercase tracking-wider">
            <CheckCircle2 className="size-4 text-foreground" aria-hidden="true" />
            <span>Key Takeaways</span>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            {content.keyTakeaways.map((takeaway, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Check className="size-3.5 text-foreground shrink-0 mt-0.5" aria-hidden="true" />
                <span>{takeaway}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Zapsters Builder Lab & Cloud Sandbox Interactive Simulator */
export function SkillBuildLabSandbox({
  course,
  lesson,
  onCompleteLab,
}: {
  course: Course;
  lesson: CourseLesson;
  onCompleteLab: () => void;
}) {
  const labData = React.useMemo(() => getLabScenario(course, lesson), [course, lesson]);
  const [completedTasks, setCompletedTasks] = React.useState<Set<string>>(() => new Set());
  const [executedCommands, setExecutedCommands] = React.useState<Set<string>>(() => new Set());
  const [terminalOutput, setTerminalOutput] = React.useState<string>(labData.cliSamples[0]!.output);
  const [activeCommand, setActiveCommand] = React.useState<string>(labData.cliSamples[0]!.command);
  const [labVerified, setLabVerified] = React.useState(false);

  const toggleTask = (taskId: string) => {
    setCompletedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const runCommand = (cmd: string, output: string) => {
    setActiveCommand(cmd);
    setExecutedCommands((prev) => new Set(prev).add(cmd));
    setTerminalOutput(`$ ${cmd}\n\n${output}`);
    toast.success(`Executed simulated command: ${cmd.slice(0, 32)}…`);
  };

  const handleValidateLab = () => {
    if (completedTasks.size < labData.tasks.length) {
      toast.error(
        `Complete all ${labData.tasks.length} lab steps (${completedTasks.size}/${labData.tasks.length} checked) before validating.`,
      );
      return;
    }
    if (executedCommands.size === 0) {
      toast.error("Run at least one verification command in the simulated shell before validating.");
      return;
    }
    setTerminalOutput(
      `$ zapsters-audit --evaluate --standard CIS-v1.4\n\n[SIMULATED SANDBOX VALIDATOR] Evaluating local session state on ${labData.region}...\n[PASS] All ${labData.tasks.length} Lab Objectives Verified!\n[SUCCESS] Simulated Lab Exercise Completed.`,
    );
    setLabVerified(true);
    toast.success("All simulated lab tasks verified and recorded.");
    onCompleteLab();
  };

  return (
    <div className="space-y-6">
      {/* Sandbox Status Bar */}
      <div className="rounded-xl border border-border bg-neutral-950 p-4 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Simulated Browser Sandbox
              </span>
              <Badge variant="outline" className="text-[10px] border-neutral-700 text-neutral-200 bg-neutral-900">
                Simulated Session
              </Badge>
            </div>
            <p className="text-[11px] text-neutral-400 font-mono mt-0.5">
              Environment: {labData.region} · Runs locally in browser (distinct from live infrastructure)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-neutral-400">
            Tasks: {completedTasks.size}/{labData.tasks.length}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={handleValidateLab}
            className="text-xs border-neutral-700 bg-neutral-900 text-white hover:bg-neutral-800 gap-1.5"
          >
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Validate Lab
          </Button>
        </div>
      </div>

      {/* Lab Overview Card */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div>
          <Badge variant="outline" className="text-[10px] uppercase border-border bg-secondary text-foreground mb-2">
            Hands-on Lab Exercise
          </Badge>
          <h3 className="font-display text-xl font-bold text-foreground">
            {labData.scenarioTitle}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
            {labData.architectureSummary}
          </p>
        </div>

        {/* Architecture Topology View */}
        <div className="p-4 rounded-xl border border-border bg-surface-1 space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
            Lab Architecture Topology
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {labData.topologyNodes.map((node, i) => (
              <React.Fragment key={node.id}>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium text-foreground">
                  <Server className="size-3 text-foreground shrink-0" aria-hidden="true" />
                  <span>{node.label}</span>
                </div>
                {i < labData.topologyNodes.length - 1 && (
                  <ArrowRight className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Step-by-Step Task Checklist */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              Step-by-Step Lab Tasks ({completedTasks.size} of {labData.tasks.length} Completed)
            </span>
            <span className="text-xs font-medium text-foreground">
              {Math.round((completedTasks.size / labData.tasks.length) * 100)}% Complete
            </span>
          </div>

          <div className="space-y-2.5">
            {labData.tasks.map((task) => {
              const isDone = completedTasks.has(task.id);
              return (
                <button
                  key={task.id}
                  type="button"
                  aria-pressed={isDone}
                  onClick={() => toggleTask(task.id)}
                  className={cn(
                    "w-full text-left flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isDone
                      ? "border-border bg-secondary/40 text-foreground"
                      : "border-border bg-surface-1 hover:bg-surface-2/60 text-muted-foreground",
                  )}
                >
                  <div
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-md border text-xs mt-0.5 transition-colors",
                      isDone
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-transparent",
                    )}
                  >
                    <Check className="size-3.5 stroke-[3]" aria-hidden="true" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <p className={cn("text-xs sm:text-sm font-semibold", isDone ? "text-foreground" : "text-foreground/90")}>
                      {task.title}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {task.description}
                    </p>
                    {task.cliHint && (
                      <div className="pt-1 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                        <Terminal className="size-3" aria-hidden="true" />
                        <code>{task.cliHint}</code>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Embedded Interactive Web Terminal / Cloud Shell */}
        <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-lg mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-2.5 border-b border-slate-800 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-mono">
              <Terminal className="size-3.5 text-slate-300" aria-hidden="true" />
              <span>cloudshell@zapsters-sandbox:~$ {activeCommand}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">Click runnable command:</span>
              <div className="flex gap-1.5">
                {labData.cliSamples.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => runCommand(s.command, s.output)}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-slate-200 hover:text-white border border-slate-700 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    CMD {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 font-mono text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
            {terminalOutput}
          </div>
        </div>

        {/* Verification Button */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Complete the steps above and check the verification button to record progress.
          </p>
          <Button
            onClick={handleValidateLab}
            className="font-bold text-xs gap-1.5"
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            {labVerified ? "Lab Completed & Verified" : "Run Automated Verification Check"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Zapsters Scenario-based Knowledge Check & Assessment Engine (10 Questions) */
export function SkillBuildKnowledgeCheck({
  course,
  lesson,
  onPassed,
}: {
  course: Course;
  lesson: CourseLesson;
  onPassed: () => void;
}) {
  const questions = React.useMemo(() => getKnowledgeCheckQuestions(course, lesson), [course, lesson]);
  const [selectedAnswers, setSelectedAnswers] = React.useState<Record<string, number>>({});
  const [revealed, setRevealed] = React.useState(false);
  const announce = useAnnounce();

  const isFinal =
    lesson.title.toLowerCase().includes("final") ||
    lesson.title.toLowerCase().includes("assessment");

  const answeredCount = Object.keys(selectedAnswers).length;

  const handleSelect = (questionId: string, index: number) => {
    if (revealed) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: index }));
  };

  const handleCheck = () => {
    setRevealed(true);
    let correctCount = 0;
    questions.forEach((q) => {
      if (selectedAnswers[q.id] === q.correctIndex) correctCount++;
    });
    const scorePct = Math.round((correctCount / questions.length) * 100);
    if (scorePct >= 80) {
      announce(
        isFinal
          ? "Final Comprehensive Assessment Passed! Certification Benchmark Attained!"
          : "Module Quiz Passed! Benchmark Attained.",
      );
      feedback.success();
      feedback.xp(isFinal ? 100 : 50);
      toast.success(
        isFinal
          ? `Congratulations! Passed Final Assessment with ${scorePct}%.`
          : `Passed Module Quiz with ${scorePct}% score.`,
      );
      onPassed();
    } else {
      announce("Assessment not passed. You can review the rationales and retry.");
      toast.error(`Scored ${scorePct}%. 80% passing grade required (minimum 8 of 10).`);
    }
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setRevealed(false);
  };

  const correctCount = revealed
    ? questions.filter((q) => selectedAnswers[q.id] === q.correctIndex).length
    : 0;
  const scorePct = revealed ? Math.round((correctCount / questions.length) * 100) : 0;
  const isPassed = revealed && scorePct >= 80;

  return (
    <div className="space-y-6">
      {/* Assessment Header Card */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {isFinal ? <Award className="size-7 text-primary shrink-0" aria-hidden="true" /> : <Lightbulb className="size-7 text-primary shrink-0" aria-hidden="true" />}
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-foreground">
                {isFinal ? `Final Comprehensive Assessment: ${course.title}` : lesson.title}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isFinal
                  ? "Accredited Capstone Exam · Cross-Module Verification"
                  : "End-of-Module Verification Quiz · 10 Graded Questions"}
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-xs font-semibold px-2.5 py-1 border-border bg-secondary text-foreground"
          >
            {isFinal ? "Graded Final Assessment · 80% to Pass" : "10 Questions · 80% Benchmark"}
          </Badge>
        </div>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {isFinal
            ? `Demonstrate comprehensive mastery across all curriculum pillars of ${course.title}. Answer all 10 scenario-based questions to earn your official digital credential.`
            : "Review each realistic enterprise scenario, apply the architectural best practices learned in this module, and select the best technical solution."}
        </p>

        {/* Live Answering Progress Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
          <span className="text-muted-foreground">
            Progress:{" "}
            <strong className="text-foreground">
              {answeredCount} of {questions.length} Questions Answered
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <Progress
              value={(answeredCount / questions.length) * 100}
              className="w-32 sm:w-40 h-2 bg-muted"
              indicatorClassName="bg-primary"
            />
            <span className="font-mono text-xs font-semibold text-primary">
              {Math.round((answeredCount / questions.length) * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Questions list */}
      <div className="space-y-5">
        {questions.map((q, qIndex) => {
          const selected = selectedAnswers[q.id];
          const isCorrect = selected === q.correctIndex;

          return (
            <div key={q.id} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-semibold text-primary uppercase tracking-wider">
                  Question {qIndex + 1} of {questions.length} · {q.domain}
                </span>
                {revealed && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs font-semibold border-border bg-secondary",
                      isCorrect ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {isCorrect ? "Correct" : "Incorrect"}
                  </Badge>
                )}
              </div>

              {q.scenario && (
                <div className="p-3.5 rounded-xl bg-surface-1 border border-border/80 text-xs sm:text-sm text-foreground/90 leading-relaxed font-sans">
                  <span className="font-bold text-foreground block text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                    Scenario:
                  </span>
                  {q.scenario}
                </div>
              )}

              <p className="text-sm font-semibold text-foreground leading-relaxed">
                {q.question}
              </p>

              <div className="space-y-2">
                {q.options.map((option, optIdx) => {
                  const isSelected = selected === optIdx;
                  const isOptionCorrect = optIdx === q.correctIndex;

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelect(q.id, optIdx)}
                      disabled={revealed}
                      className={cn(
                        "w-full flex items-start gap-3 p-3.5 rounded-xl border text-left text-xs sm:text-sm transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        !revealed && isSelected
                          ? "border-primary bg-primary/10 text-foreground font-medium"
                          : !revealed
                            ? "border-border bg-surface-1 hover:border-border/80 hover:bg-surface-2 text-muted-foreground hover:text-foreground"
                            : isOptionCorrect
                              ? "border-primary/50 bg-primary/10 text-foreground font-medium"
                              : isSelected && !isOptionCorrect
                                ? "border-border bg-secondary/50 text-muted-foreground"
                                : "border-border bg-card opacity-50",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-bold mt-0.5",
                          !revealed && isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : revealed && isOptionCorrect
                              ? "border-primary bg-primary text-primary-foreground"
                              : revealed && isSelected
                                ? "border-border bg-secondary text-muted-foreground"
                                : "border-border text-muted-foreground",
                        )}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="leading-relaxed">{option}</span>
                    </button>
                  );
                })}
              </div>

              {/* Rationale feedback */}
              {revealed && (
                <div
                  className={cn(
                    "p-4 rounded-xl border text-xs sm:text-sm leading-relaxed space-y-1.5",
                    isCorrect
                      ? "border-border bg-secondary/50 text-foreground"
                      : "border-border bg-secondary/30 text-foreground",
                  )}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    {isCorrect ? (
                      <CheckCircle2 className="size-4 text-foreground" aria-hidden="true" />
                    ) : (
                      <HelpCircle className="size-4 text-foreground" aria-hidden="true" />
                    )}
                    <span>Technical Rationale:</span>
                  </div>
                  <p className="text-muted-foreground">{q.explanation}</p>
                  <p className="text-[11px] font-mono text-muted-foreground/80 pt-1">
                    Citation: {q.documentationRef}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Assessment Action Strip */}
      <div className="p-5 rounded-2xl border border-border bg-card flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          {revealed ? (
            <div className="space-y-0.5">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                {isFinal ? "Final Certification Result" : "Module Quiz Result"}
              </span>
              <p className="text-lg font-bold font-display text-foreground">
                Score: {scorePct}% · {isPassed ? "Passed (>= 80%)" : "Needs Review (< 80%)"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isPassed
                  ? "Topic verified! Your score has been recorded to your learning record."
                  : `You answered ${correctCount} of ${questions.length} correctly. Review the technical rationales and retake when ready.`}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {answeredCount === questions.length
                ? "All 10 questions answered! Click submit to evaluate your score."
                : `Answer all 10 questions to submit (${answeredCount} of ${questions.length} completed). Minimum 80% required to pass.`}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {revealed ? (
            <Button variant="outline" size="sm" onClick={handleReset} className="text-xs gap-1.5">
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retake Assessment
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleCheck}
              disabled={answeredCount < questions.length}
              className="font-bold text-xs gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Submit & Check Answers
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
