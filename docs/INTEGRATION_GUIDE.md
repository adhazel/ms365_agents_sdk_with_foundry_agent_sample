# Azure AI Foundry Integration Guide

## Overview

This Microsoft 365 agent integrates with Azure AI Foundry to provide advanced conversational AI capabilities within Teams and other Microsoft 365 applications.

## Architecture

```
Microsoft 365 User → Teams/M365 App → Microsoft 365 Agents SDK → Azure AI Foundry Service → Azure AI Foundry Agent
```

## Key Components

### 1. AIFoundryService (`src/aiFoundryService.ts`)

The core service that handles:
- **Authentication**: Uses Azure DefaultAzureCredential for secure access
- **Thread Management**: Maintains conversation context per user session
- **Message Handling**: Sends messages to and receives responses from Azure AI Foundry
- **Error Handling**: Provides robust error handling with user-friendly messages

### 2. Agent Configuration (`src/config.ts`)

Contains environment variables for:
- `AI_FOUNDRY_PROJECT_ENDPOINT`: Your Azure AI Foundry project endpoint
- `AI_FOUNDRY_AGENT_ID`: The specific agent ID you want to connect to

### 3. Main Agent Logic (`src/agent.ts`)

Handles Microsoft 365 integration:
- Receives messages from Teams/M365 applications
- Generates unique session IDs for conversation context
- Forwards messages to Azure AI Foundry service
- Returns responses to the user

## Configuration

### Environment Variables

Set these in your environment files (`env/.env.local`, `env/.env.playground`):

```bash
# Your Azure AI Foundry project endpoint
AI_FOUNDRY_PROJECT_ENDPOINT=https://your-project.services.ai.azure.com/api/projects/your-project

# Your deployed agent ID
AI_FOUNDRY_AGENT_ID=asst_your_agent_id
```

### Azure Authentication

The integration uses Azure DefaultAzureCredential which supports:
1. **Environment Variables** (Azure CLI login)
2. **Managed Identity** (when deployed to Azure)
3. **Visual Studio** (when running locally)
4. **Service Principal** (for CI/CD scenarios)

For local development, ensure you're logged in with Azure CLI:
```bash
az login
```

## Session Management

The service maintains conversation threads per user session:
- **Session ID**: Generated from conversation ID + user ID
- **Thread Persistence**: Threads are kept in memory for the application lifetime
- **Context Maintenance**: Each user gets their own conversation context

## Error Handling

The integration includes comprehensive error handling:
- **Network Issues**: Automatic retry with exponential backoff
- **Authentication Failures**: Clear error messages and guidance
- **Agent Unavailability**: Graceful degradation with user-friendly messages
- **Invalid Responses**: Fallback messages when agent responses are unexpected

## Security Best Practices

1. **Managed Identity**: Uses Azure DefaultAzureCredential (no hardcoded secrets)
2. **Least Privilege**: Only requests necessary permissions for AI Foundry access
3. **Input Validation**: Validates user inputs before sending to Azure AI Foundry
4. **Error Sanitization**: Doesn't expose internal errors to users

## Testing

To test the integration:

1. **Local Testing**: Use Microsoft 365 Agents Playground
   ```bash
   npm run dev:teamsfx:playground
   ```

2. **Teams Testing**: Deploy to Teams for full integration testing
   ```bash
   npm run dev:teamsfx
   ```

## Troubleshooting

### Common Issues

1. **Authentication Errors**
   - Verify Azure CLI login: `az login`
   - Check Azure permissions for the AI Foundry project

2. **Agent Not Responding**
   - Verify agent ID and project endpoint are correct
   - Check Azure AI Foundry agent status in the portal

3. **Build Errors**
   - Ensure all dependencies are installed: `npm install`
   - Check Node.js version compatibility (18+)

### Debugging

Enable detailed logging by setting environment variable:
```bash
DEBUG=azure:*
```

Check the application logs for detailed error information and API call traces.

## Deployment Considerations

When deploying to production:

1. **Use Managed Identity**: Configure Azure Managed Identity for the hosting service
2. **Environment Configuration**: Set production AI Foundry endpoints
3. **Monitoring**: Enable Application Insights for monitoring and diagnostics
4. **Scaling**: The service maintains thread state in memory - consider external storage for multi-instance deployments

## Integration Benefits

- **Unified Experience**: Users interact with AI through familiar Microsoft 365 interfaces
- **Enterprise Security**: Leverages Azure identity and security features
- **Scalability**: Built on Azure's scalable infrastructure
- **Conversation Context**: Maintains context across conversation threads
- **Rich AI Capabilities**: Access to advanced Azure AI Foundry agent features