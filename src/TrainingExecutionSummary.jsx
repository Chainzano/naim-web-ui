import React from "react";
import { placementGpuCount } from "./trainingPlacement.js";

const label = key => key.replaceAll("_", " ");
const display = value => typeof value === "object" ? JSON.stringify(value) : String(value);

export function connectedParameters(graph, selected, stages) {
  const edge = graph.edges.find(item => item.target === selected && item.targetHandle === "parameters");
  if (!edge) return null;
  const source = graph.nodes.find(node => node.id === edge.source);
  const stage = stages?.find(item => item.key === edge.source);
  const values = stage?.result?.outputs?.[edge.sourceHandle || "output"]?.parameters;
  const ranges = source?.settings?.parameters?.space ?? {};
  const keys = Object.keys(values ?? ranges);
  return { source, keys, values, ranges };
}

function searchRange(range) {
  if (range?.choices?.length) return range.choices.map(display).join(", ");
  if (Number.isFinite(range?.low) && Number.isFinite(range?.high)) {
    return `${display(range.low)} to ${display(range.high)}`;
  }
  return null;
}

export function ParameterSource({ connection, sourceName, recovery, schema, values }) {
  const keys = values ? Object.keys(values) : connection?.keys ?? [];
  return <section className="wf-execution-summary" aria-label="Parameter source">
    <h5>Parameter source</h5>
    {recovery ? <p>Recovery checkpoint supplies the parameter values.</p> :
      connection ? <p>Source: {sourceName || "Connected search"}. {keys.length > 0 && "Other values use the action settings."}</p> :
      <p>Manual values from the action settings.</p>}
    {!recovery && connection && (keys.length ? <dl>
      {keys.map(key => {
        const resolved = Object.hasOwn(values ?? {}, key);
        const range = !resolved && searchRange(connection.ranges?.[key]);
        return <div key={key}><dt>{schema?.properties?.[key]?.title || label(key)}</dt>
          <dd>{resolved ? display(values[key]) : <>Waiting for search{range && <><br /><span className="list-detail">{range}</span></>}</>}</dd>
        </div>;
      })}
    </dl> : <p className="list-detail">Waiting for the connected output to declare its values.</p>)}
  </section>;
}

export function actionTime(settings, definition, config, availableHours, sharedHours) {
  const requested = Number(settings.max_minutes) * 60;
  const peerGpuCount = (settings.method ?? "sft_lora") === "sft_lora" && settings.lora_peer_node &&
    definition?.fields.some(field => field.key === "lora_peer_node") ? 1 : 0;
  const gpuCount = placementGpuCount(settings) ?? ((settings.gpu_ids?.length || 0) + peerGpuCount);
  if (!gpuCount || !Number.isFinite(requested) || requested <= 0 ||
      !definition?.fields.some(field => field.key === "max_minutes")) return null;
  const recorded = Number.isFinite(config?.workflow_deadline_seconds);
  const deadline = recorded ? config.workflow_deadline_seconds :
    Math.min(requested, Math.max(0, availableHours ?? Infinity) * 3600 / gpuCount);
  const checkpoint = definition.outputs?.some(port => port.type === "checkpoint");
  const reserve = Math.min(checkpoint ? 120 : 30, deadline / 2);
  // Current executors reserve shutdown time in the worker. Legacy jobs store the reduced limit.
  const runtime = config?.max_runtime_seconds;
  const effective = recorded && !config.executor_manifest && Number.isFinite(runtime) && runtime < deadline
    ? runtime : deadline - reserve;
  const requiredHours = deadline * gpuCount / 3600;
  const sharedShortage = !recorded && Number.isFinite(sharedHours) && sharedHours + 1e-12 < requiredHours;
  return { requested, deadline, effective, reserve: deadline - effective, recorded, sharedShortage };
}

export function ActionTimeSummary({ time }) {
  if (!time) return null;
  const seconds = value => `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} s`;
  return <section className="wf-execution-summary" aria-label="Action time">
    <h5>{time.recorded ? "Recorded action time" : "Estimated action time"}</h5>
    <dl>
      <div><dt>Requested limit</dt><dd>{seconds(time.requested)}</dd></div>
      <div><dt>GPU deadline</dt><dd>{seconds(time.deadline)}</dd></div>
      <div><dt>Shutdown reserve</dt><dd>{seconds(time.reserve)}</dd></div>
      <div><dt>Effective training window</dt><dd>{seconds(time.effective)}</dd></div>
    </dl>
    {time.deadline < time.requested && <p className="list-detail">The available run GPU budget reduces this time limit.</p>}
    {time.sharedShortage && <p className="list-detail">The action must wait until the shared GPU budget has enough time for this allocation.</p>}
    {!time.recorded && time.deadline <= 10 && <p className="list-detail">More than 10 seconds of GPU time must be available to start this action.</p>}
  </section>;
}

export function InputLimitWarnings({ parameters }) {
  const rowLimits = Object.entries(parameters?.row_limits || {}).filter(([, value]) => value > 0);
  const tokenLimits = ["max_tokens", "max_seq_length", "question_tokens", "answer_tokens"]
    .filter(key => parameters?.[key] > 0).map(key => `${label(key)}: ${parameters[key]}`);
  const sampleCount = parameters?.periodic_validation_max_rows || parameters?.sample_count || parameters?.max_rows_per_split;
  if (!rowLimits.length && !tokenLimits.length && !(sampleCount > 0)) return null;
  return <section className="wf-execution-summary" aria-label="Input limits">
    <h5>Input limits</h5>
    {rowLimits.length > 0 && <p>Source row limits apply: {rowLimits.map(([split, value]) => `${split}: ${value}`).join(", ")}. A sampled check measures only the selected rows.</p>}
    {sampleCount > 0 && <p>This action uses a sample of up to {sampleCount} records.</p>}
    {tokenLimits.length > 0 && <p>Text can be truncated at the configured token limits: {tokenLimits.join(", ")}.</p>}
  </section>;
}

export function TrainingOutcome({ stage, report = stage?.job?.result || stage?.result, titled }) {
  const stageReport = stage?.result;
  const modelStop = outcome => Object.values(outcome?.outputs ?? {}).find(value => value.kind === "model" && value.stop_reason)?.stop_reason;
  const stop = report?.stop_reason || stageReport?.stop_reason || modelStop(report) || modelStop(stageReport);
  const error = stage?.error_message || stage?.job?.error_message;
  const rejection = report?.rejection_reason;
  const reasons = [...new Set([error, rejection, stage?.checkpoint_recovery_error].filter(Boolean))];
  if (!stop && !reasons.length) return null;
  return <div className="wf-execution-summary">
    {titled && <h5>{stage.label || stage.key}</h5>}
    {stop && <p><strong>Stop reason:</strong> {label(stop)}</p>}
    {reasons.map(reason => <p key={reason}><strong>Issue:</strong> {reason}</p>)}
  </div>;
}

export function TrainingResultLimits({ report, action, showAcceptanceReasons = true }) {
  const { source_rows: source, evaluated_rows: evaluated, overlap_rows: overlap, sampled } = report.coverage || {};
  const { truncated_rows: truncated, truncated_targets: targets, empty_targets: empty, max_tokens: tokenLimit } = report.evaluation || {};
  const experimental = report.status === "experimental";
  const reasons = Array.isArray(report.reasons) ? report.reasons.filter(reason => typeof reason === "string" && reason) : [];
  const failedChecks = Array.isArray(report.checks) ? report.checks.filter(check => check.passed === false) : [];
  const rejected = reasons.length
    ? (showAcceptanceReasons || !experimental ? reasons : [])
    : failedChecks.map(check => `${check.metric}: measured ${display(check.actual)}, limit ${check.operator} ${display(check.target ?? check.value)}`);
  const hasCoverage = Number.isFinite(evaluated) && Number.isFinite(source);
  if (!hasCoverage && !sampled && !(overlap > 0) && !(truncated > 0) && !(targets > 0) && !(empty > 0) && !(tokenLimit > 0) &&
      !rejected.length && report.status !== "rejected") return null;
  return <section className="wf-execution-summary" aria-label="Result coverage and limits">
    <h5>Result coverage and limits</h5>
    {action && <p><strong>{action}</strong></p>}
    {sampled && <p>The check uses a sample of the source data.</p>}
    {hasCoverage && <p>Evaluated {evaluated.toLocaleString()} of {source.toLocaleString()} source rows.{!sampled && evaluated < source && " The check covers part of the source."}</p>}
    {overlap > 0 && <p>Cross-split matches: {overlap.toLocaleString()}.</p>}
    {tokenLimit > 0 && <p>Effective token limit per row: {tokenLimit.toLocaleString()}.</p>}
    {truncated > 0 && <p>Rows with truncated text: {truncated.toLocaleString()}.</p>}
    {targets > 0 && <p>Rows with truncated targets: {targets.toLocaleString()}.</p>}
    {empty > 0 && <p>Rows without scored targets: {empty.toLocaleString()}.</p>}
    {report.status === "rejected" && <p><strong>Result rejected</strong></p>}
    {experimental && rejected.length > 0 && <p><strong>Acceptance checks did not pass</strong></p>}
    {rejected.length > 0 && <ul>{[...new Set(rejected)].map(reason => <li key={reason}>{reason}</li>)}</ul>}
  </section>;
}
