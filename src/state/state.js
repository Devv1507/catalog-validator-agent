/**
 * State definition for catalog-validator LangGraph
 */

import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { Annotation } from '@langchain/langgraph';

const AgentState = Annotation.Root({
    input: Annotation,  // Last writer wins
    messages: Annotation,  // Messages array - only updated by sequential nodes and finalizer
    context: Annotation,  // Merge objects
    // Individual result fields for each node to avoid parallel update conflicts
    concat_alerts_result: Annotation,  // concat_alerts node result
    data_analisis_result: Annotation,  // data_analisis node result
    http_changed_event_result: Annotation,  // http_changed_event node result
    send_defined_alert_result: Annotation,  // send_defined_alert node result,
    finalizer_result: Annotation,  // Finalizer result
    currentStage: Annotation,  // Last writer wins
    error: Annotation,  // Last writer wins
    metadata: Annotation,  // Merge objects
});

function createInitialState(inputData, options = {}) {
    /**
     * Create initial state for the graph.
     * 
     * @param {any} inputData - Initial input data
     * @param {object} options - Additional state parameters
     * @returns {object} Initial agent state
     */
    return {
        input: inputData,
        messages: [new HumanMessage(String(inputData))],
        context: options.context || {},
        results: options.results || {},
        currentStage: options.currentStage || null,
        error: options.error || null,
        metadata: options.metadata || {},
    };
}

function updateState(currentState, updates = {}) {
    /**
     * Update the current state with new values.
     * 
     * @param {object} currentState - Current state
     * @param {object} updates - State updates
     * @returns {object} Updated state
     */
    return {
        input: updates.input !== undefined ? updates.input : currentState.input,
        messages: updates.messages !== undefined ? updates.messages : currentState.messages,
        context: updates.context !== undefined ? updates.context : currentState.context,
        results: updates.results !== undefined ? updates.results : currentState.results,
        currentStage: updates.currentStage !== undefined ? updates.currentStage : currentState.currentStage,
        error: updates.error !== undefined ? updates.error : currentState.error,
        metadata: updates.metadata !== undefined ? updates.metadata : currentState.metadata,
    };
}

function getStageResult(state, stage) {
    /**
     * Get result from a specific stage.
     * 
     * @param {AgentState} state - Current state
     * @param {string} stage - Stage name
     * @returns {any} Stage result or null
     */
    const resultField = `${stage}_result`;
    return state[resultField] || null;
}

function setStageResult(state, stage, result) {
    /**
     * Set result for a specific stage.
     * 
     * @param {AgentState} state - Current state
     * @param {string} stage - Stage name
     * @param {any} result - Stage result
     * @returns {AgentState} Updated state
     */
    // Return only the fields that need to be updated for LangGraph parallel execution
    // Don't update currentStage in parallel nodes to avoid conflicts
    const resultField = `${stage}_result`;
    return {
        [resultField]: result
    };
}

function addMessage(state, message) {
    /**
     * Add a message to the conversation.
     * 
     * @param {AgentState} state - Current state
     * @param {BaseMessage} message - Message to add
     * @returns {AgentState} Updated state
     */
    // Return only the messages field for LangGraph parallel execution
    return {
        messages: [message]
    };
}

function setError(state, error) {
    /**
     * Set error in the state.
     * 
     * @param {AgentState} state - Current state
     * @param {string} error - Error message
     * @returns {AgentState} Updated state
     */
    // Return only the error field for LangGraph parallel execution
    return {
        error: error
    };
}

function clearError(state) {
    /**
     * Clear error from the state.
     * 
     * @param {AgentState} state - Current state
     * @returns {AgentState} Updated state
     */
    // Return only the error field for LangGraph parallel execution
    return {
        error: null
    };
}

export {
    AgentState,
    createInitialState,
    updateState,
    getStageResult,
    setStageResult,
    addMessage,
    setError,
    clearError
};
