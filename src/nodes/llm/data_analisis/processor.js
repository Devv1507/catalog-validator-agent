/**
 * DataAnalisis LLM node processor
 */

import { BaseLLMNode } from '../../../base.js';
import { getPrompts } from './prompts.js';
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';

export class DataAnalisisLLMNode extends BaseLLMNode {
  constructor(config = null) {
    super('data_analisis', config);
  }

  async process(inputData) {
    try {
      // Execute with timeout (longer for LLM calls)
      const result = await Promise.race([
        this._execute_data_analisis_llm_logic(inputData),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout in data_analisis after 60 seconds')), 60000)
        )
      ]);

      return {
        node: this.node_name,
        status: 'success',
        result: result
      };
    } catch (error) {
      console.error(`Error in ${this.node_name}:`, error.message);
      throw error;
    }
  }

  async _execute_data_analisis_llm_logic(inputData) {
    // Implement your LLM logic here
    const prompts = getPrompts();
    const modelConfig = this.config.getNodeModelConfig(this.node_name);
    const model_name = modelConfig.name;
    const system_prompt = prompts.system || 'You are a helpful AI assistant.';
    const user_prompt = prompts.user || 'Please process the following input: {input}';
    const data = inputData;
    
    const llm = new ChatOpenAI({ model: model_name });
    const messages = [
      new SystemMessage(system_prompt),
      new HumanMessage(user_prompt.replace('{input}', JSON.stringify(data)))
    ];
    const response = await llm.invoke(messages);
    return response.content;
  }
}