'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileText,
  Loader2,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import {
  createActivity,
  toggleActivityCompleted,
  createLeadNote,
} from '@/modules/activities/actions';
import { consultCommercialAssistant } from '@/modules/proposals/actions';
import type { CommercialAssistantOutput } from '@/modules/proposals/schemas';
import type { Activity, LeadNote, SalesProposal } from '@/types';
import type { ActivityPriority, ActivityType, NoteType } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

export function LeadCrmWidgets({
  businessId,
  initialNotes,
  initialActivities,
  proposals,
}: {
  businessId: string;
  initialNotes: LeadNote[];
  initialActivities: Activity[];
  proposals: SalesProposal[];
}) {
  // Notes state
  const [noteType, setNoteType] = useState<NoteType>('general');
  const [noteContent, setNoteContent] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  // Activities state
  const [actType, setActType] = useState<ActivityType>('follow_up');
  const [actTitle, setActTitle] = useState('');
  const [actDueAt, setActDueAt] = useState('');
  const [actPriority, setActPriority] = useState<ActivityPriority>('medium');
  const [actBusy, setActBusy] = useState(false);

  // Commercial Assistant state
  const [question, setQuestion] = useState('Qual o melhor próximo passo para fechar este lead?');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [assistantHistory, setAssistantHistory] = useState<
    { question: string; answer: CommercialAssistantOutput }[]
  >([]);

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setNoteBusy(true);
    const res = await createLeadNote({
      businessId,
      noteType,
      content: noteContent,
    });
    setNoteBusy(false);
    if (!res.error) setNoteContent('');
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!actTitle.trim()) return;
    setActBusy(true);
    const res = await createActivity({
      businessId,
      type: actType,
      title: actTitle,
      dueAt: actDueAt || undefined,
      priority: actPriority,
    });
    setActBusy(false);
    if (!res.error) {
      setActTitle('');
      setActDueAt('');
    }
  }

  async function handleConsultAssistant(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAssistantBusy(true);
    setAssistantError(null);
    const res = await consultCommercialAssistant({
      businessId,
      question,
    });
    setAssistantBusy(false);
    if (res.error) {
      setAssistantError(res.error);
      return;
    }
    if (res.data) {
      setAssistantHistory((prev) => [
        { question, answer: res.data! },
        ...prev,
      ]);
    }
  }

  return (
    <div className="space-y-6">
      {/* Commercial Assistant Trigger + Proposals */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="outline" size="sm">
                <Bot className="size-4" />
                Consultar Assistente Comercial (IA)
              </Button>
            }
          />
          <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Assistente Comercial (IA)</SheetTitle>
            </SheetHeader>
            <div className="mt-4 space-y-4">
              <form onSubmit={handleConsultAssistant} className="space-y-3">
                <Textarea
                  rows={3}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Pergunte sobre objeções, abordagem ou próximo passo..."
                />
                {assistantError && (
                  <p className="text-xs text-destructive">{assistantError}</p>
                )}
                <Button type="submit" size="sm" disabled={assistantBusy}>
                  {assistantBusy ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Consultando…
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      Consultar IA
                    </>
                  )}
                </Button>
              </form>

              <div className="space-y-3">
                {assistantHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[var(--color-border)] p-3 space-y-2 text-sm"
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      Pergunta: {item.question}
                    </p>
                    <p>{item.answer.situationSummary}</p>
                    <div className="rounded bg-muted/40 p-2 text-xs space-y-1">
                      <p className="font-semibold">
                        Próximo passo ({item.answer.nextStepRecommendation.urgency}):{' '}
                        {item.answer.nextStepRecommendation.action}
                      </p>
                      <p className="text-muted-foreground">
                        {item.answer.nextStepRecommendation.rationale}
                      </p>
                    </div>
                    {item.answer.suggestedMessage && (
                      <div className="rounded border border-dashed border-[var(--color-border)] p-2 text-xs">
                        <p className="font-medium mb-1">Sugestão de mensagem:</p>
                        <p>{item.answer.suggestedMessage}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <Button variant="outline" size="sm" render={<Link href="/proposals" />}>
          <FileText className="size-4" />
          Gerar Proposta
        </Button>
      </div>

      {/* Notes + Activities grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Notes widget */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquarePlus className="size-4" />
              Notas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddNote} className="space-y-2">
              <div className="flex gap-2">
                <Select
                  value={noteType}
                  onValueChange={(v) => setNoteType((v as NoteType) ?? 'general')}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">Geral</SelectItem>
                    <SelectItem value="call">Ligação</SelectItem>
                    <SelectItem value="meeting">Reunião</SelectItem>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Adicionar nota rápida..."
                />
                <Button type="submit" size="sm" disabled={noteBusy}>
                  Salvar
                </Button>
              </div>
            </form>

            {initialNotes.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Nenhuma nota registrada.
              </p>
            ) : (
              <div className="divide-y divide-[var(--color-border)] max-h-60 overflow-y-auto">
                {initialNotes.map((n) => (
                  <div key={n.id} className="py-2 text-sm space-y-0.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <Badge variant="outline">{n.note_type}</Badge>
                      <span>{new Date(n.created_at).toLocaleString('pt-BR')}</span>
                    </div>
                    <p>{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activities & Follow-ups widget */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="size-4" />
              Atividades e Follow-ups
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddActivity} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={actType}
                  onValueChange={(v) => setActType((v as ActivityType) ?? 'follow_up')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="follow_up">Follow-up</SelectItem>
                    <SelectItem value="call">Ligação</SelectItem>
                    <SelectItem value="meeting">Reunião</SelectItem>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="task">Tarefa</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={actPriority}
                  onValueChange={(v) =>
                    setActPriority((v as ActivityPriority) ?? 'medium')
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Baixa</SelectItem>
                    <SelectItem value="medium">Média</SelectItem>
                    <SelectItem value="high">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Input
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="Título do follow-up..."
                />
                <Input
                  type="datetime-local"
                  value={actDueAt}
                  onChange={(e) => setActDueAt(e.target.value)}
                  className="w-44"
                />
                <Button type="submit" size="sm" disabled={actBusy}>
                  Criar
                </Button>
              </div>
            </form>

            {initialActivities.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Nenhuma atividade agendada.
              </p>
            ) : (
              <div className="divide-y divide-[var(--color-border)] max-h-60 overflow-y-auto">
                {initialActivities.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 py-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void toggleActivityCompleted(
                          a.id,
                          businessId,
                          !a.is_completed
                        )
                      }
                      className="flex items-center gap-2 text-left"
                    >
                      {a.is_completed ? (
                        <CheckCircle2 className="size-4 text-green-600 shrink-0" />
                      ) : (
                        <Circle className="size-4 text-muted-foreground shrink-0" />
                      )}
                      <span
                        className={
                          a.is_completed ? 'line-through text-muted-foreground' : ''
                        }
                      >
                        {a.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge variant="outline">{a.priority}</Badge>
                      {a.due_at && (
                        <span>{new Date(a.due_at).toLocaleDateString('pt-BR')}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Linked proposals */}
      {proposals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Propostas Vinculadas</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--color-border)] text-sm">
            {proposals.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2">
                <Link
                  href={`/proposals/${p.id}`}
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  {p.title}
                </Link>
                <Badge variant="outline">{p.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
