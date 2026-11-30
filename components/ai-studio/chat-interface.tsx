"use client";
import { waitForAgnesTask } from "@/lib/agnes-client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Paperclip,
  ChevronDown,
  Key,
  Loader2,
  RefreshCw,
  Mic,
  MicOff,
  Cpu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface Model {
  id: string;
  name: string;
  provider: string;
  badge?: string;
  requiresKey?: boolean;
}

export interface Attachment {
  id: string;
  type: string;
  url: string;
  name: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: Attachment[];
  generatedContent?: {
    type: "image" | "video" | "audio" | "music" | "code";
    url?: string;
    code?: string;
  };
  timestamp: Date;
  isLoading?: boolean;
}

interface ChatInterfaceProps {
  models: Model[];
  defaultModel?: string;
  placeholder?: string;
  systemPrompt?: string;
  showAttachments?: boolean;
  apiEndpoint?: "chat" | "image" | "audio" | "music" | "video";
  welcomeTitle?: string;
  welcomeDescription?: string;
  suggestedPrompts?: string[];
  onResponse?: (data: {
    content?: string;
    url?: string;
    text?: string;
    prompt?: string;
    error?: string;
    modelUsed?: string;
    duration?: number;
    [key: string]: any;
  }) => void;
  children?: React.ReactNode;
}

export function ChatInterface({
  models: suppliedModels,
  defaultModel,
  placeholder = "Type your command...",
  systemPrompt,
  showAttachments = false,
  apiEndpoint = "chat",
  welcomeTitle = "AI Command Console",
  welcomeDescription = "Production interface for high-performance neural model orchestration.",
  suggestedPrompts = [],
  onResponse,
  children,
}: ChatInterfaceProps) {
  const [localChoices, setLocalChoices] = useState<Model[]>([]);
  const models = apiEndpoint === "chat" ? [
    { id: "auto-local", name: "Local · prefer LM Studio Gemma", provider: "local" },
    ...localChoices,
    ...suppliedModels.filter(m => m.requiresKey && m.provider === "openrouter"),
  ] : suppliedModels;
  useEffect(() => {
    if (apiEndpoint !== "chat") return;
    fetch("/api/connections").then(r => r.json()).then(data => {
      setLocalChoices(["lmstudio", "ollama"].flatMap(provider => (data[provider]?.models || []).map((id: string) => ({ id: `${provider}/${id}`, name: `${provider} · ${id}`, provider }))));
    }).catch(() => {});
  }, [apiEndpoint]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState(
    apiEndpoint === "chat" ? "auto-local" : defaultModel || models[0]?.id || "agnes",
  );
  const [isLoading, setIsLoading] = useState(false);
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const [isListening, setIsListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Load keys from local storage on mount
  useEffect(() => {
    const stored = localStorage.getItem("omnelia-api-keys") || localStorage.getItem("novum-api-keys");
    if (stored) {
      try {
        setApiKeys(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse stored keys");
      }
    }
  }, []);

  // Save keys to local storage when they change
  useEffect(() => {
    localStorage.setItem("omnelia-api-keys", JSON.stringify(apiKeys));
    localStorage.setItem("novum-api-keys", JSON.stringify(apiKeys));
  }, [apiKeys]);

  const currentModel = models.find((m) => m.id === selectedModel);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      const scrollContainer = scrollRef.current.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: scrollContainer.scrollHeight });
      }
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      scrollToBottom();
    }
  }, [messages.length, isLoading, scrollToBottom]);

  // Speech to Text Logic
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
    ) {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput((prev) => prev + transcript);
      };
      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.onerror = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err) {
        console.error("STT failure:", err);
      }
    }
  };

  const handleSend = async () => {
    if (isLoading || (!input.trim() && pendingAttachments.length === 0)) return;

    const userMessage: Message = {
      id: Math.random().toString(36).substring(7),
      role: "user",
      content: input,
      attachments: pendingAttachments.map((f) => ({
        id: Math.random().toString(36).substring(7),
        type: f.type,
        url: URL.createObjectURL(f),
        name: f.name,
      })),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setPendingAttachments([]);
    setIsLoading(true);

    try {
      const res = await fetch(`/api/${apiEndpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages:
            apiEndpoint === "chat"
              ? [
                  ...(systemPrompt
                    ? [{ role: "system", content: systemPrompt }]
                    : []),
                  ...messages.map((m) => ({
                    role: m.role,
                    content: m.content,
                  })),
                  { role: "user", content: currentInput },
                ]
              : undefined,
          prompt:
            apiEndpoint !== "chat" && apiEndpoint !== "audio"
              ? currentInput
              : undefined,
          text: apiEndpoint === "audio" ? currentInput : undefined,
          model: selectedModel,
          apiKeys,
        }),
      });

      let data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `Status ${res.status}`);
      }

      if (data.task_id && !data.url) data = { ...data, ...await waitForAgnesTask(data.task_id) };
      if (apiEndpoint !== "chat" && !data.url) throw new Error("The provider returned no media file.");
      if (onResponse) onResponse(data);

      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).substring(7),
          role: "assistant",
          content:
            apiEndpoint === "chat"
              ? data.content
              : `Task completed: ${currentInput}`,
            generatedContent:
            apiEndpoint !== "chat"
              ? { type: apiEndpoint as any, url: data.url }
              : undefined,

          timestamp: new Date(),
        },
      ]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown failure";
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).substring(7),
          role: "assistant",
          content: `Error: ${message}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-full gap-4">
      <div className="flex flex-[1.5] flex-col min-w-0 bg-background border rounded-lg overflow-hidden relative shadow-sm">
        {/* Header */}
        <div className="px-4 py-2 border-b bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-primary" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 font-bold text-xs uppercase"
                  aria-label="Select model"
                >
                  {currentModel?.name || "Select Model"}{" "}
                  <ChevronDown size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel className="text-[10px] font-bold uppercase text-muted-foreground">
                  Neural Engines
                </DropdownMenuLabel>
                {models.map((m) => (
                  <DropdownMenuItem
                    key={`model-${m.id}`}
                    onClick={() => setSelectedModel(m.id)}
                    className="text-xs"
                  >
                    {m.name}{" "}
                    {m.badge && (
                      <Badge variant="outline" className="ml-auto text-[8px]">
                        {m.badge}
                      </Badge>
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setShowApiKeyDialog(true)}
                  className="text-xs"
                >
                  <Key size={14} className="mr-2" /> API Keys
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMessages([])}
            className="h-8 w-8"
            aria-label="Clear chat"
          >
            <RefreshCw size={14} />
          </Button>
        </div>

        {/* Chat Feed */}
        <ScrollArea className="flex-1" ref={scrollRef}>
          <div className="p-4 space-y-4">
            {messages.length === 0 && (
              <div className="py-20 text-center border-2 border-dashed rounded-lg">
                <h3 className="text-lg font-bold">{welcomeTitle}</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {welcomeDescription}
                </p>
                <div className="flex flex-col gap-2 mt-6 max-w-lg mx-auto px-4">
                  {suggestedPrompts.map((p) => (
                    <Button
                      key={`prompt-${p.substring(0, 10)}`}
                      variant="outline"
                      size="sm"
                      className="text-[11px] font-medium justify-start h-auto py-2.5 px-3.5 whitespace-normal text-left leading-snug border-[rgba(87,241,239,0.2)] hover:border-[#57f1ef]/50 hover:bg-[rgba(87,241,239,0.06)]"
                      onClick={() => setInput(p)}
                    >
                      {p}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "flex gap-3",
                  m.role === "user" ? "flex-row-reverse" : "flex-row",
                )}
              >
                <Avatar className="h-8 w-8 border shrink-0">
                  <AvatarFallback className="text-[10px] font-bold">
                    {m.role === "user" ? "U" : "AI"}
                  </AvatarFallback>
                </Avatar>
                <div
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    m.role === "user" ? "items-end" : "items-start",
                  )}
                >
                  <div
                    className={cn(
                      "px-4 py-2 rounded-lg border text-sm font-medium",
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-card",
                    )}
                  >
                    {m.attachments?.map((att) => (
                      <div
                        key={att.id}
                        className="mb-2 rounded border overflow-hidden"
                      >
                        {att.type.startsWith("image") ? (
                          <img
                            src={att.url}
                            alt={att.name}
                            className="max-w-full h-auto"
                          />
                        ) : (
                          <div className="p-2 text-[10px] bg-muted">
                            {att.name}
                          </div>
                        )}
                      </div>
                    ))}
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.generatedContent && (
                      <div className="mt-2 rounded border bg-black overflow-hidden">
                        {m.generatedContent.type === "image" && m.generatedContent.url && (
                          <img
                            src={m.generatedContent.url}
                            alt="Generated asset"
                            className="max-w-full h-auto"
                          />
                        )}
                        {m.generatedContent.type === "audio" && m.generatedContent.url && (
                          <audio
                            controls
                            src={m.generatedContent.url}
                            className="w-full h-8 scale-90"
                          >
                            <track kind="captions" />
                          </audio>
                        )}
                        {m.generatedContent.type === "video" && m.generatedContent.url && (
                          <video
                            controls
                            src={m.generatedContent.url}
                            className="max-w-full h-auto"
                          >
                            <track kind="captions" />
                          </video>
                        )}
                        {m.generatedContent.type === "music" && m.generatedContent.url && (
                          <audio
                            controls
                            src={m.generatedContent.url}
                            className="w-full h-8 scale-90"
                          >
                            <track kind="captions" />
                          </audio>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-[8px] text-muted-foreground mt-1 uppercase font-bold tracking-widest">
                    {m.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="text-[10px] font-bold uppercase animate-pulse text-primary px-10">
                Processing signal...
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input */}
        <div className="p-3 border-t bg-muted/20">
          <div className="relative border rounded-lg bg-background shadow-inner">
            <textarea
              placeholder={placeholder}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="w-full min-h-[60px] p-3 text-xs font-medium outline-none resize-none bg-transparent pr-32"
              aria-label="Chat input"
            />
            <div className="absolute right-2 bottom-2 flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleListening}
                className={cn(
                  "h-8 w-8",
                  isListening && "text-rose-500 bg-rose-500/10",
                )}
                aria-label="Voice Input"
              >
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </Button>
              {showAttachments && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 w-8"
                  aria-label="Attach files"
                >
                  <Paperclip size={16} />
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    multiple
                    onChange={(e) =>
                      e.target.files &&
                      setPendingAttachments((prev) => [
                        ...prev,
                        ...Array.from(e.target.files!),
                      ])
                    }
                  />
                </Button>
              )}
              <Button
                size="icon"
                onClick={handleSend}
                disabled={
                  isLoading ||
                  (!input.trim() && pendingAttachments.length === 0)
                }
                className="h-8 w-8 shadow-sm"
                aria-label="Send command"
              >
                {isLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Send size={16} />
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {children && (
        <div className="flex-1 lg:max-w-sm flex flex-col gap-4">{children}</div>
      )}

      <Dialog open={showApiKeyDialog} onOpenChange={setShowApiKeyDialog}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="uppercase font-bold tracking-tight">
              API Configuration
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {[
              "openrouter",
              "openai",
              "anthropic",
              "google",
              "groq",
              "replicate",
              "elevenlabs",
              "stability",
              "runway",
            ].map((p) => (
              <div key={`key-${p}`} className="space-y-1">
                <Label className="text-[10px] font-bold uppercase">
                  {p} Key
                </Label>
                <Input
                  type="password"
                  value={apiKeys[p] || ""}
                  onChange={(e) =>
                    setApiKeys((prev) => ({ ...prev, [p]: e.target.value }))
                  }
                  className="h-9 text-xs"
                />
              </div>
            ))}
          </div>
          <Button
            className="w-full mt-6 uppercase font-bold"
            onClick={() => setShowApiKeyDialog(false)}
            aria-label="Synchronize keys"
          >
            Synchronize
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
