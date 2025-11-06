/**
 * Prompts for data_analisis LLM node
 */

export function getPrompts() {
  return {
    system: "You are a helpful AI assistant in the data_analisis node.",
    user: "Please process the following input: {input}",
    examples: []
  };
}