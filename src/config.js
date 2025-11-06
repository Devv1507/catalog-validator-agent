/**
 * Simple configuration for catalog-validator
 * Only includes what's actually needed for the agent to run.
 */

class Config {
    /**
     * Simple configuration class - only essential properties.
     * The generator handles folder/file structure based on JSON config.
     */
    
    constructor() {
        // Basic project info
        this.project_name = 'catalog-validator';
        this.framework = 'langgraph';
        
        // Runtime info
        this.runtime_type = 'express';
        this.port = 3000;
        
        // Graph configuration for complex routing
        // This is the primary configuration - users can modify this for parallel execution, conditional routing, etc.
        // The finalizer node is ALWAYS included to enable parallelization and data merging
        this.graph_config = {
            nodes: {
                "concat_alerts": {"node_name": "concat_alerts"},
                "data_analisis": {"node_name": "data_analisis"},
                "http_changed_event": {"node_name": "http_changed_event"},
                "send_defined_alert": {"node_name": "send_defined_alert"},
                "finalizer": {"node_name": "finalizer", "type": "finalizer", "description": "Merges results from parallel execution"}
            },
            edges: [
                {"from": "START", "to": "concat_alerts"},
                {"from": "concat_alerts", "to": "data_analisis"},
                {"from": "data_analisis", "to": "http_changed_event"},
                {"from": "http_changed_event", "to": "send_defined_alert"}, {"from": "send_defined_alert", "to": "finalizer"},
                {"from": "finalizer", "to": "END"}
            ],
            conditional_edges: []
        };
        
        // Agent stages (kept for backward compatibility - derived from graph_config)
        this.agent_stages = Object.keys(this.graph_config.nodes);
        
        // Example parallel configuration (commented out - users can uncomment and modify):
        // this.graph_config = {
        //     nodes: {
        //         analyzer: {node_name: "analyzer"},
        //         tool1: {node_name: "tool1"},
        //         tool2: {node_name: "tool2"},
        //         finalizer: {node_name: "finalizer"}
        //     },
        //     edges: [
        //         {from: "START", to: "analyzer"},
        //         {from: "analyzer", to: "tool1"},      // Parallel execution
        //         {from: "analyzer", to: "tool2"},      // Parallel execution
        //         {from: "tool1", to: "finalizer"},     // LangGraph auto-merges results
        //         {from: "tool2", to: "finalizer"},     // LangGraph auto-merges results
        //         {from: "finalizer", to: "END"}
        //     ],
        //     conditional_edges: []
        // };
        
        // Environment variables (for actual runtime configuration)
        this.handit_api_key = process.env.HANDIT_API_KEY;
        this.model_provider = process.env.MODEL_PROVIDER || 'mock';
        this.model_name = process.env.MODEL_NAME || 'mock-llm';
    }
    
    getModelConfig(nodeName = null) {
        /**
         * Get model configuration for a node.
         * 
         * @param {string} nodeName - Optional node name for node-specific config
         * @returns {object} Model configuration
         */
        return {
            provider: this.model_provider,
            name: this.model_name
        };
    }
    
    getNodeModelConfig(nodeName = null) {
        /**
         * Get model configuration for a specific node (alias for getModelConfig).
         * 
         * @param {string} nodeName - Optional node name for node-specific config
         * @returns {object} Model configuration
         */
        return this.getModelConfig(nodeName);
    }
    
    getNodeToolsConfig(nodeName) {
        /**
         * Get tools for a specific node.
         * 
         * @param {string} nodeName - Name of the node
         * @returns {string[]} List of available tools (empty for now - implement as needed)
         */
        // Return empty list by default - tools can be added per node as needed
        return [];
    }
}

export default Config;
