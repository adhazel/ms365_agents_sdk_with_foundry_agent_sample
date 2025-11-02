import { ActivityTypes } from "@microsoft/agents-activity";
import { AgentApplication, MemoryStorage, TurnContext } from "@microsoft/agents-hosting";
import { AIFoundryService } from "./aiFoundryService";
import config from "./config";

/**
 * Interface for conversation references (adapted from your JS example)
 */
interface ConversationContext {
    conversationId: string;
    userId: string;
    userName: string;
    timestamp: Date;
    serviceUrl: string;
    channelId: string;
    conversationReference: any;
}

/**
 * Interface for conversation state
 */
interface ConversationData {
    messageCount: number;
    lastInteraction: Date;
    userPreferences?: {
        notificationsEnabled: boolean;
        frequency?: 'low' | 'medium' | 'high';
    };
}

/**
 * Enhanced AI Foundry Agent with Proactive Messaging
 * Adapted from your working exampleproactive.js pattern
 */

// Initialize the AI Foundry service
const aiFoundryService = new AIFoundryService();

// Configure memory storage for the agent
const storage = new MemoryStorage();

// Create the agent application
export const agentApp = new AgentApplication({
  storage,
});

// Storage for conversation references and states
const conversationReferences = new Map<string, ConversationContext>();
const conversationStates = new Map<string, ConversationData>();

/**
 * Helper function to normalize conversation ID for consistent storage
 */
function normalizeConversationId(conversationId: string): string {
    // For group chats, remove the message ID suffix to get the base conversation ID
    // Example: "team-id;messageid=123" -> "team-id"
    if (conversationId.includes(';messageid=')) {
        return conversationId.split(';messageid=')[0];
    }
    return conversationId;
}

/**
 * Helper function to add conversation reference (adapted from your JS example)
 */
function addConversationReference(context: TurnContext): void {
    const activity = context.activity;
    const originalConversationId = activity.conversation?.id || 'unknown';
    const conversationId = normalizeConversationId(originalConversationId);
    const conversationType = activity.conversation?.conversationType;
    
    // Following SDK middleware pattern: only store certain conversation types
    if (conversationType !== "personal" && conversationType !== "groupChat" && conversationType !== "channel") {
        return;
    }

    // Create proper conversation reference for M365 Agents SDK
    let conversationReference: any;
    
    if (activity.getConversationReference) {
        conversationReference = activity.getConversationReference();
    } else {
        conversationReference = {
            activityId: activity.id,
            user: activity.from,
            agent: activity.recipient, // Use 'agent' instead of 'bot' for M365 Agents SDK
            conversation: activity.conversation,
            channelId: "msteams", // Explicitly set to "msteams" as per SDK patterns
            serviceUrl: activity.serviceUrl,
            locale: activity.locale || 'en-US'
        };
    }
    
    // Normalize the conversation ID in the reference
    if (conversationReference.conversation) {
        conversationReference.conversation = {
            ...conversationReference.conversation,
            id: conversationId
        };
    }
    
    // Ensure agent is properly set (following SDK pattern)
    if (!conversationReference.agent || !conversationReference.agent.id) {
        conversationReference.agent = {
            id: `28:${config.botId || process.env.MicrosoftAppId || process.env.CLIENT_ID || '3448a0f6-fbc5-40c4-ae59-fdb9cb893935'}`,
            name: 'AI Foundry Agent'
        };
    }
    
    // Ensure channelId is set to "msteams"
    if (!conversationReference.channelId || conversationReference.channelId !== "msteams") {
        conversationReference.channelId = "msteams";
    }

    const conversationContext: ConversationContext = {
        conversationId,
        userId: activity.from?.id || 'unknown',
        userName: activity.from?.name || 'Unknown User',
        timestamp: new Date(),
        serviceUrl: activity.serviceUrl || '',
        channelId: activity.channelId || '',
        conversationReference: conversationReference
    };

    conversationReferences.set(conversationId, conversationContext);
}

/**
 * Send proactive message using conversation reference
 */
async function sendProactiveMessage(originalConversationId: string, message: string): Promise<boolean> {
    const conversationId = normalizeConversationId(originalConversationId);
    
    const conversationRef = conversationReferences.get(conversationId);
    if (!conversationRef) {
        console.error(`❌ No conversation reference found for ${conversationId}`);
        return false;
    }

    try {
        // Validate conversation reference has all required fields
        const ref = conversationRef.conversationReference;
        if (!ref.agent || !ref.agent.id) {
            console.error(`❌ Invalid conversation reference: agent recipient missing`);
            return false;
        }
        
        // Get the adapter from the agentApp
        const adapter = (agentApp as any).adapter;
        if (!adapter || !adapter.continueConversation) {
            console.error(`❌ continueConversation not available on adapter`);
            return false;
        }

        await adapter.continueConversation(ref, async (turnContext: TurnContext) => {
            // Ensure the turnContext activity has proper recipient set
            if (!turnContext.activity.recipient) {
                turnContext.activity.recipient = ref.agent;
            }
            
            await turnContext.sendActivity(message);
        });
        
        return true;

    } catch (error) {
        console.error(`❌ Failed to send proactive message: ${error}`);
        return false;
    }
}

/**
 * Get conversation data (adapted from your getConversationState function)
 */
function getConversationData(context: TurnContext): ConversationData {
    const conversationId = context.activity.conversation?.id || 'unknown';
    let conversationData = conversationStates.get(conversationId);
    
    if (!conversationData) {
        conversationData = {
            messageCount: 0,
            lastInteraction: new Date(),
            userPreferences: {
                notificationsEnabled: true,
                frequency: 'medium'
            }
        };
    }
    
    return conversationData;
}

/**
 * Save conversation data
 */
function saveConversationData(context: TurnContext, conversationData: ConversationData): void {
    const conversationId = context.activity.conversation?.id || 'unknown';
    conversationStates.set(conversationId, conversationData);
}

/**
 * Welcome message with proactive capabilities (adapted from your conversationUpdate handler)
 */
agentApp.onConversationUpdate("membersAdded", async (context: TurnContext) => {
  // Store conversation reference for proactive messaging
  addConversationReference(context);

  // Enhanced welcome message
  const welcomeMessage = 
      `👋 **Welcome to the AI Foundry Agent with Proactive Messaging!**\n\n` +
      `I'm connected to your Azure AI Foundry agent and ready to chat with you.\n\n` +
      `**🚀 Try these proactive commands:**\n` +
      `• \`/proactive\` - See a proactive message in 5 seconds\n` +
      `• \`/notify\` - Demo notification system\n` +
      `• \`/status\` - Check your conversation stats\n\n` +
      `Or just chat naturally - I'll respond using Azure AI Foundry!`;

  await context.sendActivity(welcomeMessage);
  
  // Send a proactive welcome follow-up after 10 seconds
  const conversationId = context.activity.conversation?.id || 'unknown';
  
  setTimeout(async () => {
      await sendProactiveMessage(
          conversationId,
          `🎯 **Welcome Demo**: This message was sent automatically 10 seconds after you joined!\n\n` +
          `This shows how bots can reach out to users proactively - perfect for welcome sequences, reminders, and important notifications!`
      );
  }, 10000);
});

/**
 * Enhanced message handler with proactive commands (adapted from your message handler)
 */
agentApp.onActivity(ActivityTypes.Message, async (context: TurnContext) => {
  // Store conversation reference and context
  addConversationReference(context);
  
  // Update conversation state
  const conversationData = getConversationData(context);
  conversationData.messageCount++;
  conversationData.lastInteraction = new Date();
  saveConversationData(context, conversationData);

  const userMessage = context.activity.text || "";
  
  if (!userMessage.trim()) {
    await context.sendActivity("I didn't receive any message. Could you please try again?");
    return;
  }

  // Clean message text (remove @mentions for group chats)
  const text = userMessage.trim().toLowerCase().replace(/<at>.*?<\/at>\s*/g, '').trim();

  // /proactive command (adapted from your example)
  if (text === '/proactive') {
    const conversationId = context.activity.conversation?.id || 'unknown';
    const conversationType = context.activity.conversation?.conversationType || 'unknown';
    const channelId = context.activity.channelId || 'unknown';
    
    console.log(`🚀 /proactive command triggered`);
    console.log(`📋 Conversation ID: ${conversationId}`);
    console.log(`📋 Conversation Type: ${conversationType}`);
    console.log(`📋 Channel ID: ${channelId}`);
    console.log(`📋 From: ${context.activity.from?.name} (${context.activity.from?.id})`);
    
    await context.sendActivity(
        `🚀 **Proactive Message Demo**\n\n` +
        `⏳ Starting 5-second timer...\n\n` +
        `Watch for the proactive message - it will arrive automatically without you sending anything!\n\n` +
        `*Conversation: ${conversationType} | Channel: ${channelId}*`
    );

    // DELAYED TEST: Send proactive message after 5 seconds
    setTimeout(async () => {
        console.log(`🧪 Testing delayed proactive message for ${conversationId} (${conversationType})`);
        const delayedSuccess = await sendProactiveMessage(
            conversationId,
            `⚡ **Proactive Message Delivered!**\n\nThis message was sent automatically after 5 seconds. This demonstrates how bots can initiate conversations without user input - perfect for notifications, reminders, and alerts!`
        );
        
        console.log(`🧪 Delayed test result: ${delayedSuccess ? 'SUCCESS' : 'FAILED'}`);
    }, 5000);
    return;
  }

  // /notify command - broadcasts to all stored conversation references
  if (text === '/notify') {
    const totalConversations = conversationReferences.size;
    await context.sendActivity(
      `� **Broadcasting Important Notice**\n\n` +
      `Sending to ${totalConversations} conversation${totalConversations !== 1 ? 's' : ''}...\n\n` +
      `You'll receive the broadcast in 5 seconds along with everyone else!`
    );
    
    setTimeout(async () => {
      let successCount = 0;
      const broadcastMessage = 
        `📢 **Important Notice**\n\n` +
        `This is an important notice sent to all my followers.\n\n` +
        `_You're receiving this because you've interacted with this bot._`;

      for (const conversationId of Array.from(conversationReferences.keys())) {
        try {
          const success = await sendProactiveMessage(conversationId, broadcastMessage);
          if (success) successCount++;
        } catch (error) {
          console.error(`Failed to broadcast to ${conversationId}:`, error);
        }
      }

      console.log(`📊 Broadcast sent to ${successCount}/${totalConversations} conversations`);
    }, 5000);
    return;
  }

  if (text === '/status') {
    const stats = {
        messageCount: conversationData.messageCount,
        lastInteraction: conversationData.lastInteraction.toLocaleString(),
        notificationsEnabled: conversationData.userPreferences?.notificationsEnabled || false,
        storedReferences: conversationReferences.size
    };

    await context.sendActivity(
        `📊 **Your Conversation Stats**\n\n` +
        `💬 Messages sent: ${stats.messageCount}\n` +
        `⏰ Last interaction: ${stats.lastInteraction}\n` +
        `🔔 Notifications: ${stats.notificationsEnabled ? 'Enabled' : 'Disabled'}\n` +
        `📝 Stored references: ${stats.storedReferences}`
    );
    return;
  }

  // Default AI response using Azure AI Foundry (same as basic agent)
  try {
    const sessionId = `${context.activity.conversation?.id || 'default'}_${context.activity.from?.id || 'user'}`;
    
    await context.sendActivity("Thinking...");
    const response = await aiFoundryService.sendMessage(userMessage, sessionId);
    await context.sendActivity(response);
  } catch (error) {
    console.error('AI Foundry Service Error:', error);
    await context.sendActivity('❌ Sorry, I encountered an error processing your request. Please try again.');
  }
});

/**
 * External API functions
 */
export async function triggerNotification(conversationId: string, title: string, message: string): Promise<boolean> {
    const fullMessage = `🔔 **${title}**\n\n${message}\n\n_This notification was triggered by an external system._`;
    return await sendProactiveMessage(conversationId, fullMessage);
}

export async function broadcastMessage(message: string, sourceSystem?: string): Promise<number> {
    let successCount = 0;
    const broadcastMessage = sourceSystem 
        ? `📢 **Broadcast from ${sourceSystem}**\n\n${message}` 
        : `📢 **System Broadcast**\n\n${message}`;

    for (const conversationId of Array.from(conversationReferences.keys())) {
        try {
            const success = await sendProactiveMessage(conversationId, broadcastMessage);
            if (success) successCount++;
        } catch (error) {
            console.error(`Failed to broadcast to ${conversationId}:`, error);
        }
    }

    console.log(`📊 Broadcast sent to ${successCount}/${conversationReferences.size} conversations`);
    return successCount;
}

export function getStats(): { 
    storedReferences: number; 
    totalConversations: number;
} {
    return {
        storedReferences: conversationReferences.size,
        totalConversations: conversationStates.size
    };
}