import { AIProjectClient } from "@azure/ai-projects";
import { DefaultAzureCredential } from "@azure/identity";
import config from "./config";

/**
 * Demo: Azure AI Foundry Service
 * 
 * This service demonstrates how to connect to and interact with 
 * an Azure AI Foundry agent from a Microsoft Teams bot.
 * 
 * Key demo concepts:
 * - Uses Azure managed identity for secure authentication
 * - Maintains conversation threads per user session
 * - Handles agent interactions through the AI Projects SDK
 */
export class AIFoundryService {
  private project: AIProjectClient;
  private agentId: string;
  private sessionThreads: Map<string, string> = new Map(); // Maps session IDs to thread IDs

  constructor() {
    // Initialize AI Project client with managed identity authentication
    this.project = new AIProjectClient(
      config.aiFoundryProjectEndpoint,
      new DefaultAzureCredential()
    );
    
    this.agentId = config.aiFoundryAgentId;
  }

  /**
   * Get or create a conversation thread for a user session
   * Each user gets their own thread to maintain conversation context
   * 
   * @param sessionId - Unique identifier for the user session
   * @returns Thread ID for the session
   */
  private async getOrCreateThread(sessionId: string): Promise<string> {
    // Check if we already have a thread for this session
    if (this.sessionThreads.has(sessionId)) {
      return this.sessionThreads.get(sessionId)!;
    }

    // Create a new thread for this session
    const thread = await this.project.agents.threads.create();
    console.log(`Created new thread for session ${sessionId}: ${thread.id}`);
    
    // Store the thread ID for this session
    this.sessionThreads.set(sessionId, thread.id);
    
    return thread.id;
  }

  /**
   * Send a message to the Azure AI Foundry agent and get a response
   * 
   * @param message - User message to send to the agent
   * @param sessionId - Session identifier to maintain conversation context
   * @returns Agent response message
   */
  async sendMessage(message: string, sessionId: string): Promise<string> {
    // Get or create thread for this session
    const threadId = await this.getOrCreateThread(sessionId);

    // Get the agent
    const agent = await this.project.agents.getAgent(this.agentId);

    // Add the user's message to the thread
    await this.project.agents.messages.create(
      threadId,
      "user",
      message
    );

    // Run the agent to process the message and generate a response
    const run = await this.project.agents.runs.createAndPoll(
      threadId,
      agent.id
    );

    // Get the latest messages from the thread
    const messagesList = this.project.agents.messages.list(threadId);
    const messages = [];
    
    // Collect messages from the async iterator
    for await (const message of messagesList) {
      messages.push(message);
    }

    // Sort messages by creation time (newest first) and find the latest assistant message
    const sortedMessages = messages.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Find the latest assistant message and return its text content
    for (const msg of sortedMessages) {
      if (msg.role === "assistant") {
        for (const content of msg.content) {
          if (content.type === "text") {
            return content.text.value;
          }
        }
      }
    }

    // Fallback response if no assistant message found
    return "I'm sorry, I couldn't process your message. Please try again.";
  }
}