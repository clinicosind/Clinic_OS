// Sends the work to Claude's batch service, which costs half the normal price and takes up to a day.
import Anthropic from "@anthropic-ai/sdk";
import type { Ai, AiReply, Model } from "./pipeline.ts";

export function claude(model: Model): Ai {
  const client = new Anthropic();
  return {
    model,
    async submit(requests) {
      const batch = await client.messages.batches.create({
        requests: requests.map((r) => ({
          custom_id: r.id,
          params: {
            model,
            max_tokens: r.maxTokens,
            system: r.system,
            messages: [{ role: "user" as const, content: r.prompt }],
            output_config: { effort: "medium" as const, format: { type: "json_schema" as const, schema: r.schema as Record<string, unknown> } },
          },
        })),
      }, { maxRetries: 0 }); // A repeated send could pay twice.
      return batch.id;
    },
    async results(id) {
      while ((await client.messages.batches.retrieve(id)).processing_status !== "ended") await new Promise((r) => setTimeout(r, 60_000));
      const replies: AiReply[] = [];
      for await (const { custom_id, result } of await client.messages.batches.results(id)) {
        if (result.type !== "succeeded") {
          replies.push({ id: custom_id, text: "", problem: `The AI service reported: ${result.type}.`, inputTokens: 0, outputTokens: 0 });
          continue;
        }
        const { content, stop_reason, usage } = result.message;
        replies.push({
          id: custom_id,
          text: content.map((block) => (block.type === "text" ? block.text : "")).join(""),
          problem: stop_reason === "end_turn" ? null : `The AI stopped early (${stop_reason}).`,
          inputTokens: usage.input_tokens,
          outputTokens: usage.output_tokens,
        });
      }
      return replies;
    },
  };
}
