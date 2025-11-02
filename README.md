# AI Foundry Teams Bot with Proactive Messaging

A Microsoft Teams bot that connects to Azure AI Foundry and can send proactive messages to users. The bot can message you automatically without you having to message it first.

## What It Does

- **AI Chat**: Forwards your questions to your Azure AI Foundry agent, which composes intelligent responses using its configured AI model and instructions
- **Proactive Messages**: Bot automatically sends you messages on a schedule (independent of Foundry agent)
- **Agent Integration**: Seamlessly connects Microsoft Teams to your custom Azure AI Foundry agent
- **Flexible AI Backend**: Change your agent's personality, model, or capabilities in Azure AI Foundry without modifying bot code

## Available Commands

| Command | Action | Uses Foundry Agent |
|---------|--------|-------------------|
| `/proactive` | Send you one automatic message after a 5-second delay | ❌ Bot logic only |
| `/notify` | Broadcast an important notice to all users who have interacted with the bot | ❌ Bot logic only |
| `/status` | Show your conversation statistics | ❌ Bot logic only |
| Any other text | Forward message to your Azure AI Foundry agent for intelligent response | ✅ **Your Foundry agent composes the response** |

## Quick Start

### Prerequisites

- Node.js 18+
- Visual Studio Code with Microsoft 365 Agents Toolkit extension
- **Azure AI Foundry with a configured AI Agent** (see setup below)

#### Azure AI Foundry Agent Setup (Required First Step)

**⚠️ Important**: Before running this Microsoft Teams bot, you must create and configure an AI Agent in Azure AI Foundry. This bot acts as a client that calls your Foundry agent to compose intelligent responses.

1. **Create Azure AI Foundry Project**: Set up a new project in Azure AI Foundry
2. **Create an AI Agent**: 
   - Define your agent's personality, instructions, and capabilities
   - Configure the model (GPT-4, Claude, etc.) and parameters
   - Set up any tools, knowledge bases, or RAG capabilities your agent needs
3. **Note the Connection Details**:
   - `AI_FOUNDRY_ENDPOINT`: Your Foundry project endpoint URL
   - `AI_FOUNDRY_AGENT_ID`: The unique ID of your created agent
4. **Test Your Agent**: Verify it responds correctly in the Foundry playground

**How It Works**:
- User sends message to Teams bot
- Teams bot forwards message to your Azure AI Foundry agent
- Foundry agent composes intelligent response using its configured model and instructions  
- Teams bot returns the Foundry agent's response to the user

This architecture separates the Teams integration (this code) from the AI logic (your Foundry agent), making it easy to update your AI behavior without touching the bot code.

#### Required Permissions & Roles

| Who/What | Azure AI Foundry Roles | Entra Permissions | Purpose |
|----------|----------------------|------------------|---------|
| **You (Developer)** | Azure AI Developer (recommended)<br/>OR Cognitive Services OpenAI User<br/>OR Cognitive Services User | - | Development and testing |
| **Service Principal (CI/CD)** | Azure AI Developer<br/>OR Cognitive Services OpenAI User | `aadApp/create` (optional for full automation) | Automated deployment |
| **End Users** | Azure AI Developer<br/>OR Cognitive Services OpenAI User<br/>OR Cognitive Services User | - | Using the bot in Teams |
| **Managed Identity** | Azure AI Developer<br/>OR Cognitive Services OpenAI User | - | Runtime bot access to Foundry |

**CI/CD Automation Options**:
1. **Full Automation**: Service principal with `aadApp/create` permission (requires **Entra Application Developer** directory role)
2. **Manual App Registration**: Create app registrations manually, then update client ID and secret in `env/` configs

> **💡 Enterprise Tip**: Consider creating custom roles with minimal required permissions rather than using broad roles like Owner or Contributor.

### Environments

This project supports three environments for different development scenarios:

| Environment | Purpose | When to Use | Commands |
|-------------|---------|-------------|----------|
| **`local`** | 🔧 Local debugging in VS Code | F5 debugging, testing changes locally | `atk provision --env local` then F5 |
| **`dev`** | ☁️ Azure deployment | Production-like testing on Azure | `atk deploy --env dev` |
| **`playground`** | 🎮 M365 Agents Playground | Quick testing in sandbox | `atk deploy --env playground` |

### Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure your Azure AI Foundry connection:**
   - Copy `env/.env.local.sample` to `env/.env.local.user`
   - Fill in the connection details from your Foundry agent (created in prerequisites):
     ```bash
     AI_FOUNDRY_ENDPOINT=https://your-foundry-project.openai.azure.com/
     AI_FOUNDRY_AGENT_ID=your-agent-id-here
     ```
   - Update other environment files (`env/.env.dev.user`, `env/.env.playground.user`) as needed
   - **Verify**: Your Foundry agent should be responding correctly in the Azure AI Foundry playground before proceeding

3. **Choose your development approach:**

   **Option A: Local Development (F5 Debugging)**
   ```bash
   # Provision resources for local development
   atk provision --env local
   ```
   Then press F5 in VS Code to start debugging

   **Option B: Azure Development Environment**
   ```bash
   # Full Azure deployment workflow
   atk provision --env dev
   atk deploy --env dev
   ```

   **Option C: M365 Agents Playground**
   ```bash
   # Quick sandbox testing
   atk deploy --env playground
   ```

4. **Test in Microsoft Teams** via the generated app package

## How to Use

### Getting Started
1. Start a chat with the bot in Teams
2. Say anything (like "hello") to test AI chat functionality
3. Use `/proactive` to see a demonstration - the bot will send you one message after 5 seconds
4. Use `/status` to see your conversation statistics

### Group Chat Usage
- In group chats, @mention the bot to activate commands
- Example: `@BotName /proactive`

## Project Structure

| Component | Purpose |
|-----------|---------|
| **Application Code** ||
| `src/proactiveAgent.ts` | Main bot logic with proactive messaging |
| `src/aiFoundryService.ts` | Azure AI Foundry integration |
| `src/config.ts` | Configuration management |
| `src/index.ts` | Application entry point |
| **Configuration** ||
| `appPackage/` | Teams app manifest and packaging |
| `env/` | Environment-specific variables |
| `infra/` | Azure Bicep infrastructure templates |
| `m365agents.yml` | AI Toolkit configuration |
| **CI/CD Documentation** ||
| `CI_CD_OPTIONS.md` | Deployment strategy comparison |
| `CI_CD_M365TOOLKIT_GITHUB_GUIDE.md` | ATK-based GitHub Actions pipeline |
| `CI_CD_TERRAFORM_GITHUB_GUIDE.md` | Terraform-based GitHub Actions pipeline |
| **Setup Guides** ||
| `APP_REGISTRATION_SETUP.md` | Azure app registration guide |
| `ENVIRONMENT_SETUP.md` | Development environment setup |
| `ATK_CLI_REFERENCE.md` | AI Toolkit CLI command reference |

## Configuration

The bot uses these configuration files:

| File | Purpose |
|------|---------|
| `m365agents.yml` | Main ATK configuration for dev environment |
| `m365agents.playground.yml` | Playground environment settings |
| `env/.env.*` | Environment-specific variables |

Key environment variables (from your Azure AI Foundry setup):
- `AI_FOUNDRY_ENDPOINT`: Your AI Foundry project endpoint URL (found in Foundry project settings)
- `AI_FOUNDRY_AGENT_ID`: The ID of your specific AI agent (found in agent details page)

**Connection Flow**: Teams Bot → Azure AI Foundry Agent → AI Model → Response

## Development Commands

### Modern AI Toolkit (ATK) Commands (Recommended)
```bash
# Validate prerequisites
atk validate --env local

# Provision Azure resources
atk provision --env dev

# Deploy application
atk deploy --env dev

# Publish to Teams App Catalog
atk publish --env dev
```

### Legacy npm Scripts (Still Available)
```bash
# Local development with hot reload
npm run dev:teamsfx

# Playground development
npm run dev:teamsfx:playground

# Build TypeScript
npm run build

# Start production server
npm start
```

> **Note**: The ATK commands are the modern approach and provide better integration with AI Toolkit. The npm scripts are maintained for compatibility but ATK commands are preferred for new workflows.

## CI/CD Deployment

This project includes comprehensive CI/CD guides for production deployment:

| Guide | Approach | Best For |
|-------|----------|----------|
| [`CI_CD_M365TOOLKIT_GITHUB_GUIDE.md`](./CI_CD_M365TOOLKIT_GITHUB_GUIDE.md) | Uses existing M365 Agents Toolkit configuration | Teams familiar with ATK, minimal infrastructure changes |
| [`CI_CD_TERRAFORM_GITHUB_GUIDE.md`](./CI_CD_TERRAFORM_GITHUB_GUIDE.md) | Infrastructure as Code with Terraform | Enterprise environments requiring full IaC control |
| [`CI_CD_OPTIONS.md`](./CI_CD_OPTIONS.md) | Comparison and decision guide | Choosing between deployment strategies |

### Quick CI/CD Setup
1. Read [`CI_CD_OPTIONS.md`](./CI_CD_OPTIONS.md) to choose your approach
2. **Verify Permissions**: Ensure service principal has required permissions (see Required Permissions section above)
3. Follow the specific guide for your chosen strategy
4. Configure GitHub Secrets as documented
5. Push to trigger your first deployment

> **⚠️ CI/CD Note**: For full automation including app registrations, your service principal needs `aadApp/create` permission (Entra Application Developer role). Otherwise, create app registrations manually first.

## Production Checklist

- [ ] **Verify all permissions** (see Required Permissions section above)
- [ ] Set up CI/CD pipeline (see guides above)
- [ ] Configure managed identity with proper Azure AI Foundry access
- [ ] Assign end users appropriate Cognitive Services roles
- [ ] Replace in-memory storage with Azure Table Storage
- [ ] Add Azure Service Bus for message queuing  
- [ ] Implement Application Insights monitoring
- [ ] Add authentication and rate limiting
- [ ] Configure auto-scaling
- [ ] Set up monitoring and alerts

## Troubleshooting

### Common Azure AI Foundry Issues

**Bot responds with errors or "I don't understand":**
1. Verify your Foundry agent is working in the Azure AI Foundry playground
2. Check that `AI_FOUNDRY_ENDPOINT` and `AI_FOUNDRY_AGENT_ID` are correct
3. Ensure your Azure credentials have access to the Foundry project
4. Test the agent directly in Foundry before testing through Teams

**Authentication errors:**
1. Verify your Azure subscription has access to AI Foundry
2. Check that the service principal (for production) has Foundry permissions
3. Ensure the Foundry project is in the same subscription/resource group

**Permission errors:**
1. **403 Forbidden errors**: Check Azure AI Foundry resource permissions (see Required Permissions above)
2. **CI/CD app registration failures**: Verify service principal has `aadApp/create` permission or create app registrations manually
3. **End user access denied**: Ensure Teams users have appropriate Cognitive Services roles
4. **Managed Identity errors**: Check that deployment-created identity has Azure AI Developer role

**Response quality issues:**
- **Remember**: This bot just forwards messages to your Foundry agent
- **Fix response quality** by updating your Foundry agent's:
  - Instructions and personality
  - Model selection and parameters  
  - Knowledge base and tools
  - Example conversations and training data

### Architecture Flow
```
User Message → Teams Bot → Azure AI Foundry Agent → AI Model → Response → Teams Bot → User
```

The Teams bot handles Microsoft Teams integration, while your Azure AI Foundry agent handles all the AI logic and response generation.
