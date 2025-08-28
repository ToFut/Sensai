-- Migration to add collaborative chat features
-- This SQL should be applied to your database to enable real-time collaboration

-- 1. Modify workspace_threads to support shared threads
ALTER TABLE workspace_threads 
ADD COLUMN is_shared BOOLEAN DEFAULT FALSE,
ADD COLUMN created_by INT REFERENCES users(id),
ADD COLUMN thread_type VARCHAR(50) DEFAULT 'private'; -- 'private', 'shared', 'public'

-- 2. Create thread participants table for multi-user threads
CREATE TABLE IF NOT EXISTS thread_participants (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL REFERENCES workspace_threads(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(50) DEFAULT 'member', -- 'owner', 'admin', 'member', 'viewer'
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TIMESTAMP,
  notifications_enabled BOOLEAN DEFAULT TRUE,
  UNIQUE(thread_id, user_id)
);

-- 3. Create thread invitations table
CREATE TABLE IF NOT EXISTS thread_invitations (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL REFERENCES workspace_threads(id) ON DELETE CASCADE,
  invited_by INT NOT NULL REFERENCES users(id),
  invited_user_email VARCHAR(255),
  invited_user_id INT REFERENCES users(id),
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'accepted', 'declined', 'expired'
  invitation_token VARCHAR(255) UNIQUE,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP
);

-- 4. Create presence tracking table
CREATE TABLE IF NOT EXISTS user_presence (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id INT REFERENCES workspace_threads(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'online', -- 'online', 'away', 'typing', 'offline'
  last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  socket_id VARCHAR(255),
  UNIQUE(user_id, thread_id)
);

-- 5. Add typing indicators table
CREATE TABLE IF NOT EXISTS typing_indicators (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id INT NOT NULL REFERENCES workspace_threads(id) ON DELETE CASCADE,
  started_typing_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, thread_id)
);

-- 6. Add read receipts table
CREATE TABLE IF NOT EXISTS message_read_receipts (
  id SERIAL PRIMARY KEY,
  message_id INT NOT NULL REFERENCES workspace_chats(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(message_id, user_id)
);

-- 7. Add real-time notifications table
CREATE TABLE IF NOT EXISTS thread_notifications (
  id SERIAL PRIMARY KEY,
  thread_id INT NOT NULL REFERENCES workspace_threads(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50), -- 'mention', 'reply', 'invitation', 'new_message'
  message VARCHAR(500),
  data JSON,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Indexes for performance
CREATE INDEX idx_thread_participants_thread ON thread_participants(thread_id);
CREATE INDEX idx_thread_participants_user ON thread_participants(user_id);
CREATE INDEX idx_user_presence_thread ON user_presence(thread_id);
CREATE INDEX idx_message_read_receipts_message ON message_read_receipts(message_id);
CREATE INDEX idx_thread_notifications_user ON thread_notifications(user_id, is_read);

-- 9. Update workspace_chats to track mentions
ALTER TABLE workspace_chats
ADD COLUMN mentioned_users JSON,
ADD COLUMN is_edited BOOLEAN DEFAULT FALSE,
ADD COLUMN edited_at TIMESTAMP,
ADD COLUMN replied_to_id INT REFERENCES workspace_chats(id);