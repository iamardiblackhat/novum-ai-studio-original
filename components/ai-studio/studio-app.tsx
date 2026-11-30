"use client";

import { SpeechStudio } from "./speech-studio";
import { ConnectionsPanel } from "./connections-panel";
import { AgnesWorkspace } from "./agnes-workspace";
import { useState, useEffect } from "react";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/ai-studio/app-sidebar";
import { MobileHeader } from "@/components/ai-studio/mobile-header";
import { StudioDashboard } from "@/components/ai-studio/dashboard";
import { WebBuilder } from "@/components/ai-studio/web-builder";
import { MusicStudio } from "@/components/ai-studio/music-studio";
import { VideoEditor } from "@/components/ai-studio/video-editor";
import { TemplatesLibrary } from "@/components/ai-studio/templates-library";
import { ThemesManager } from "@/components/ai-studio/themes-manager";
import { LayoutsGallery } from "@/components/ai-studio/layouts-gallery";
import { AutomationsBuilder } from "@/components/ai-studio/automations-builder";
import { PromptEnhancer } from "@/components/ai-studio/prompt-enhancer";
import { CommandChat } from "@/components/ai-studio/command-chat";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";

const sectionTitles: Record<string, string> = {
  "connections": "Connections",
  "agnes": "Agnes workspace",
  dashboard: "Create",
  "content-engine": "AI Command Console",
  "prompt-enhancer": "Prompt & Vector Optimizer",
  "image-gen": "Agnes Image Studio",
  "video-gen": "Agnes Video Studio",
  "voice-clone": "Speech Studio",
  "music-gen": "Music generation",
  "documentary-montage": "Combine and export clips",
  "cartoon-gen": "Cartoon Episode Generator",
  podcast: "Podcast Studio",
  "web-builder": "HTML code assistant",
  "video-edit": "Timeline Video Editor",
  "ardi-sec": "ARDI Cybersecurity & Asset Defense",
  agents: "AI Chat",
  workflows: "Agnes manuscript workflow",
  autonomous: "Video pipeline tasks",
  automations: "Video workflow triggers",
  templates: "Production Templates",
  themes: "Themes & Visual Styles",
  layouts: "Layouts Gallery",
};

const sectionCategories: Record<string, string> = {
  "agnes": "Creative Studio",
  dashboard: "Command",
  "content-engine": "Command",
  "prompt-enhancer": "Command",
  "image-gen": "Creative Studio",
  "video-gen": "Creative Studio",
  "voice-clone": "Creative Studio",
  "music-gen": "Creative Studio",
  "documentary-montage": "Creative Studio",
  "cartoon-gen": "Creative Studio",
  podcast: "Creative Studio",
  "web-builder": "Creative Studio",
  "video-edit": "Creative Studio",
  "ardi-sec": "Fleet & Security",
  agents: "Fleet & Security",
  workflows: "Fleet & Security",
  autonomous: "Fleet & Security",
  automations: "Fleet & Security",
  templates: "Resources",
  themes: "Resources",
  layouts: "Resources",
};

export function StudioApp() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const sec = params.get("section") || window.location.hash.replace("#", "");
      if (sec && sectionTitles[sec]) {
        setActiveSection(sec);
      }
    }
  }, []);

  const handleSectionChange = (section: string) => {
    setActiveSection(section);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("section", section);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const renderContent = () => {
    switch (activeSection) {
      case "connections":
        return <ConnectionsPanel />;
      case "agnes":
        return <AgnesWorkspace />;
      case "dashboard":
        return <StudioDashboard onNavigate={handleSectionChange} />;
      case "ardi-sec":
        return <section className="p-6 space-y-4"><h1 className="text-2xl">ARDI Security</h1><p>ARDI Security remains a separate application. This studio does not run security scans.</p><a className="underline" href="https://ardi-pen-test-api-server-one.vercel.app/" target="_blank" rel="noreferrer">Open ARDI Security</a></section>;
      case "image-gen":
        return <AgnesWorkspace initialKind="simple_image" />;
      case "video-gen":
        return <AgnesWorkspace />;
      case "voice-clone":
        return <SpeechStudio />;
      case "music-gen":
        return <MusicStudio />;
      case "documentary-montage":
        return <VideoEditor />;
      case "cartoon-gen":
        return <AgnesWorkspace initialKind="creative" />;
      case "podcast":
        return <SpeechStudio />;
      case "web-builder":
        return <WebBuilder />;
      case "video-edit":
        return <VideoEditor />;
      case "agents":
        return <CommandChat />;
      case "workflows":
        return <AgnesWorkspace initialKind="manuscript" />;
      case "autonomous":
        return <AgnesWorkspace initialKind="creative" />;
      case "automations":
        return <AutomationsBuilder />;
      case "content-engine":
        return <CommandChat />;
      case "prompt-enhancer":
        return <PromptEnhancer />;
      case "templates":
        return <TemplatesLibrary />;
      case "themes":
        return <ThemesManager />;
      case "layouts":
        return <LayoutsGallery />;
      default:
        return <StudioDashboard onNavigate={setActiveSection} />;
    }
  };

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
        <AppSidebar
          activeSection={activeSection}
          setActiveSection={handleSectionChange}
        />
        <SidebarInset className="flex flex-col flex-1 overflow-hidden">
          {/* Top Navbar */}
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-border/60 px-4 bg-background/80 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-2 h-4" />
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem className="hidden md:block text-xs font-mono text-muted-foreground uppercase">
                    {sectionCategories[activeSection] || "Studio"}
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden md:block" />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="font-semibold text-xs">
                      {sectionTitles[activeSection] || "Overview"}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(14,18,29,0.8)] border border-[rgba(87,241,239,0.2)] text-[11px] font-mono shadow-[0_0_15px_rgba(87,241,239,0.1)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#57f1ef] animate-pulse shadow-[0_0_8px_#57f1ef]" />
                <span className="text-muted-foreground">Omnelia SI</span>
              </div>
            </div>
          </header>

          {/* Main Workspace Stage */}
          <main id="main-content" tabIndex={-1} className="flex-1 overflow-hidden relative bg-muted/10">
            {renderContent()}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
