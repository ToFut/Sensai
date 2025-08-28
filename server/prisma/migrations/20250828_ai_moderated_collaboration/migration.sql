-- AI-Moderated Collaborative Workspace Migration
-- Transforms threads from user-owned to workspace-level collaborative threads

-- Add collaboration fields to workspace_threads
ALTER TABLE workspace_threads 
ADD COLUMN thread_type VARCHAR(50) DEFAULT 'personal',
ADD COLUMN ai_role VARCHAR(50) DEFAULT 'assistant',
ADD COLUMN ai_moderator_config JSON,
ADD COLUMN is_shared BOOLEAN DEFAULT FALSE,
ADD COLUMN share_token VARCHAR(255) UNIQUE,
ADD COLUMN created_by_ai BOOLEAN DEFAULT FALSE;

-- Create index for thread_type for performance
CREATE INDEX idx_workspace_threads_type ON workspace_threads(thread_type);
CREATE INDEX idx_workspace_threads_share_token ON workspace_threads(share_token);

-- Thread participants table for collaborative threads
CREATE TABLE IF NOT EXISTS thread_participants (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL,
  user_id INT NOT NULL,
  role VARCHAR(20) DEFAULT 'viewer',
  joined_at TIMESTAMP DEFAULT NOW(),
  last_seen_at TIMESTAMP,
  is_active BOOLEAN DEFAULT FALSE,
  
  CONSTRAINT fk_thread
    FOREIGN KEY(thread_id) 
    REFERENCES workspace_threads(id)
    ON DELETE CASCADE,
    
  CONSTRAINT fk_user
    FOREIGN KEY(user_id)
    REFERENCES users(id)
    ON DELETE CASCADE,
    
  UNIQUE(thread_id, user_id)
);

CREATE INDEX idx_thread_participants_thread ON thread_participants(thread_id);
CREATE INDEX idx_thread_participants_user ON thread_participants(user_id);

-- Collaborative messages with sender tracking
CREATE TABLE IF NOT EXISTS collaborative_messages (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL,
  sender_type VARCHAR(20) NOT NULL CHECK (sender_type IN ('user', 'ai_moderator', 'system')),
  sender_id INT,
  message TEXT NOT NULL,
  message_type VARCHAR(50) DEFAULT 'statement',
  metadata JSON,
  parent_message_id INT,
  created_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT fk_collab_thread
    FOREIGN KEY(thread_id)
    REFERENCES workspace_threads(id)
    ON DELETE CASCADE,
    
  CONSTRAINT fk_sender
    FOREIGN KEY(sender_id)
    REFERENCES users(id)
    ON DELETE SET NULL,
    
  CONSTRAINT fk_parent_message
    FOREIGN KEY(parent_message_id)
    REFERENCES collaborative_messages(id)
    ON DELETE SET NULL
);

CREATE INDEX idx_collab_messages_thread ON collaborative_messages(thread_id);
CREATE INDEX idx_collab_messages_sender ON collaborative_messages(sender_id);
CREATE INDEX idx_collab_messages_type ON collaborative_messages(message_type);

-- AI moderation actions table
CREATE TABLE IF NOT EXISTS ai_moderation_actions (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL,
  action_type VARCHAR(50) NOT NULL,
  trigger_source VARCHAR(50) NOT NULL,
  trigger_data JSON,
  ai_response TEXT,
  status VARCHAR(20) DEFAULT 'pending',
  executed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT fk_moderation_thread
    FOREIGN KEY(thread_id)
    REFERENCES workspace_threads(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_ai_actions_thread ON ai_moderation_actions(thread_id);
CREATE INDEX idx_ai_actions_status ON ai_moderation_actions(status);

-- Message annotations remain from previous implementation
CREATE TABLE IF NOT EXISTS message_annotations (
  id SERIAL PRIMARY KEY,
  chat_id INT,
  collab_message_id INT,
  user_id INT NOT NULL,
  annotation TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'comment',
  created_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT fk_annotation_chat
    FOREIGN KEY(chat_id)
    REFERENCES workspace_chats(id)
    ON DELETE CASCADE,
    
  CONSTRAINT fk_annotation_collab
    FOREIGN KEY(collab_message_id)
    REFERENCES collaborative_messages(id)
    ON DELETE CASCADE,
    
  CONSTRAINT fk_annotation_user
    FOREIGN KEY(user_id)
    REFERENCES users(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_annotations_chat ON message_annotations(chat_id);
CREATE INDEX idx_annotations_collab ON message_annotations(collab_message_id);
CREATE INDEX idx_annotations_user ON message_annotations(user_id);