import {
  AgentWorkflowRunner,
  FileWorkflowRunStore,
  workflowRunStoreToolJournal,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
  toolStep,
} from "@future-agi/omega-core";

export async function workflow({ id, stages, saved, save, folder }) {
  const tools = new ToolRegistry();
  const steps = [inputStep()];

  for (const [name, stage] of Object.entries(stages)) {
    tools.register(
      tool({
        name,
        description: name,
        inputSchema: {},
        execute: () => stage(),
      }),
    );
    steps.push(toolStep(name, name, { arguments: {} }));
  }

  steps.push(outputStep("final", { inputFrom: "input" }));
  const definition = defineWorkflow({ id, name: id, steps }).workflow;
  const runtime = new OmegaRuntime({
    tools,
    providers: new ProviderRegistry(),
  });
  const runner = new AgentWorkflowRunner({
    runtime,
    agents: [],
    journal: workflowRunStoreToolJournal(new FileWorkflowRunStore(`${folder}/${id}`), id),
    onEvent({ kind, workflowRunId, checkpoint }) {
      if (kind === "workflow.checkpointed") save({ workflowRunId, checkpoint });
    },
  });

  const result = saved
    ? await runner.resume(
        definition,
        { input: saved.checkpoint.state.input },
        saved,
      )
    : await runner.run(definition, { input: {} });

  if (result.status !== "succeeded") {
    throw new Error(
      result.error?.message ?? `Workflow ${id}: ${result.status}`,
    );
  }
  return result;
}
