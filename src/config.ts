/**
 * Demo Configuration
 * 
 * This configuration file centralizes all the settings needed for the demo.
 * Environment variables are used to keep sensitive information secure.
 */

const config = {
  // Bot authentication configuration 
  // These values come from your Teams app registration
  botId: process.env.MicrosoftAppId,
  botPassword: process.env.MicrosoftAppPassword,
  botTenantId: process.env.MicrosoftAppTenantId,
  
  // Azure managed identity configuration
  // Used for secure authentication to Azure services
  azureClientId: process.env.AZURE_CLIENT_ID,
  azureTenantId: process.env.AZURE_TENANT_ID,
  
  // Azure AI Foundry configuration
  // Replace these with your actual AI Foundry project details
  aiFoundryProjectEndpoint: process.env.AI_FOUNDRY_ENDPOINT || "https://your-ai-foundry-project.services.ai.azure.com/api/projects/your-project",
  aiFoundryAgentId: process.env.AI_FOUNDRY_AGENT_ID || "your-agent-id-here",
};

export default config;
