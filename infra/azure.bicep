@maxLength(20)
@minLength(4)
@description('Used to generate names for all resources in this file')
param resourceBaseName string

@secure()
param botPassword string

@maxLength(42)
param botDisplayName string

// Pre-configured Bot App Registration details
param botId string
param botTenantId string

// Use existing App Service instead of creating new one
// This will be provided from the parameters file
param existingWebAppName string
param identityName string = '${resourceBaseName}-identity'
param location string = resourceGroup().location

// Managed Identity for OBO flow to Azure AI Foundry (still create this)
resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  location: location
  name: identityName
}

// Reference existing Web App (but don't update its configuration for now)
resource existingWebApp 'Microsoft.Web/sites@2021-02-01' existing = {
  name: existingWebAppName
}

// Note: App settings can be configured manually in Azure Portal if needed
// Navigate to: Azure Portal -> App Services -> bote0c062 -> Configuration
// Add these app settings:
// - MicrosoftAppId: 3448a0f6-fbc5-40c4-ae59-fdb9cb893935
// - MicrosoftAppPassword: [your bot password]
// - MicrosoftAppType: MultiTenant
// - MicrosoftAppTenantId: 16b3c013-d300-468d-ac64-7eda0820b6d3
// - AZURE_CLIENT_ID: [managed identity client id]

/*
// Update the existing Web App with new configuration (commented out due to ARM issues)
resource webAppConfig 'Microsoft.Web/sites/config@2021-02-01' = {
  parent: existingWebApp
  name: 'appsettings'
  properties: {
    WEBSITE_RUN_FROM_PACKAGE: '1'
    WEBSITE_NODE_DEFAULT_VERSION: '~22'
    RUNNING_ON_AZURE: '1'
    // Bot Framework Authentication (your pre-configured app registration)
    MicrosoftAppType: 'MultiTenant'
    MicrosoftAppId: botId
    MicrosoftAppPassword: botPassword
    MicrosoftAppTenantId: botTenantId
    // Managed Identity for OBO flow to Azure services
    AZURE_CLIENT_ID: identity.properties.clientId
    AZURE_TENANT_ID: identity.properties.tenantId
  }
}
*/

// Assign the new managed identity to the existing web app
resource webAppIdentity 'Microsoft.Web/sites@2021-02-01' = {
  name: existingWebAppName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity.id}': {}
    }
  }
}

// Register your web service as a bot with the Bot Framework
module azureBotRegistration './botRegistration/azurebot.bicep' = {
  name: 'Azure-Bot-registration'
  params: {
    resourceBaseName: resourceBaseName
    identityClientId: botId
    identityTenantId: botTenantId
    botAppDomain: existingWebApp.properties.defaultHostName
    botDisplayName: botDisplayName
  }
}

// The output will be persisted in .env.{envName}. Visit https://aka.ms/teamsfx-actions/arm-deploy for more details.
output BOT_AZURE_APP_SERVICE_RESOURCE_ID string = existingWebApp.id
output BOT_DOMAIN string = existingWebApp.properties.defaultHostName
output BOT_ID string = botId
output BOT_TENANT_ID string = botTenantId
