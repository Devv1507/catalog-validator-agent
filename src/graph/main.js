/**
 * Main LangGraph for catalog-validator
 */

import { StateGraph, START, END, Annotation } from '@langchain/langgraph';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { startTracing, endTracing } from '@handit.ai/handit-ai';

import Config from '../config.js';
import { getGraphNodes } from './nodes/index.js';

// Define the state schema with individual result fields for parallel execution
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

class CatalogValidatorGraph {
    constructor(config) {
        this.config = config;
        this.graph = this._buildGraph();
    }
    
    _buildGraph() {
        /**
         * Build the LangGraph state graph from configuration.
         * 
         * @returns {StateGraph} Configured StateGraph instance
         */
        // Create the graph
        const graph = new StateGraph(AgentState);
        
        // Add nodes from graph configuration
        const nodes = getGraphNodes(this.config);
        
        for (const [nodeId, nodeConfig] of Object.entries(this.config.graph_config.nodes || {})) {
            if (nodes[nodeId]) {
                graph.addNode(nodeId, nodes[nodeId]);
            }
        }
        
        // Always ensure finalizer node is available for parallel execution
        // This is required for all agents to enable parallelization and data merging
        if (!this.config.graph_config.nodes || !this.config.graph_config.nodes.finalizer) {
            if (nodes.finalizer) {
                graph.addNode("finalizer", nodes.finalizer);
            } else {
                // Create a default finalizer node if none exists
                graph.addNode("finalizer", this._createDefaultFinalizerNode());
            }
        }
        
        // Add edges from graph configuration
        this._addConfiguredEdges(graph);
        
        // Compile the graph
        return graph.compile();
    }
    
    _addConfiguredEdges(graph) {
        /**
         * Add edges from graph configuration.
         * 
         * @param {StateGraph} graph - StateGraph instance
         */
        const graphConfig = this.config.graph_config;
        
        // Add regular edges
        for (const edge of graphConfig.edges || []) {
            const fromNode = edge.from;
            const toNode = edge.to;
            
            if (fromNode === 'START') {
                graph.addEdge(START, toNode);
            } else if (toNode === 'END') {
                graph.addEdge(fromNode, END);
            } else {
                graph.addEdge(fromNode, toNode);
            }
        }
        
        // Add conditional edges
        for (const conditionalEdge of graphConfig.conditional_edges || []) {
            const fromNode = conditionalEdge.from;
            const conditionFunc = conditionalEdge.condition || 'defaultCondition';
            const routes = conditionalEdge.routes || [];
            
            // Create route mapping
            const routeMap = {};
            for (const route of routes) {
                const condition = route.condition;
                const toNode = route.to;
                if (toNode === 'END') {
                    routeMap[condition] = END;
                } else {
                    routeMap[condition] = toNode;
                }
            }
            
            // Add conditional edge
            graph.addConditionalEdges(
                fromNode,
                this['_' + conditionFunc] || this._defaultCondition,
                routeMap
            );
        }
    }
    
    _defaultCondition(state) {
        /**
         * Default condition function for conditional edges.
         * 
         * @param {AgentState} state - Current agent state
         * @returns {string} Condition string
         */
        return 'continue';
    }
    
    _addPipelineEdges(graph) {
        /**
         * Add edges for pipeline-style orchestration (sequential).
         * 
         * @param {StateGraph} graph - StateGraph instance
         */
        const stages = this.config.agent_stages;
        
        // Add edges in sequence
        for (let i = 0; i < stages.length - 1; i++) {
            graph.addEdge(stages[i], stages[i + 1]);
        }
        
        // Add edge from last stage to END
        if (stages.length > 0) {
            graph.addEdge(stages[stages.length - 1], END);
        }
    }
    
    _addRouterEdges(graph) {
        /**
         * Add edges for router-style orchestration (branching).
         * 
         * @param {StateGraph} graph - StateGraph instance
         */
        const stages = this.config.agent_stages;
        
        if (stages.length >= 2) {
            // First stage routes to others
            graph.addEdge(stages[0], stages[1]);
            
            // Add conditional routing logic
            // TODO: Implement conditional routing based on state
            for (let i = 1; i < stages.length; i++) {
                graph.addEdge(stages[i], END);
            }
        }
    }
    
    _addStateGraphEdges(graph) {
        /**
         * Add edges for state-graph orchestration (complex state management).
         * 
         * @param {StateGraph} graph - StateGraph instance
         */
        const stages = this.config.agent_stages;
        
        if (!stages || stages.length === 0) {
            return;
        }
        
        // Add entrypoint from START to first stage
        graph.addEdge(START, stages[0]);
        
        // Add simple sequential edges
        for (let i = 0; i < stages.length; i++) {
            const stage = stages[i];
            const nextStage = stages[i + 1];
            
            if (nextStage) {
                // Add edge to next stage
                graph.addEdge(stage, nextStage);
            } else {
                // Last stage goes to END
                graph.addEdge(stage, END);
            }
        }
    }
    
    _getNextStage(state) {
        /**
         * Determine the next stage based on current state.
         * 
         * @param {AgentState} state - Current agent state
         * @returns {string} Next stage name or "end"
         */
        // TODO: Implement conditional logic based on state
        // For now, always continue to next stage
        return 'continue';
    }
    
    _createDefaultFinalizerNode() {
        /**
         * Create a default finalizer node for merging parallel execution results.
         * 
         * @returns {Function} Finalizer node function
         */
        return async function finalizerNode(state) {
            /**
             * Default finalizer node that merges results from parallel execution.
             * 
             * This node consolidates all results from parallel branches and prepares
             * the final output for the agent.
             * 
             * @param {AgentState} state - Current agent state with results from all parallel nodes
             * @returns {AgentState} Updated state with merged final results
             */
            try {
                // Get all results from parallel execution
                const allResults = state.results || {};
                
                // Merge all results into a final output
                const finalOutput = {
                    merged_results: allResults,
                    execution_summary: {
                        total_stages: Object.keys(allResults).length,
                        completed_stages: Object.keys(allResults),
                        finalization_timestamp: new Date().toISOString()
                    }
                };
                
                // Create new state without circular references
                const updatedResults = { ...(state.results || {}) };
                updatedResults.finalizer = finalOutput;
                
                const updatedMessages = [...(state.messages || [])];
                const { AIMessage } = await import('@langchain/core/messages');
                const finalMessage = new AIMessage(`Finalizer: Merged results from ${Object.keys(allResults).length} parallel stages`);
                updatedMessages.push(finalMessage);
                
                // Return new state with proper structure
                return {
                    input: state.input,
                    messages: updatedMessages,
                    context: state.context || {},
                    results: updatedResults,
                    currentStage: 'finalizer',
                    error: state.error,
                    metadata: state.metadata || {}
                };
                
            } catch (error) {
                // Handle finalizer errors gracefully
                return {
                    input: state.input,
                    messages: state.messages || [],
                    context: state.context || {},
                    results: state.results || {},
                    currentStage: 'finalizer',
                    error: `Finalizer error: ${error.message}`,
                    metadata: state.metadata || {}
                };
            }
        };
    }
    
    async execute(inputData) {
        /**
         * Execute the graph with input data.
         * 
         * @param {any} inputData - Input data for the graph
         * @returns {any} Graph execution result
         */
        startTracing({ agent: 'catalog-validator_graph' });
        try {
            // Prepare initial state
            const initialState = {
                input: inputData,
                messages: [new HumanMessage(typeof inputData === 'string' ? inputData : JSON.stringify(inputData))],
                context: {},
                results: {},
                currentStage: this.config.agent_stages[0] || null,
                error: null,
                metadata: {}
            };
            
            // Execute the graph
            const result = await this.graph.invoke(initialState);
            
            return result;
        } finally {
            endTracing();
        }
    }
    
    getGraphInfo() {
        /**
         * Get information about the graph structure.
         * 
         * @returns {object} Graph information dictionary
         */
        return {
            nodes: Object.keys(this.graph.nodes || {}),
            edges: Object.keys(this.graph.edges || {}),
            orchestrationStyle: 'state-graph',
            stages: this.config.agent_stages
        };
    }
}

function createGraph(config) {
    /**
     * Create and return a configured graph instance.
     * 
     * @param {Config} config - Configuration object
     * @returns {CatalogValidatorGraph} Configured graph instance
     */
    return new CatalogValidatorGraph(config);
}

export { CatalogValidatorGraph, createGraph };
