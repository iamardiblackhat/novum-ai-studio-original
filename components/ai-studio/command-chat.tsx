"use client";
import { ChatInterface } from "./chat-interface";
export function CommandChat() {
  return <ChatInterface models={[]} defaultModel="auto-local" apiEndpoint="chat" showAttachments={false} welcomeTitle="AI Chat" welcomeDescription="Choose a connected model. Local chat uses LM Studio or Ollama; cloud requests require an explicit provider and key." placeholder="Write a message…" systemPrompt="Give clear, accurate answers. State uncertainty. Do not claim to have used tools, scanned systems, changed files, or completed actions unless the conversation includes evidence of those actions." />;
}
