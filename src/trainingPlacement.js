export const placementModeLabel = {
  joint: "Joint training",
  independent: "Independent runs",
};

export function trainingPlacement(settings) {
  const value = settings?.training_placement;
  const valid = Array.isArray(value?.workers) && Object.hasOwn(placementModeLabel, value.mode) &&
    value.workers.every(worker => typeof worker?.node_name === "string" && Array.isArray(worker.gpu_ids));
  return valid ? value : null;
}

export function placementGpuCount(settings) {
  const placement = trainingPlacement(settings);
  return placement?.workers.reduce((total, worker) => total + (worker.gpu_ids?.length || 0), 0);
}

export function placementWorkers(settings) {
  const placement = trainingPlacement(settings);
  if (placement) return placement.workers;
  const primary = settings.node_name ? [{ node_name: settings.node_name, gpu_ids: settings.gpu_ids || [] }] : [];
  return settings.lora_peer_node ? [...primary,
    { node_name: settings.lora_peer_node, gpu_ids: [settings.lora_peer_gpu || "0"] },
  ] : primary;
}
