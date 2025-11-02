import { ActivityTypes } from "@microsoft/agents-activity";
import { AgentApplication, MemoryStorage, TurnContext } from "@microsoft/agents-hosting";
import { AIFoundryService } from "./aiFoundryService";
import config from "./config";

/**
 * Demo: Teams Agent Connected to Azure AI Foundry
 * 
 * This simple demo shows how to connect a Microsoft Teams bot 
 * to an Azure AI Foundry agent for intelligent conversations.
 * 
 * Key demo features:
 * - Receives messages from Teams users
 * - Sends messages to Azure AI Foundry agent
 * - Maintains conversation context per user
 * - Returns AI responses back to Teams
 */

// Initialize the AI Foundry service
const aiFoundryService = new AIFoundryService();

// Configure memory storage for the agent
const storage = new MemoryStorage();

// Create the agent application
export const agentApp = new AgentApplication({
  storage,
});

/**
 * Welcome new users when they join the conversation
 */
agentApp.onConversationUpdate("membersAdded", async (context: TurnContext) => {
  await context.sendActivity(`Hi there! I'm connected to your Azure AI Foundry agent and ready to chat with you.`);
});

/**
 * Handle all incoming messages
 * This is where the main conversation logic happens
 */
agentApp.onActivity(ActivityTypes.Message, async (context: TurnContext) => {
  // Generate a unique session ID for this conversation
  // This maintains context between messages for each user
  const sessionId = `${context.activity.conversation?.id || 'default'}_${context.activity.from?.id || 'user'}`;
  
  // Get the user's message
  const userMessage = context.activity.text || "";
  
  // Handle empty messages gracefully
  if (!userMessage.trim()) {
    await context.sendActivity("I didn't receive any message. Could you please try again?");
    return;
  }

  // Show thinking indicator while processing
  await context.sendActivity("Thinking...");

  // Send message to Azure AI Foundry agent and get response
  const response = await aiFoundryService.sendMessage(userMessage, sessionId);
  
  // Send the AI agent's response back to the user
  await context.sendActivity(response);
});
