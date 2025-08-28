# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Test Commands

### Setup & Development
- **Initial setup**: `yarn setup` - Installs dependencies and copies .env files
- **Start all services**: `yarn dev:all` - Runs server, frontend, and collector concurrently
- **Individual services**:
  - Server: `yarn dev:server` 
  - Frontend: `yarn dev:frontend`
  - Collector: `yarn dev:collector`

### Production Build
- **Frontend build**: `yarn prod:frontend` or `cd frontend && yarn build`
- **Start server**: `yarn prod:server`

### Testing & Quality
- **Run tests**: `yarn test` (Jest configuration)
- **Lint all code**: `yarn lint` - Runs prettier across server, frontend, and collector
- **Database setup**: `yarn prisma:setup` - Generates, migrates, and seeds database

## High-Level Architecture

### Monorepo Structure
AnythingLLM is a full-stack monorepo with six main components:

1. **`frontend/`** - React + Vite application providing the user interface
   - Workspace-based chat interface with document management
   - Support for multiple LLM providers and configurations
   - Real-time collaboration features (Socket.IO)
   - Multi-modal support (images, PDFs, etc.)

2. **`server/`** - Node.js Express API server
   - Core application logic and API endpoints
   - LLM provider integrations (OpenAI, Anthropic, Ollama, etc.)
   - Vector database management (LanceDB, Pinecone, Chroma, etc.)
   - User authentication and workspace permissions
   - MCP (Model Context Protocol) server support
   - WebSocket server for real-time features
   - Prisma ORM for database operations

3. **`collector/`** - Document processing service
   - Handles document ingestion and parsing
   - Supports multiple file formats (PDF, DOCX, TXT, etc.)
   - Video/audio transcription capabilities
   - Web scraping and YouTube transcript extraction

4. **`docker/`** - Container deployment configurations
   - Production Docker setup with multi-stage builds
   - Environment-specific configurations

5. **Database** - SQLite by default (PostgreSQL optional)
   - Workspace and document management
   - User authentication and permissions
   - Thread-based conversations
   - Collaborative features (invitations, participants)

### Key Architectural Patterns

- **Workspace-based isolation**: Each workspace has isolated documents and settings
- **Provider abstraction**: Unified interface for multiple LLM/embedding/vector DB providers
- **Event-driven collaboration**: Socket.IO for real-time features
- **Modular endpoint structure**: Organized by feature domain in `server/endpoints/`
- **Middleware-based auth**: JWT tokens with role-based permissions

## Recent Features & Integrations

- **MCP Compatibility**: Full Model Context Protocol support for tool extensions
- **Collaboration System**: Real-time multi-user chat with presence tracking
- **Supabase Integration**: Optional authentication provider
- **Agent Flows**: No-code AI agent builder system
- **Browser Extension API**: Support for external browser integrations

## Development Conventions

- **API Routes**: All API routes prefixed with `/api`
- **WebSocket Events**: Follows Socket.IO patterns for real-time communication
- **Error Handling**: Consistent error response format with proper HTTP status codes
- **Database Migrations**: Use Prisma migrations for schema changes
- **Environment Variables**: Separate `.env` files for development/production
- **Frontend State**: Context-based state management with React hooks