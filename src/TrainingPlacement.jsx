import React from "react";
import { trainingNodeName } from "./trainingNodeResources.js";
import { placementGpuCount, placementModeLabel } from "./trainingPlacement.js";

function GpuChoices({ devices, chosen, onChange, disabled, nodeName }) {
  const choices = devices.map(device => ({
    id: String(device.gpu_device), label: device.name || "GPU", available: true,
  }));
  for (const id of chosen) {
    if (!choices.some(device => device.id === id)) choices.push({ id, label: "Unavailable", available: false });
  }
  return <fieldset className="wf-gpu-options">
    <legend className="sr-only">GPUs on {nodeName}</legend>
    {choices.map(device => <label key={device.id}>
      <input type="checkbox" checked={chosen.includes(device.id)} disabled={disabled}
        onChange={event => onChange(event.target.checked ? [...chosen, device.id] : chosen.filter(id => id !== device.id))} />
      {device.label} · {device.id}
    </label>)}
    {!choices.length && <p className="list-detail">This node has no GPU telemetry.</p>}
  </fieldset>;
}

export default function TrainingPlacementEditor({ id, mode, workers, nodes, devicesOn, disabled, registeredExecutor, onChange }) {
  const selectedNodes = new Set(workers.map(worker => worker.node_name));
  const availableNodes = nodes.filter(node => !selectedNodes.has(trainingNodeName(node)));
  const gpuCount = placementGpuCount({ training_placement: { mode, workers } });
  const group = Object.hasOwn(placementModeLabel, mode);
  const label = node => node.label || trainingNodeName(node);
  const updateWorker = (index, replacement) => onChange(mode, workers.map((worker, i) => i === index ? replacement : worker));

  return <div className="wf-training-placement">
    <label htmlFor={id}>Execution mode</label>
    <select id={id} className="text-input" value={mode} disabled={disabled}
      onChange={event => onChange(event.target.value, workers)}>
      <option value="single">Single placement</option>
      {Object.entries(placementModeLabel).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
    </select>
    {group && <>
      <p className="list-detail">
        {mode === "joint" ? "The selected GPUs train one model together. The first worker coordinates the group."
          : "Each selected GPU runs a separate copy of this training action. The first worker coordinates the group."}
      </p>
      <p className="list-detail">{registeredExecutor ? "Use the same verified artifacts on all workers."
        : "Prepare identical verified inputs at the same local paths on each worker."}</p>
      <div className="wf-placement-workers">
        {workers.map((worker, index) => {
          const nodeId = id + "-node-" + index;
          const choices = nodes.filter(node => {
            const name = trainingNodeName(node);
            return name === worker.node_name || !selectedNodes.has(name);
          });
          return <fieldset key={worker.node_name} className="wf-placement-worker">
            <legend>{index === 0 ? "Primary worker" : "Worker " + (index + 1)}</legend>
            <label htmlFor={nodeId}>{index === 0 ? "Primary node" : "Worker " + (index + 1) + " node"}</label>
            <select id={nodeId} className="text-input" value={worker.node_name} disabled={disabled}
              onChange={event => updateWorker(index, { node_name: event.target.value, gpu_ids: [] })}>
              {!choices.some(node => trainingNodeName(node) === worker.node_name) &&
                <option value={worker.node_name} disabled>{worker.node_name} · unavailable</option>}
              {choices.map(node => <option key={trainingNodeName(node)} value={trainingNodeName(node)}>{label(node)}</option>)}
            </select>
            <GpuChoices nodeName={worker.node_name} devices={devicesOn(worker.node_name)} chosen={worker.gpu_ids || []}
              disabled={disabled} onChange={gpu_ids => updateWorker(index, { ...worker, gpu_ids })} />
            {workers.length > 1 && <div className="toolbar">
              {index > 0 && <button className="ghost-button" type="button" disabled={disabled}
                onClick={() => onChange(mode, [worker, ...workers.filter((_, i) => i !== index)])}>Make {worker.node_name} primary</button>}
              <button className="ghost-button" type="button" disabled={disabled}
                onClick={() => onChange(mode, workers.filter((_, i) => i !== index))}>Remove {worker.node_name}</button>
            </div>}
          </fieldset>;
        })}
      </div>
      {!disabled && availableNodes.length > 0 && <>
        <label htmlFor={id + "-add"}>Add worker</label>
        <select id={id + "-add"} className="text-input" value="" onChange={event =>
          onChange(mode, [...workers, { node_name: event.target.value, gpu_ids: [] }])}>
          <option value="" disabled>{workers.length ? "Select another node" : "Select the primary node"}</option>
          {availableNodes.map(node => <option key={trainingNodeName(node)} value={trainingNodeName(node)}>{label(node)}</option>)}
        </select>
      </>}
      <p className="list-detail" role="status">
        {gpuCount} GPU{gpuCount === 1 ? "" : "s"} selected.
        {(gpuCount < 2 || workers.some(worker => !worker.gpu_ids?.length)) &&
          " Select at least two GPUs and at least one per worker."}
      </p>
    </>}
  </div>;
}
