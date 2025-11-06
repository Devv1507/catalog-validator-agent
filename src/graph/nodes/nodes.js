/**
 * Graph nodes for catalog-validator LangGraph
 */

import { AIMessage } from '@langchain/core/messages';
import { startTracing, endTracing } from '@handit.ai/handit-ai';
import { setStageResult, addMessage, setError, clearError } from '../../state/index.js';


async function data_analisis_node(state) {
    /**
     * DataAnalisis LLM node for processing information.
     * 
     * @param {AgentState} state - Current agent state
     * @returns {AgentState} Updated state with LLM results
     */
    startTracing({ agent: 'catalog-validator_data_analisis' });
    try {
        clearError(state);
        
        // Get input data
        const inputData = state.input || state.results?.previous_stage || '';
        
        // Import and use the actual node processor
        const { DataAnalisisLLMNode } = await import('../../nodes/llm/data_analisis/processor.js');
        const nodeProcessor = new DataAnalisisLLMNode();
        
        // Execute the actual LLM logic
        const nodeResult = await nodeProcessor.process(inputData);
        const llmResult = nodeResult?.result || nodeResult;
        
        // Save ONLY the result to avoid parallel execution conflicts
        return setStageResult(state, 'data_analisis', llmResult);
        
    } catch (error) {
        return setError(state, `DataAnalisis error: ${error.message}`);
    } finally {
        endTracing();
    }
}
async function http_changed_event_tool_node(state) {
    /**
     * HttpChangedEvent tool node for executing actions.
     * 
     * @param {AgentState} state - Current agent state
     * @returns {AgentState} Updated state with tool results
     */
    startTracing({ agent: 'catalog-validator_http_changed_event' });
    try {
        clearError(state);
        
        // Get input data
        const inputData = state.input || state.results?.previous_stage || '';
        
        // Import and use the actual tool processor
        const { HttpChangedEventToolNode } = await import('../../nodes/tools/http_changed_event/processor.js');
        const toolProcessor = new HttpChangedEventToolNode();
        
        // Execute the actual tool logic
        const toolResult = await toolProcessor.process(inputData);
        const result = toolResult?.result || toolResult;
        
        // Save ONLY the result to avoid parallel execution conflicts
        return setStageResult(state, 'http_changed_event', result);
        
    } catch (error) {
        return setError(state, `HttpChangedEvent tool error: ${error.message}`);
    } finally {
        endTracing();
    }
}
async function concat_alerts_tool_node(state) {
    /**
     * ConcatAlerts tool node for executing actions.
     * 
     * @param {AgentState} state - Current agent state
     * @returns {AgentState} Updated state with tool results
     */
    startTracing({ agent: 'catalog-validator_concat_alerts' });
    try {
        clearError(state);
        
        // Get input data
        const inputData = state.input || state.results?.previous_stage || '';
        
        // Import and use the actual tool processor
        const { ConcatAlertsToolNode } = await import('../../nodes/tools/concat_alerts/processor.js');
        const toolProcessor = new ConcatAlertsToolNode();
        
        // Execute the actual tool logic
        const toolResult = await toolProcessor.process(inputData);
        const result = toolResult?.result || toolResult;
        
        // Save ONLY the result to avoid parallel execution conflicts
        return setStageResult(state, 'concat_alerts', result);
        
    } catch (error) {
        return setError(state, `ConcatAlerts tool error: ${error.message}`);
    } finally {
        endTracing();
    }
}
async function send_defined_alert_tool_node(state) {
    /**
     * SendDefinedAlert tool node for executing actions.
     * 
     * @param {AgentState} state - Current agent state
     * @returns {AgentState} Updated state with tool results
     */
    startTracing({ agent: 'catalog-validator_send_defined_alert' });
    try {
        clearError(state);
        
        // Get input data
        const inputData = state.input || state.results?.previous_stage || '';
        
        // Import and use the actual tool processor
        const { SendDefinedAlertToolNode } = await import('../../nodes/tools/send_defined_alert/processor.js');
        const toolProcessor = new SendDefinedAlertToolNode();
        
        // Execute the actual tool logic
        const toolResult = await toolProcessor.process(inputData);
        const result = toolResult?.result || toolResult;
        
        // Save ONLY the result to avoid parallel execution conflicts
        return setStageResult(state, 'send_defined_alert', result);
        
    } catch (error) {
        return setError(state, `SendDefinedAlert tool error: ${error.message}`);
    } finally {
        endTracing();
    }
}

/**
 * Finalizer node that merges results from parallel execution.
 * 
 * This node consolidates all results from parallel branches and prepares
 * the final output for the agent. It's automatically included in all agents
 * to enable parallelization and data merging.
 * 
 * @param {AgentState} state - Current agent state with results from all parallel nodes
 * @returns {AgentState} Updated state with merged final results
 */
async function finalizerNode(state) {
    try {
        // Get all results from individual result fields
        const allResults = {
            concat_alerts: state.concat_alerts_result,
            data_analisis: state.data_analisis_result,
            http_changed_event: state.http_changed_event_result,
            send_defined_alert: state.send_defined_alert_result
        };
        
        // Filter out null results
        const validResults = Object.fromEntries(
            Object.entries(allResults).filter(([key, value]) => value !== null)
        );
        
        // Merge all results into a final output
        const finalOutput = {
            merged_results: validResults,
            execution_summary: {
                total_stages: Object.keys(validResults).length,
                completed_stages: Object.keys(validResults),
                finalization_timestamp: new Date().toISOString()
            }
        };
        
        const { AIMessage } = await import('@langchain/core/messages');
        
        // Create messages for all completed stages
        const stageMessages = Object.entries(validResults).map(([stage, result]) => {
            const stageName = stage.toUpperCase();
            return new AIMessage(`${stageName}: ${JSON.stringify(result)}`);
        });
        
        // Add finalizer message
        const finalMessage = new AIMessage(`Finalizer: Merged results from ${Object.keys(validResults).length} parallel stages`);
        const allMessages = [...stageMessages, finalMessage];
        
        // Return only the fields that need to be updated
        return {
            finalizer_result: finalOutput,
            messages: allMessages,
            currentStage: 'finalizer'
        };
        
    } catch (error) {
        // Handle finalizer errors gracefully
        return {
            finalizer_result: null,
            currentStage: 'finalizer',
            error: `Finalizer error: ${error.message}`
        };
    }
}

/**
 * Get all available graph nodes including finalizer
 * @returns {Object} Object containing all node functions including finalizer
 */
function getGraphNodes() {
    return {
        data_analisis: data_analisis_node,
        http_changed_event: http_changed_event_tool_node,
        concat_alerts: concat_alerts_tool_node,
        send_defined_alert: send_defined_alert_tool_node,
        finalizer: finalizerNode
    };
}

/**
 * Create a custom node function
 * @param {string} nodeName - Name of the node
 * @param {Function} nodeFunction - Function to execute
 * @returns {Function} Node function
 */
function createCustomNode(nodeName, nodeFunction) {
    return async function(state) {
        startTracing({ agent: `${nodeName}_custom` });
        try {
            return await nodeFunction(state);
        } finally {
            endTracing();
        }
    };
}

export {
    data_analisis_node,
    http_changed_event_tool_node,
    concat_alerts_tool_node,
    send_defined_alert_tool_node,
    finalizerNode,
    getGraphNodes,
    createCustomNode
};
