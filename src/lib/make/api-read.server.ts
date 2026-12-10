import type { AccountPayload } from "./account";
import { searchChunks } from "./knowledge";

export function scenarioSummaries(payload: AccountPayload) {
  return (payload.scenarios || []).map((scenario) => ({
    id: scenario.id,
    name: scenario.name,
    description: scenario.description,
    status: scenario.status,
    scheduling: scenario.scheduling,
    modules: scenario.modules?.length || 0,
    lastRunAt: scenario.lastRunAt || null,
    operations: scenario.operations || 0,
  }));
}

export function scenarioDetail(payload: AccountPayload, id: string) {
  const scenario = (payload.scenarios || []).find((item) => item.id === id);
  if (!scenario) return null;
  const { versions: _versions, ...rest } = scenario;
  return rest;
}

export function executionSummaries(payload: AccountPayload, limit = 10) {
  const cap = Math.max(1, Math.min(20, Math.floor(limit) || 10));
  return (payload.executions || []).slice(0, cap).map((execution) => ({
    id: execution.id,
    scenarioId: execution.scenarioId,
    status: execution.status,
    operations: execution.operations,
    startedAt: execution.startedAt,
    finishedAt: execution.finishedAt,
    durationMs: execution.finishedAt ? Math.max(0, new Date(execution.finishedAt).getTime() - new Date(execution.startedAt).getTime()) : null,
  }));
}

export function datastoreSummaries(payload: AccountPayload) {
  return (payload.stores || []).map((store) => ({
    id: store.id,
    name: store.name,
    records: store.records?.length || 0,
  }));
}

function recordText(record: Record<string, unknown>): string {
  const preferred = record.chunk ?? record.text ?? record.value;
  if (typeof preferred === "string" && preferred.trim()) return preferred;
  const clean: Record<string, unknown> = { ...record };
  delete clean._id;
  delete clean._at;
  return JSON.stringify(clean);
}

export function searchKnowledge(payload: AccountPayload, query: string, storeName: string | undefined, limit = 3) {
  const stores = (payload.stores || []).filter((store) => !storeName || store.name === storeName || store.id === storeName);
  const docs: { text: string; store: string }[] = [];
  for (const store of stores) {
    for (const record of store.records || []) {
      docs.push({ text: recordText(record as Record<string, unknown>), store: store.name });
    }
  }
  const hits = searchChunks(query, docs.map((doc) => doc.text), limit);
  return {
    query,
    results: hits.map((hit) => ({ text: hit.text, score: hit.score, store: docs[hit.index]?.store || "" })),
  };
}
