/**
 * Demo: Teams Agent Server Entry Point
 * 
 * This file starts the Express server that hosts our Teams agent.
 * The agent handles incoming messages from Microsoft Teams and 
 * connects them to Azure AI Foundry for intelligent responses.
 */

import { startServer } from "@microsoft/agents-hosting-express";
import { agentApp } from "./proactiveAgent";

// Start the server with our configured agent
startServer(agentApp);
