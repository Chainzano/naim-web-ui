import { expect, test } from "vitest";
import { withResources } from "./trainingParameterResources.js";

test("offers compatible storage mixtures and excludes unrelated model families", () => {
  const resources = { artifacts:[
    { id:"speech", name:"Reader", kind:"model", family:"stt", storage_node:"storage-a" },
    { id:"images", name:"Image model", kind:"model", family:"diffusion" },
    { id:"mix", name:"Four sources", kind:"dataset", format:"naim-speech-mixture-v1", storage_node:"storage-a" },
    { id:"leaf", name:"Speech", kind:"dataset", format:"naim-speech-dataset-v1", storage_node:"storage-a" },
    { id:"table", name:"Table", kind:"dataset", format:"naim-records-v1" },
  ] };
  const model = withResources({ "x-naim-resource":{ collection:"artifacts", match:{ kind:"model", family:["stt"] } } }, [], resources);
  expect(model.oneOf.map(item => item.const)).toEqual(["speech"]);
  const data = withResources({ "x-naim-resource":{ collection:"artifacts", match:{ kind:"dataset", format:["naim-speech-dataset-v1", "naim-speech-mixture-v1"] } } }, [], resources);
  expect(data.oneOf.map(item => item.const)).toEqual(["mix", "leaf"]);
  expect(data.oneOf[0].title).toContain("storage-a");
});

test("offers only the nodes with reported GPUs for CUDA work", () => {
  const nodes = [{ value:"compute-b", label:"compute-b (compute)" }, { node_name:"storage-a" }];
  const schema = { format:"naim:cuda-node" };
  expect(withResources(schema, nodes, { gpu_nodes:["compute-b", "removed"] }).oneOf).toEqual([{ const:"compute-b", title:"compute-b (compute)" }]);
  for (const resources of [{ gpu_nodes:[] }, {}]) {
    expect(withResources(schema, nodes, resources).oneOf).toEqual([{ const:"", title:"No node reports CUDA GPUs" }]);
  }
});
